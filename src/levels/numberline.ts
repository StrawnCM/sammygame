// LEVEL 3 — NUMBER-LINE SNIPER (math IS the aiming)
// A glowing number line spans the canyon. "Shoot 3/4!" — click where it
// lives. Hits build streaks; a miss shows exactly where the answer was.

import { audio } from '../core/audio.ts'
import { H, W } from '../core/stage.ts'
import type { Level, LevelApi } from '../game.ts'
import { reduce } from '../math/generators.ts'
import type { Problem } from '../math/types.ts'
import {
  burst,
  drawCrosshair,
  drawGlowText,
  drawParticles,
  makeStars,
  stepParticles,
  type Particle,
  type Star,
} from './common.ts'

const LINE_Y = H * 0.58
const LINE_LEFT = 110
const LINE_RIGHT = W - 110
const HITS_TO_BOSS = 8
const BOSS_CHAIN = 3

export class NumberLineLevel implements Level {
  name = 'Number-Line Sniper'
  bias: Level['bias'] = ['frac', 'dec', 'placevalue']
  aim = true
  intro = 'Aim along the glowing line.\nShoot where the number lives!'

  private api!: LevelApi
  private problem: Problem | null = null
  private hits = 0
  private missesOnCurrent = 0
  private feedback: { x: number; kind: 'hit' | 'miss' | 'answer'; ttl: number; label?: string }[] = []
  private particles: Particle[] = []
  private stars: Star[] = []
  private time = 0
  private lockout = 0 // brief pause after a shot resolves
  private bossMode = false
  private bossChain = 0
  private orbPhase = 0
  private done = false

  init(api: LevelApi) {
    this.api = api
    this.stars = makeStars(70, H)
    this.nextProblem()
    api.stage.onShoot = (x, y) => this.shoot(x, y)
    this.updateProgress()
  }

  dispose() {
    this.api.stage.onShoot = null
  }

  private updateProgress() {
    this.api.setProgress(
      this.bossMode
        ? `BOSS: ${this.bossChain}/${BOSS_CHAIN} in a row`
        : `${this.hits}/${HITS_TO_BOSS} targets`,
    )
  }

  private nextProblem() {
    this.problem = this.api.engine.nextNumberLine(2)
    this.missesOnCurrent = 0
  }

  private toX(value: number): number {
    const { min, max } = this.problem!.line!
    return LINE_LEFT + ((value - min) / (max - min)) * (LINE_RIGHT - LINE_LEFT)
  }
  private toValue(x: number): number {
    const { min, max } = this.problem!.line!
    return min + ((x - LINE_LEFT) / (LINE_RIGHT - LINE_LEFT)) * (max - min)
  }

  private shoot(x: number, y: number) {
    if (!this.problem || this.lockout > 0 || this.done) return
    if (Math.abs(y - LINE_Y) > 90) return // must shoot near the line
    audio.play('shoot')
    const line = this.problem.line!
    const value = this.toValue(x)
    const hit = Math.abs(value - line.target) <= line.tolerance

    if (hit) {
      audio.play('explode')
      burst(this.particles, this.toX(line.target), LINE_Y, '#00ff66', 24, 220)
      this.feedback.push({ x: this.toX(line.target), kind: 'hit', ttl: 1 })
      this.api.recordAim(this.problem, this.missesOnCurrent === 0)
      this.api.addScore(this.missesOnCurrent === 0 ? 60 : 25)
      this.lockout = 0.7

      if (this.bossMode) {
        this.bossChain++
        if (this.bossChain >= BOSS_CHAIN) {
          this.done = true
          this.api.addScore(300)
          this.api.banner('GHOST ORB SHATTERED!', 1600)
          audio.play('win')
          setTimeout(() => this.api.complete(), 1100)
          this.updateProgress()
          return
        }
        this.api.toast(`${this.bossChain} in a row! Keep going!`)
      } else {
        this.hits++
        if (this.hits >= HITS_TO_BOSS) {
          this.bossMode = true
          this.bossChain = 0
          audio.play('boss')
          this.api.banner(`👻 GHOST ORB APPEARS!\nHit ${BOSS_CHAIN} in a row to shatter it!`, 2400)
        }
      }
      this.updateProgress()
      setTimeout(() => this.nextProblem(), 700)
    } else {
      audio.play('wrong')
      this.missesOnCurrent++
      this.feedback.push({ x, kind: 'miss', ttl: 1.2 })
      this.lockout = 0.5
      if (this.bossMode && this.bossChain > 0) {
        this.bossChain = 0
        this.api.toast('Chain broken!')
        this.updateProgress()
      }
      if (this.missesOnCurrent === 1) {
        this.api.toast(`Hint: ${this.problem.hint}`, 2600)
      } else {
        // show the true spot, small sting, then a fresh problem
        this.feedback.push({
          x: this.toX(line.target),
          kind: 'answer',
          ttl: 2.2,
          label: this.answerLabel(),
        })
        this.api.recordAim(this.problem, false)
        this.api.damage(10)
        this.lockout = 1.6
        setTimeout(() => this.nextProblem(), 1700)
      }
    }
  }

  private answerLabel(): string {
    const p = this.problem!
    const m = p.prompt.match(/Shoot (.+?) on/) ?? p.prompt.match(/Shoot where (.+?) rounds/)
    return m ? m[1] : String(p.line!.target)
  }

  update(dt: number) {
    this.time += dt
    this.orbPhase += dt
    this.lockout = Math.max(0, this.lockout - dt)
    for (const star of this.stars) {
      star.y += 6 * star.z * dt
      if (star.y > H) {
        star.y = 0
        star.x = Math.random() * W
      }
    }
    this.feedback = this.feedback.filter((f) => (f.ttl -= dt) > 0)
    this.particles = stepParticles(this.particles, dt)
  }

  draw() {
    const ctx = this.api.ctx
    const gradient = ctx.createLinearGradient(0, 0, 0, H)
    gradient.addColorStop(0, '#020018')
    gradient.addColorStop(0.65, '#0a0030')
    gradient.addColorStop(1, '#1a0040')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#cbe7ff'
    for (const star of this.stars) ctx.fillRect(star.x, star.y, star.z, star.z)

    // canyon-style grid floor under the line
    ctx.save()
    ctx.strokeStyle = 'rgba(160,60,255,0.25)'
    ctx.lineWidth = 1.5
    for (let i = 0; i <= 12; i++) {
      const y = LINE_Y + 40 + i * ((H - LINE_Y) / 13)
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke()
    }
    for (let i = 0; i <= 16; i++) {
      const topX = (i / 16) * W
      const spread = (topX - W / 2) * 2.1 + W / 2
      ctx.beginPath(); ctx.moveTo(topX, LINE_Y + 40); ctx.lineTo(spread, H); ctx.stroke()
    }
    ctx.restore()

    if (this.problem) {
      this.drawProblem(ctx)
      this.drawLine(ctx)
    }
    drawParticles(ctx, this.particles)

    for (const f of this.feedback) {
      if (f.kind === 'hit') {
        ctx.save()
        ctx.globalAlpha = f.ttl
        ctx.strokeStyle = '#00ff66'
        ctx.shadowColor = '#00ff66'
        ctx.shadowBlur = 14
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(f.x, LINE_Y, 20 + (1 - f.ttl) * 40, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      } else if (f.kind === 'miss') {
        ctx.save()
        ctx.globalAlpha = Math.min(1, f.ttl)
        ctx.strokeStyle = '#ff4455'
        ctx.shadowColor = '#ff4455'
        ctx.shadowBlur = 10
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(f.x - 10, LINE_Y - 10); ctx.lineTo(f.x + 10, LINE_Y + 10)
        ctx.moveTo(f.x + 10, LINE_Y - 10); ctx.lineTo(f.x - 10, LINE_Y + 10)
        ctx.stroke()
        ctx.restore()
      } else {
        ctx.save()
        ctx.globalAlpha = Math.min(1, f.ttl)
        ctx.fillStyle = '#ffb347'
        ctx.shadowColor = '#ffb347'
        ctx.shadowBlur = 12
        ctx.beginPath()
        ctx.moveTo(f.x, LINE_Y - 26)
        ctx.lineTo(f.x - 9, LINE_Y - 44)
        ctx.lineTo(f.x + 9, LINE_Y - 44)
        ctx.closePath()
        ctx.fill()
        drawGlowText(ctx, `${f.label} was HERE`, f.x, LINE_Y - 52, 15, '#ffb347')
        ctx.restore()
      }
    }

    drawCrosshair(ctx, this.api.stage.pointer.x, this.api.stage.pointer.y, this.api.crosshairStyle())
  }

  private drawProblem(ctx: CanvasRenderingContext2D) {
    const lines = this.problem!.prompt.split('\n')
    lines.forEach((line, i) => {
      drawGlowText(ctx, line, W / 2, 218 + i * 32, i === 0 ? 30 : 20, this.bossMode ? '#ff9df5' : '#00ffcc')
    })
    if (this.bossMode) {
      // ghost orb hovers above the line, wobbling
      const gx = W / 2 + Math.sin(this.orbPhase * 1.3) * 190
      const gy = LINE_Y - 150 + Math.sin(this.orbPhase * 2.1) * 18
      ctx.save()
      ctx.globalAlpha = 0.85
      ctx.fillStyle = '#ff9df5'
      ctx.shadowColor = '#ff9df5'
      ctx.shadowBlur = 26
      ctx.beginPath()
      ctx.arc(gx, gy, 34, Math.PI, 0)
      ctx.lineTo(gx + 34, gy + 26)
      for (let i = 2; i >= -2; i--) ctx.lineTo(gx + i * 13.6, gy + (Math.abs(i) % 2 === 0 ? 34 : 24))
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#40003a'
      ctx.beginPath(); ctx.arc(gx - 11, gy - 4, 5, 0, Math.PI * 2); ctx.fill()
      ctx.beginPath(); ctx.arc(gx + 11, gy - 4, 5, 0, Math.PI * 2); ctx.fill()
      ctx.restore()
    }
  }

  private drawLine(ctx: CanvasRenderingContext2D) {
    const line = this.problem!.line!
    ctx.save()
    ctx.strokeStyle = '#00ffcc'
    ctx.shadowColor = '#00ffcc'
    ctx.shadowBlur = 12
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(LINE_LEFT - 14, LINE_Y)
    ctx.lineTo(LINE_RIGHT + 14, LINE_Y)
    ctx.stroke()

    // ticks
    ctx.lineWidth = 2
    const count = Math.round((line.max - line.min) / line.tickStep)
    for (let i = 0; i <= count; i++) {
      const value = line.min + i * line.tickStep
      const x = this.toX(value)
      const major =
        Math.abs(value - Math.round(value)) < 1e-9 ||
        (line.labelStep > 0 && Math.abs((value - line.min) % line.labelStep) < 1e-9)
      ctx.beginPath()
      ctx.moveTo(x, LINE_Y - (major ? 16 : 9))
      ctx.lineTo(x, LINE_Y + (major ? 16 : 9))
      ctx.stroke()
      if (line.labelStep > 0 && Math.abs(((value - line.min) / line.labelStep) % 1) < 1e-6) {
        drawGlowText(ctx, this.tickLabel(value), x, LINE_Y + 40, 15, '#00ffcc')
      }
    }
    // end labels always shown
    drawGlowText(ctx, this.tickLabel(line.min), this.toX(line.min), LINE_Y + 40, 17, '#00ffcc')
    drawGlowText(ctx, this.tickLabel(line.max), this.toX(line.max), LINE_Y + 40, 17, '#00ffcc')
    ctx.restore()
  }

  private tickLabel(value: number): string {
    if (Math.abs(value - Math.round(value)) < 1e-9) {
      return Math.round(value).toLocaleString('en-US')
    }
    const line = this.problem!.line!
    if (this.problem!.pack === 'frac') {
      const perUnit = Math.round(1 / line.tickStep)
      const [rn, rd] = reduce(Math.round(value * perUnit), perUnit)
      return `${rn}/${rd}`
    }
    if (this.problem!.pack === 'dec') {
      return value.toFixed(line.tickStep < 0.095 ? 2 : 1)
    }
    return Math.round(value).toLocaleString('en-US')
  }
}
