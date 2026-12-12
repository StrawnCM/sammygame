// LEVEL 5 — THE FINAL GAUNTLET (turn-based boss battles, mixed review)
// Three bosses. Every solved problem fires your mega-cannon; a streak of 3+
// lands CRITICAL double damage. Miss twice and the boss strikes back.

import { audio } from '../core/audio.ts'
import { randInt } from '../core/rng.ts'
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
  { name: 'SKULL KING REBORN', hp: 5, color: '#f0f0f0', glow: '#00ff66', draw: drawSkullBoss },
  { name: 'THE ROCK TITAN', hp: 6, color: '#7a5c40', glow: '#ffb347', draw: drawTitanBoss },
  { name: 'GHOST EMPEROR', hp: 7, color: '#ff9df5', glow: '#ff44dd', draw: drawEmperorBoss },
]

type Phase = 'enter' | 'ask' | 'playerFire' | 'bossFire' | 'bossDying' | 'victory'

export class GauntletLevel implements Level {
  name = 'The Final Gauntlet'
  bias: Level['bias'] = ['word', 'orderops', 'frac']
  aim = false
  intro = 'Solve to FIRE the mega-cannon!\nStreaks of 3+ hit for DOUBLE damage.'

  private api!: LevelApi
  private stars: Star[] = []
  private particles: Particle[] = []
  private bossIndex = 0
  private bossHp = BOSSES[0].hp
  private phase: Phase = 'enter'
  private phaseTime = 0
  private time = 0
  private shake = 0
  private laser: { from: [number, number]; to: [number, number]; color: string; ttl: number } | null = null
  private askQueued = false

  init(api: LevelApi) {
    this.api = api
    this.stars = makeStars(110, H)
    this.updateProgress()
  }

  private boss(): BossDef {
    return BOSSES[this.bossIndex]
  }

  private updateProgress() {
    this.api.setProgress(`Boss ${Math.min(this.bossIndex + 1, 3)}/3`)
  }

  private bossPos(): [number, number] {
    const x = W / 2 + Math.sin(this.time * 0.9) * 60
    const y = 190 + Math.sin(this.time * 1.7) * 16
    return [x, y]
  }

  private async askRound() {
    if (this.askQueued) return
    this.askQueued = true
    const problem = this.api.engine.next(4, this.bias)
    const result = await this.api.ask(problem, `${this.boss().name} — FIRE WHEN READY`)
    this.askQueued = false
    if (result.correct) {
      const critical = this.api.streak() >= 3
      const damage = critical ? 2 : 1
      this.laser = {
        from: [W / 2, H - 60],
        to: this.bossPos(),
        color: critical ? '#ffdd33' : '#00ff66',
        ttl: 0.45,
      }
      audio.play('shoot')
      this.bossHp -= damage
      this.shake = critical ? 0.5 : 0.3
      if (critical) this.api.toast('CRITICAL HIT! Double damage!')
      const [bx, by] = this.bossPos()
      burst(this.particles, bx, by, this.boss().glow, critical ? 34 : 18, 240)
      audio.play('explode')
      if (this.bossHp <= 0) {
        this.setPhase('bossDying')
        this.api.addScore(250)
      } else {
        this.setPhase('playerFire')
      }
    } else {
      this.setPhase('bossFire')
    }
  }

  private setPhase(phase: Phase) {
    this.phase = phase
    this.phaseTime = 0
  }

  update(dt: number) {
    this.time += dt
    this.phaseTime += dt
    this.shake = Math.max(0, this.shake - dt)
    if (this.laser) {
      this.laser.ttl -= dt
      if (this.laser.ttl <= 0) this.laser = null
    }
    for (const star of this.stars) {
      star.y += 24 * star.z * dt
      if (star.y > H) {
        star.y = 0
        star.x = Math.random() * W
      }
    }
    this.particles = stepParticles(this.particles, dt)

    switch (this.phase) {
      case 'enter':
        if (this.phaseTime > 1.6) {
          audio.play('boss')
          this.api.banner(`⚔️ ${this.boss().name} ⚔️`, 1800)
          this.setPhase('ask')
        }
        break
      case 'ask':
        if (this.phaseTime > 0.9) void this.askRound()
        break
      case 'playerFire':
        if (this.phaseTime > 1.1) this.setPhase('ask')
        break
      case 'bossFire':
        if (this.phaseTime > 0.7 && this.phaseTime - dt <= 0.7) {
          const [bx, by] = this.bossPos()
          this.laser = { from: [bx, by], to: [W / 2, H - 60], color: '#ff4455', ttl: 0.5 }
          this.shake = 0.6
          audio.play('explode')
          this.api.damage(25)
          burst(this.particles, W / 2, H - 70, '#ff4455', 22, 200)
        }
        if (this.phaseTime > 1.8) this.setPhase('ask')
        break
      case 'bossDying':
        if (this.phaseTime > 0.2 && Math.random() < dt * 14) {
          const [bx, by] = this.bossPos()
          burst(this.particles, bx + randInt(-60, 60), by + randInt(-50, 50), this.boss().glow, 10, 180)
        }
        if (this.phaseTime > 1.6) {
          this.bossIndex++
          if (this.bossIndex >= BOSSES.length) {
            this.setPhase('victory')
            audio.play('win')
            this.api.banner('THE GALAXY IS SAVED!', 2000)
            setTimeout(() => this.api.complete(), 1600)
          } else {
            this.bossHp = this.boss().hp
            this.api.heal(30)
            this.api.toast('+30 health for the next battle!')
            this.updateProgress()
            this.setPhase('enter')
          }
        }
        break
      case 'victory':
        break
    }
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

    // player cannon
    const cx = W / 2
    const cy = H - 52
    ctx.save()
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
    if (this.api.streak() >= 3) {
      ctx.fillStyle = '#ffdd33'
      ctx.shadowColor = '#ffdd33'
      ctx.beginPath()
      ctx.arc(cx, cy - 32, 6 + Math.sin(this.time * 8) * 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    if (this.api.streak() >= 3) {
      drawGlowText(ctx, 'CRIT READY', cx, cy + 44, 12, '#ffdd33')
    }

    // laser
    if (this.laser) {
      ctx.save()
      ctx.globalAlpha = Math.min(1, this.laser.ttl * 3)
      ctx.strokeStyle = this.laser.color
      ctx.shadowColor = this.laser.color
      ctx.shadowBlur = 18
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.moveTo(this.laser.from[0], this.laser.from[1])
      ctx.lineTo(this.laser.to[0], this.laser.to[1])
      ctx.stroke()
      ctx.restore()
    }

    drawParticles(ctx, this.particles)

    if (this.phase === 'victory') {
      drawGlowText(ctx, '★ GALAXY SAVED ★', W / 2, H / 2 - 20, 42, '#00ff66')
    }
    ctx.restore()
  }
}
