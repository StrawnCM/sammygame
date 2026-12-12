// Final Gauntlet • free movement, three attack patterns and math-powered shots.
import { Pulses } from './pulses.ts'
import { audio } from '../core/audio.ts'
import { clamp, randInt } from '../core/rng.ts'
import { H, W } from '../core/stage.ts'
import type { Level, LevelApi } from '../game.ts'
import {
  burst,
  drawGlowText,
  drawParticles,
  makeStars,
  stepParticles,
  type Particle,
  type Star,
} from './common.ts'

interface BossDef {
  name: string
  hp: number
  color: string
  glow: string
  draw: (ctx: CanvasRenderingContext2D, x: number, y: number, t: number) => void
}

function drawSkullBoss(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const size = 64 * (1 + Math.sin(t * 3) * 0.04)
  ctx.fillStyle = '#f0f0f0'
  ctx.beginPath(); ctx.arc(x, y - size * 0.15, size * 0.85, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(x, y + size * 0.42, size * 0.6, size * 0.48, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#001500'
  ctx.beginPath(); ctx.ellipse(x - size * 0.3, y - size * 0.15, size * 0.19, size * 0.25, 0, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.ellipse(x + size * 0.3, y - size * 0.15, size * 0.19, size * 0.25, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#00ff66'
  ctx.beginPath(); ctx.arc(x - size * 0.3, y - size * 0.15, size * 0.07, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(x + size * 0.3, y - size * 0.15, size * 0.07, 0, Math.PI * 2); ctx.fill()
}

function drawTitanBoss(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const radius = 70
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.sin(t * 0.8) * 0.15)
  ctx.fillStyle = '#7a5c40'
  ctx.strokeStyle = '#d8b088'
  ctx.lineWidth = 3
  ctx.beginPath()
  const verts = [1, 0.85, 1.1, 0.9, 1.05, 0.8, 1.12, 0.95]
  verts.forEach((v, i) => {
    const a = (i / verts.length) * Math.PI * 2
    const px = Math.cos(a) * radius * v
    const py = Math.sin(a) * radius * v
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  })
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#ffb347'
  ctx.beginPath(); ctx.arc(-22, -10, 9, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(22, -10, 9, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#301c08'
  ctx.beginPath(); ctx.arc(-22, -10, 4, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(22, -10, 4, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#301c08'
  ctx.fillRect(-18, 26, 36, 6)
  ctx.restore()
}

function drawEmperorBoss(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const r = 62 + Math.sin(t * 2.4) * 4
  ctx.fillStyle = '#ff9df5'
  ctx.beginPath()
  ctx.arc(x, y - r * 0.1, r, Math.PI, 0)
  ctx.lineTo(x + r, y + r * 0.75)
  for (let i = 3; i >= -3; i--) {
    ctx.lineTo(x + (i * r) / 3.5, y + (Math.abs(i) % 2 === 0 ? r * 0.95 : r * 0.7))
  }
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#40003a'
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.15, r * 0.12, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.15, r * 0.12, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#ffd700'
  ctx.beginPath()
  ctx.moveTo(x - r * 0.55, y - r * 0.8)
  ctx.lineTo(x - r * 0.55, y - r * 1.2)
  ctx.lineTo(x - r * 0.18, y - r * 0.92)
  ctx.lineTo(x, y - r * 1.3)
  ctx.lineTo(x + r * 0.18, y - r * 0.92)
  ctx.lineTo(x + r * 0.55, y - r * 1.2)
  ctx.lineTo(x + r * 0.55, y - r * 0.8)
  ctx.closePath()
  ctx.fill()
}

const BOSSES: BossDef[] = [
  { name: 'SKULL KING REBORN', hp: 12, color: '#f0f0f0', glow: '#00ff66', draw: drawSkullBoss },
  { name: 'THE ROCK TITAN', hp: 16, color: '#7a5c40', glow: '#ffb347', draw: drawTitanBoss },
  { name: 'GHOST EMPEROR', hp: 20, color: '#ff9df5', glow: '#ff44dd', draw: drawEmperorBoss },
]

type Phase = 'enter' | 'fight' | 'charge' | 'bossDying' | 'victory'
type Orb = { x: number, y: number, vx: number, vy: number, r: number }

export class GauntletLevel implements Level {
  name = 'The Final Gauntlet'
  bias: Level['bias'] = ['word', 'orderops', 'frac']
  aim = false
  intro = 'WASD or arrows to dodge • Hold Space to fire\nSolve to break each shield!'
  private api!: LevelApi
  private stars: Star[] = []
  private particles: Particle[] = []
  private bossIndex = 0
  private bossHp = BOSSES[0].hp
  private phase: Phase = 'enter'
  private phaseTime = 0
  private time = 0
  private shake = 0
  private ship = { x: 480, y: 500 }
  private pulses = new Pulses()
  private orbs: Orb[] = []
  private invulnerable = 0
  private volley = 0
  private nextWave = 0
  private shield = true
  private charged = 0
  private retry = 0

  init(api: LevelApi) {
    this.api = api
    this.stars = makeStars(110, H)
    this.updateProgress()
    api.stage.onShoot = () => this.fire()
  }
  dispose() { this.api.stage.onShoot = null }
  fire() {
    if (this.phase === 'fight' || this.phase === 'enter') {
      this.pulses.fire(this.ship.x, this.ship.y - 27, this.charged > 0 ? 2 : 1)
    }
  }
  private boss() { return BOSSES[this.bossIndex] }
  private updateProgress() {
    this.api.setProgress(`Boss ${this.bossIndex + 1}/3`)
  }
  private bossPos(): [number, number] {
    return [480 + Math.sin(this.time * (.75 + .17 * this.bossIndex)) * (184 + this.bossIndex * 33), 165 + Math.sin(this.time * 1.7) * 27]
  }
  private async charge() {
    this.setPhase('charge')
    this.pulses.clear()
    this.orbs = []
    const result = await this.api.ask(this.api.engine.next(5, this.bias), 'BREAK THE SHIELD')
    this.shield = !result.correct
    this.retry = result.correct ? 0 : 3
    this.charged = result.correct ? (this.api.streak() >= 3 ? 7 : 4) : 0
    this.nextWave = .8
    this.invulnerable = 1
    this.setPhase('fight')
    this.api.toast(result.correct ? 'Shield down! Double power!' : 'Shield still up • dodge until retry', 1350)
  }
  private setPhase(phase: Phase) {
    this.phase = phase
    this.phaseTime = 0
  }
  private attack(bx: number, by: number) {
    const speed = 172 + this.bossIndex * 33
    const aim = Math.atan2(this.ship.x - bx, this.ship.y - (by + 42))
    const spawn = (x: number, angle: number, r: number) => {
      this.orbs.push({ x, y: by + 42, vx: Math.sin(angle) * speed, vy: Math.cos(angle) * speed, r })
    }
    this.volley++
    if (this.bossIndex === 0) {
      // Aimed three-way fans leave wide gaps after the first few frames.
      for (const angle of [-.44, 0, .44]) spawn(bx, aim + angle, 10)
    } else if (this.bossIndex === 1 && this.volley % 2) {
      // A falling rock curtain, with one wide opening.
      const gap = randInt(1, 8)
      for (let i = 0; i < 10; i++)if (i !== gap) spawn(48 + i * 96, 0, 19)
    } else {
      const center = this.volley % 2 ? Math.sin(this.volley) * .42 : aim
      for (let i = -2; i <= 2; i++)spawn(bx, clamp(center + i * .35, -1.28, 1.28), 11)
    }
    this.nextWave = [1.42, 1.16, .86][this.bossIndex]
  }
  update(dt: number) {
    const a = this.api, s = a.stage, scaled = dt * a.speed()
    this.time += scaled; this.phaseTime += dt
    this.shake = Math.max(0, this.shake - dt)
    this.invulnerable = Math.max(0, this.invulnerable - dt)
    this.charged = Math.max(0, this.charged - dt)
    for (const star of this.stars) star.y = (star.y + 32 * star.z * dt) % H
    this.particles = stepParticles(this.particles, dt)
    if (this.phase === 'victory') {
      if (this.phaseTime >= 1.4) a.complete()
      return
    }
    const [bx, by] = this.bossPos()
    if (this.phase === 'bossDying') {
      if (Math.random() < dt * 14) burst(this.particles, bx + randInt(-55, 55), by + randInt(-45, 45), this.boss().glow, 10)
      if (this.phaseTime > 1.35) {
        this.bossIndex++
        if (this.bossIndex === BOSSES.length) {
          this.setPhase('victory'); audio.play('win'); return
        }
        this.bossHp = this.boss().hp
        this.shield = true; this.charged = 0; this.volley = 0; this.retry = 0
        a.heal(30); this.updateProgress(); this.setPhase('enter')
      }
      return
    }
    if (this.phase === 'charge') return
    const dx = Number(s.right()) - Number(s.left()), dy = Number(s.down()) - Number(s.up())
    const step = 360 * dt / Math.max(1, Math.hypot(dx, dy))
    this.ship.x = clamp(this.ship.x + dx * step, 36, 924)
    this.ship.y = clamp(this.ship.y + dy * step, 302, 543)
    this.pulses.step(dt)
    if (this.phase === 'enter') {
      if (this.phaseTime < (this.bossIndex === 0 ? 2.9 : 1.3)) return
      audio.play('boss'); this.nextWave = .5; this.setPhase('fight')
    }
    this.nextWave -= scaled
    if (this.nextWave <= 0) this.attack(bx, by)
    this.retry = Math.max(0, this.retry - dt)
    const floor = this.shield ? this.boss().hp / 2 : 0
    const hit = this.pulses.hit(bx, by, 55)
    if (hit) {
      if (this.bossHp > floor) {
        this.bossHp = Math.max(floor, this.bossHp - hit)
        a.addScore(15); audio.play('hit'); this.shake = .17
      }
      burst(this.particles, bx, by + 32, this.boss().glow, 14, 160)
    }
    if (this.bossHp <= 0) {
      this.setPhase('bossDying'); a.addScore(250); a.addCoins(8)
      this.orbs = []; this.pulses.clear(); audio.play('explode')
      burst(this.particles, bx, by, this.boss().glow, 60, 290); return
    }
    if (this.shield && this.bossHp <= floor && this.retry === 0) { void this.charge(); return }
    this.orbs = this.orbs.filter(o => {
      o.x += o.vx * scaled; o.y += o.vy * scaled
      if (o.x < -25 || o.x > 985 || o.y > 625) return false
      if (Math.hypot(o.x - this.ship.x, o.y - this.ship.y) < o.r + 15) {
        if (!this.invulnerable) {
          this.invulnerable = 1.15; this.shake = .6
          burst(this.particles, this.ship.x, this.ship.y, '#ff5778', 18)
          a.damage(14 + this.bossIndex * 2)
        }
        return false
      }
      return true
    })
  }

  draw() {
    const ctx = this.api.ctx
    ctx.save()
    if (this.shake > 0) {
      ctx.translate(randInt(-6, 6) * this.shake, randInt(-6, 6) * this.shake)
    }
    ctx.fillStyle = '#02000f'
    ctx.fillRect(-10, -10, W + 20, H + 20)
    ctx.fillStyle = '#cbd8ff'
    for (const star of this.stars) ctx.fillRect(star.x, star.y, star.z, star.z)

    const nebula = ctx.createRadialGradient(W * 0.3, H * 0.3, 20, W * 0.3, H * 0.3, W * 0.55)
    nebula.addColorStop(0, 'rgba(255,60,120,0.1)')
    nebula.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = nebula
    ctx.fillRect(0, 0, W, H)

    // boss
    if (this.phase !== 'victory' && this.bossIndex < BOSSES.length) {
      const [bx, by] = this.bossPos()
      const dying = this.phase === 'bossDying'
      ctx.save()
      if (dying) ctx.globalAlpha = Math.max(0, 1 - this.phaseTime / 1.4)
      if (this.phase === 'enter') {
        ctx.globalAlpha = Math.min(1, this.phaseTime / 1.2)
      }
      ctx.shadowColor = this.boss().glow
      ctx.shadowBlur = 34
      this.boss().draw(ctx, bx, by, this.time)
      ctx.restore()

      // boss HP bar
      const barW = 280
      const maxHp = this.boss().hp
      ctx.strokeStyle = this.boss().glow
      ctx.strokeRect(W / 2 - barW / 2, 40, barW, 10)
      ctx.fillStyle = this.boss().glow
      ctx.fillRect(W / 2 - barW / 2, 40, (barW * Math.max(0, this.bossHp)) / maxHp, 10)
      drawGlowText(ctx, this.boss().name, W / 2, 32, 15, this.boss().glow)
    }

    if (this.phase === 'fight' || this.phase === 'enter') {
      const [x, y] = this.bossPos()
      if (this.shield) {
        ctx.strokeStyle = this.retry ? '#ff4766' : '#6ea7ff'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.arc(x, y, 77, this.time, this.time + Math.PI * 1.65); ctx.stroke()
        ctx.fillStyle = '#fff'; ctx.fillRect(479, 37, 2, 16)
      }
      if (this.phase === 'fight' && this.nextWave < .36) {
        drawGlowText(ctx, '!', x, y + 88, 26, '#ff7755')
      }
      this.pulses.draw(ctx)
      ctx.save()
      for (const o of this.orbs) {
        ctx.shadowBlur = 12; ctx.shadowColor = '#ff245e'; ctx.fillStyle = '#ff3157'
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#ffedaf'; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * .52, 0, Math.PI * 2); ctx.fill()
      }
      ctx.restore()
      const status = this.retry ? `DODGE  •  RETRY IN ${Math.ceil(this.retry)}` : this.charged ? `DOUBLE POWER  •  ${Math.ceil(this.charged)}s` : 'WASD / ARROWS  •  HOLD SPACE TO FIRE'
      drawGlowText(ctx, status, 480, 589, 15, this.charged ? '#ffe18a' : '#84f8ff')
    }
    // player cannon
    const { x: cx, y: cy } = this.ship
    ctx.save()
    if (this.invulnerable > 0 && Math.sin(this.time * 30) > 0) ctx.globalAlpha = .35
    ctx.shadowColor = '#7afcff'
    ctx.shadowBlur = 16
    ctx.fillStyle = '#aef'
    ctx.beginPath()
    ctx.moveTo(cx - 34, cy + 26)
    ctx.lineTo(cx + 34, cy + 26)
    ctx.lineTo(cx + 20, cy - 4)
    ctx.lineTo(cx + 8, cy - 4)
    ctx.lineTo(cx + 8, cy - 26)
    ctx.lineTo(cx - 8, cy - 26)
    ctx.lineTo(cx - 8, cy - 4)
    ctx.lineTo(cx - 20, cy - 4)
    ctx.closePath()
    ctx.fill()
    if (this.charged > 0) {
      ctx.fillStyle = '#ffdd33'
      ctx.shadowColor = '#ffdd33'
      ctx.beginPath()
      ctx.arc(cx, cy - 32, 6 + Math.sin(this.time * 8) * 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    drawParticles(ctx, this.particles)

    if (this.phase === 'victory') {
      drawGlowText(ctx, '★ GALAXY SAVED ★', W / 2, H / 2 - 20, 42, '#00ff66')
    }
    ctx.restore()
  }
}
