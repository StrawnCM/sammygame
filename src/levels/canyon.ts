// LEVEL 1 — NEON CANYON (rail shooter, v1's signature mode rebuilt)
// Aim with the mouse, click to shoot skulls flying out of the tunnel.
// Empty clip → math reload (game pauses). 8 solved reloads wakes the boss.

import { audio } from '../core/audio.ts'
import { randInt, randRange } from '../core/rng.ts'
import { H, W } from '../core/stage.ts'
import type { Level, LevelApi } from '../game.ts'
import {
  burst,
  drawCrosshair,
  drawGlowText,
  drawParticles,
  stepParticles,
  type Particle,
} from './common.ts'

const VP = { x: W / 2, y: H / 2 } // vanishing point
const CLIP = 8
const RELOADS_TO_BOSS = 8

interface Skull {
  x: number
  y: number
  z: number
  speed: number
  size: number
}

interface Chest {
  x: number
  y: number
  z: number
  speed: number
}

interface HeartDrop {
  x: number
  y: number
  vy: number
}

class Boss {
  x = W / 2
  y = 150
  dir = 1
  hp: number
  maxHp: number
  constructor(hp: number) {
    this.hp = hp
    this.maxHp = hp
  }
}

export class CanyonLevel implements Level {
  name = 'Skull Shooter'
  bias: Level['bias'] = ['mult', 'div']
  aim = true
  intro = 'Aim with the mouse. Space or click to fire!\nEmpty blaster? Solve to reload.'

  private api!: LevelApi
  private skulls: Skull[] = []
  private chests: Chest[] = []
  private hearts: HeartDrop[] = []
  private particles: Particle[] = []
  private bullets = CLIP
  private reloadsSolved = 0
  private boss: Boss | null = null
  private bossDefeated = false
  private asking = false
  private time = 0
  private flash = 0

  init(api: LevelApi) {
    this.api = api
    api.setProgress(`${this.reloadsSolved}/${RELOADS_TO_BOSS} reloads`)
    api.stage.onShoot = (x, y) => this.shoot(x, y)
  }

  dispose() {
    this.api.stage.onShoot = null
  }

  fire() {
    const { x, y } = this.api.stage.pointer
    this.shoot(x, y)
  }

  private shoot(x: number, y: number) {
    if (this.asking || this.bossDefeated) return
    if (this.bullets <= 0) {
      void this.reload()
      return
    }
    this.bullets--
    audio.play('shoot')
    this.flash = 0.06

    // hearts first (heal), then chests (coins), then boss, then nearest skull
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const heart = this.hearts[i]
      if (Math.hypot(x - heart.x, y - heart.y) < 26) {
        this.hearts.splice(i, 1)
        this.api.heal(25)
        this.api.toast('+25 health!')
        return
      }
    }
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const chest = this.chests[i]
      const s = this.screenOf(chest.x, chest.y, chest.z)
      if (Math.abs(x - s.x) < s.size * 1.1 && Math.abs(y - s.y) < s.size * 0.8) {
        this.chests.splice(i, 1)
        const reward = randInt(4, 12)
        this.api.addCoins(reward)
        this.api.toast(`Loot chest: +${reward} coins!`)
        burst(this.particles, s.x, s.y, '#ffd966')
        return
      }
    }
    if (this.boss && Math.hypot(x - this.boss.x, y - this.boss.y) < 64) {
      this.boss.hp--
      this.api.addScore(40)
      audio.play('hit')
      burst(this.particles, x, y, '#ff77aa', 10)
      if (this.boss.hp <= 0) {
        burst(this.particles, this.boss.x, this.boss.y, '#ffdd66', 40, 260)
        audio.play('explode')
        this.boss = null
        this.bossDefeated = true
        this.api.addScore(300)
        setTimeout(() => this.api.complete(), 900)
      }
      return
    }
    const sorted = [...this.skulls].sort((a, b) => a.z - b.z)
    for (const skull of sorted) {
      const s = this.screenOf(skull.x, skull.y, skull.z)
      if (Math.hypot(x - s.x, y - s.y) < Math.max(16, s.size)) {
        this.skulls.splice(this.skulls.indexOf(skull), 1)
        this.api.addScore(Math.floor(100 / Math.max(1, skull.z) * 10))
        audio.play('explode')
        burst(this.particles, s.x, s.y, '#00ff66')
        break
      }
    }
    if (this.bullets === 0) void this.reload()
  }

  private async reload() {
    if (this.asking) return
    this.asking = true
    const problem = this.api.engine.next(0, this.bias)
    const result = await this.api.ask(problem, 'RELOAD YOUR BLASTER')
    this.bullets = CLIP
    if (result.correct && !this.boss && !this.bossDefeated) {
      this.reloadsSolved++
      this.api.setProgress(`${this.reloadsSolved}/${RELOADS_TO_BOSS} reloads`)
      if (this.reloadsSolved >= RELOADS_TO_BOSS) {
        this.boss = new Boss(14)
        audio.play('boss')
        this.api.banner('☠️ SKULL KING AWAKENS! ☠️', 2000)
      }
    } else if (!result.correct) {
      this.api.toast('Reloaded anyway — that one will come back!')
    }
    this.asking = false
  }

  private screenOf(x: number, y: number, z: number) {
    const scale = 200 / Math.max(1, z)
    return { x: VP.x + x * scale, y: VP.y + y * scale, size: 20 * scale }
  }

  update(dt: number) {
    this.time += dt
    const speed = this.api.speed()
    this.flash = Math.max(0, this.flash - dt)

    if (!this.boss && !this.bossDefeated) {
      const spawnProb = 1 - Math.exp(-0.65 * speed * dt)
      if (Math.random() < spawnProb) {
        this.skulls.push({
          x: (Math.random() - 0.5) * 200,
          y: (Math.random() - 0.5) * 100,
          z: 360,
          speed: randRange(11, 20),
          size: 20,
        })
      }
    }
    const chestProb = 1 - Math.exp(-0.11 * speed * dt)
    if (Math.random() < chestProb && this.chests.length < 2) {
      this.chests.push({
        x: (Math.random() - 0.5) * 180,
        y: (Math.random() - 0.5) * 90,
        z: 360,
        speed: randRange(8, 13),
      })
    }

    this.skulls = this.skulls.filter((skull) => {
      skull.z -= skull.speed * speed * dt * 4.2
      if (skull.z <= 1) {
        this.api.damage(10)
        return false
      }
      return true
    })
    this.chests = this.chests.filter((chest) => {
      chest.z -= chest.speed * speed * dt * 4.2
      return chest.z > 1.2
    })

    if (this.api.health() < 40 && this.hearts.length === 0 && Math.random() < dt / 4) {
      this.hearts.push({ x: randInt(80, W - 80), y: -30, vy: 65 })
    }
    this.hearts = this.hearts.filter((heart) => {
      heart.y += heart.vy * dt
      return heart.y < H + 40
    })

    if (this.boss) {
      this.boss.x += this.boss.dir * 120 * speed * dt
      if (this.boss.x < 90) this.boss.dir = 1
      if (this.boss.x > W - 90) this.boss.dir = -1
      this.boss.y = 150 + Math.sin(this.time * 2) * 24
    }

    this.particles = stepParticles(this.particles, dt)
  }

  draw() {
    const ctx = this.api.ctx
    // background: dark green canyon gradient + wireframe tunnel
    const gradient = ctx.createLinearGradient(0, 0, 0, H)
    gradient.addColorStop(0, '#000000')
    gradient.addColorStop(0.5, '#001a00')
    gradient.addColorStop(1, '#003300')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, W, H)

    ctx.save()
    ctx.strokeStyle = '#004400'
    ctx.lineWidth = 2
    ctx.shadowColor = '#00ff00'
    ctx.shadowBlur = 4
    for (let i = 0; i <= 10; i++) {
      const lx = (i / 10) * VP.x
      ctx.beginPath(); ctx.moveTo(lx, H); ctx.lineTo(VP.x, VP.y); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(VP.x, VP.y); ctx.stroke()
      const rx = VP.x + (i / 10) * (W - VP.x)
      ctx.beginPath(); ctx.moveTo(rx, H); ctx.lineTo(VP.x, VP.y); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(VP.x, VP.y); ctx.stroke()
    }
    for (let i = 1; i <= 8; i++) {
      const f = i / 8
      ctx.strokeRect(VP.x - VP.x * f, VP.y - VP.y * f, (W - VP.x) * f + VP.x * f, (H - VP.y) * f + VP.y * f)
    }
    ctx.restore()

    // depth fog pulse
    const fog = ctx.createRadialGradient(VP.x, VP.y, 0, VP.x, VP.y, W * 0.7)
    fog.addColorStop(0, `rgba(0,255,0,${0.08 + Math.sin(this.time) * 0.02})`)
    fog.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = fog
    ctx.fillRect(0, 0, W, H)

    // far-to-near
    const drawables = [
      ...this.skulls.map((s) => ({ z: s.z, kind: 'skull' as const, obj: s })),
      ...this.chests.map((c) => ({ z: c.z, kind: 'chest' as const, obj: c })),
    ].sort((a, b) => b.z - a.z)
    for (const d of drawables) {
      if (d.kind === 'skull') this.drawSkull(ctx, d.obj as Skull)
      else this.drawChest(ctx, d.obj as Chest)
    }

    for (const heart of this.hearts) this.drawHeart(ctx, heart.x, heart.y)
    if (this.boss) this.drawBoss(ctx)
    drawParticles(ctx, this.particles)

    // ammo pips
    ctx.save()
    ctx.fillStyle = '#00ff66'
    ctx.shadowColor = '#00ff66'
    ctx.shadowBlur = 6
    for (let i = 0; i < CLIP; i++) {
      ctx.globalAlpha = i < this.bullets ? 1 : 0.15
      ctx.fillRect(W - 30, H - 24 - i * 18, 16, 10)
    }
    ctx.restore()
    if (this.bullets <= 2 && !this.asking) {
      drawGlowText(ctx, this.bullets === 0 ? 'RELOAD!' : 'LOW AMMO', W - 90, H - 40, 15, '#ffb347')
    }

    if (this.flash > 0) {
      ctx.fillStyle = 'rgba(150,255,150,0.08)'
      ctx.fillRect(0, 0, W, H)
    }

    drawCrosshair(ctx, this.api.stage.pointer.x, this.api.stage.pointer.y, this.api.crosshairStyle())
  }

  private drawSkull(ctx: CanvasRenderingContext2D, skull: Skull) {
    const c = this.screenOf(skull.x, skull.y, skull.z)
    const size = c.size
    ctx.save()
    ctx.shadowColor = '#00ff00'
    ctx.shadowBlur = size * 0.5
    ctx.fillStyle = '#f0f0f0'
    ctx.beginPath(); ctx.arc(c.x, c.y - size * 0.2, size * 0.8, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(c.x, c.y + size * 0.3, size * 0.6, size * 0.5, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#000'
    ctx.beginPath(); ctx.ellipse(c.x - size * 0.25, c.y - size * 0.2, size * 0.2, size * 0.25, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(c.x + size * 0.25, c.y - size * 0.2, size * 0.2, size * 0.25, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#ff2222'
    ctx.shadowColor = '#ff0000'
    ctx.shadowBlur = 8
    ctx.beginPath(); ctx.arc(c.x - size * 0.25, c.y - size * 0.2, size * 0.06, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(c.x + size * 0.25, c.y - size * 0.2, size * 0.06, 0, Math.PI * 2); ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = '#000'
    ctx.beginPath()
    ctx.moveTo(c.x, c.y)
    ctx.lineTo(c.x - size * 0.1, c.y + size * 0.15)
    ctx.lineTo(c.x + size * 0.1, c.y + size * 0.15)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#f0f0f0'
    ctx.strokeStyle = '#000'
    ctx.lineWidth = 1
    const teeth = 6
    const tw = (size * 0.6) / teeth
    for (let i = 0; i < teeth; i++) {
      const tx = c.x - size * 0.3 + i * tw + tw / 2
      ctx.fillRect(tx - tw * 0.3, c.y + size * 0.35, tw * 0.6, size * 0.15)
      ctx.strokeRect(tx - tw * 0.3, c.y + size * 0.35, tw * 0.6, size * 0.15)
    }
    ctx.restore()
  }

  private drawChest(ctx: CanvasRenderingContext2D, chest: Chest) {
    const c = this.screenOf(chest.x, chest.y, chest.z)
    ctx.save()
    ctx.translate(c.x, c.y)
    ctx.shadowColor = '#ffd966'
    ctx.shadowBlur = c.size * 0.5
    const bw = c.size * 1.4
    const bh = c.size * 0.9
    ctx.fillStyle = '#a6692a'
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh)
    ctx.fillStyle = '#d48836'
    ctx.fillRect(-bw / 2, -bh * 0.2, bw, bh * 0.4)
    ctx.fillStyle = '#ffd966'
    ctx.fillRect(-3, -bh / 2, 6, bh)
    ctx.strokeStyle = '#ffd966'
    ctx.lineWidth = 2
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh)
    ctx.restore()
  }

  private drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save()
    ctx.fillStyle = '#ff4d4d'
    ctx.shadowColor = '#ff4d4d'
    ctx.shadowBlur = 16
    const r = 13
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(x + r, y - r, x + r * 2, y + r, x, y + r * 2)
    ctx.bezierCurveTo(x - r * 2, y + r, x - r, y - r, x, y)
    ctx.fill()
    ctx.restore()
  }

  private drawBoss(ctx: CanvasRenderingContext2D) {
    const boss = this.boss!
    const pulse = 1 + Math.sin(this.time * 5) * 0.05
    const size = 58 * pulse
    ctx.save()
    ctx.shadowColor = '#ffcc33'
    ctx.shadowBlur = 30
    ctx.fillStyle = '#f0f0f0'
    ctx.beginPath(); ctx.arc(boss.x, boss.y - size * 0.15, size * 0.85, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(boss.x, boss.y + size * 0.4, size * 0.62, size * 0.5, 0, 0, Math.PI * 2); ctx.fill()
    // crown
    ctx.fillStyle = '#ffd700'
    ctx.shadowColor = '#ffd700'
    ctx.beginPath()
    ctx.moveTo(boss.x - size * 0.55, boss.y - size * 0.75)
    ctx.lineTo(boss.x - size * 0.55, boss.y - size * 1.1)
    ctx.lineTo(boss.x - size * 0.28, boss.y - size * 0.85)
    ctx.lineTo(boss.x, boss.y - size * 1.18)
    ctx.lineTo(boss.x + size * 0.28, boss.y - size * 0.85)
    ctx.lineTo(boss.x + size * 0.55, boss.y - size * 1.1)
    ctx.lineTo(boss.x + size * 0.55, boss.y - size * 0.75)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#000'
    ctx.shadowBlur = 0
    ctx.beginPath(); ctx.ellipse(boss.x - size * 0.28, boss.y - size * 0.18, size * 0.18, size * 0.24, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.ellipse(boss.x + size * 0.28, boss.y - size * 0.18, size * 0.18, size * 0.24, 0, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#ff2222'
    ctx.shadowColor = '#ff0000'
    ctx.shadowBlur = 12
    ctx.beginPath(); ctx.arc(boss.x - size * 0.28, boss.y - size * 0.18, size * 0.07, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(boss.x + size * 0.28, boss.y - size * 0.18, size * 0.07, 0, Math.PI * 2); ctx.fill()
    ctx.restore()

    const barW = 260
    ctx.strokeStyle = '#ffdd66'
    ctx.strokeRect(W / 2 - barW / 2, 22, barW, 9)
    ctx.fillStyle = '#ffdd66'
    ctx.fillRect(W / 2 - barW / 2, 22, (barW * boss.hp) / boss.maxHp, 9)
    drawGlowText(ctx, 'SKULL KING', W / 2, 18, 13, '#ffdd66')
  }
}
