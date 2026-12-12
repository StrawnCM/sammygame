// LEVEL 2 — ASTEROID BELT (dodge-and-survive; movement finally matters)
// WASD/arrows to fly. Hitting a rock cracks your shield: solve to repair it.
// Fly through warp gates for bonus problems worth coins and a distance jump.

import { Pulses } from './pulses.ts'
import { audio } from '../core/audio.ts'
import { clamp, randInt, randRange } from '../core/rng.ts'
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

const RUN_DISTANCE = 100 // progress points to finish

interface Rock {
  x: number
  y: number
  vy: number
  vx: number
  radius: number
  spin: number
  angle: number
  verts: number[]
}

interface Gate {
  x: number
  y: number
  vy: number
  width: number
}

interface Coin {
  x: number
  y: number
  vy: number
}

export class AsteroidsLevel implements Level {
  name = 'Asteroid Dodge'
  bias: Level['bias'] = ['dec', 'placevalue']
  aim = false
  intro = 'WASD to dodge. Space to blast rocks!\nWarp gates = bonus coins.'

  private api!: LevelApi
  private ship = { x: W / 2, y: H - 90 }
  private shield = 2
  private shieldMax = 2
  private invuln = 0
  private pulses = new Pulses()
  fire() {
    if (!this.done && !this.asking) this.pulses.fire(this.ship.x, this.ship.y - 18)
  }
  private rocks: Rock[] = []
  private gates: Gate[] = []
  private coins: Coin[] = []
  private stars: Star[] = []
  private particles: Particle[] = []
  private distance = 0
  private gateTimer = 7
  private asking = false // guards against rock + gate opening two prompts in one frame
  private done = false
  private time = 0

  init(api: LevelApi) {
    this.api = api
    this.stars = makeStars(90, H)
    if (api.hasPerk('shield')) {
      this.shieldMax = 3
      this.shield = 3
    }
    api.setProgress(`${Math.floor(this.distance)}% of the belt`)
  }

  private makeRock(): Rock {
    const radius = randRange(16, 42)
    const verts = Array.from({ length: 9 }, () => randRange(0.72, 1.15))
    return {
      x: randInt(30, W - 30),
      y: -60,
      vy: randRange(110, 210),
      vx: randRange(-36, 36),
      radius,
      spin: randRange(-1.6, 1.6),
      angle: Math.random() * Math.PI * 2,
      verts,
    }
  }

  private async shieldRepair() {
    this.asking = true
    const problem = this.api.engine.next(1, this.bias)
    const result = await this.api.ask(problem, 'SHIELD DAMAGED — SOLVE TO REPAIR')
    if (result.correct) {
      this.shield = this.shieldMax
      this.api.toast('Shield restored!')
      audio.play('heart')
    } else {
      this.shield = 1
      this.api.damage(20)
      this.api.toast('Patched it halfway — watch out!')
    }
    this.invuln = 2
    this.asking = false
  }

  private async warpBonus() {
    this.asking = true
    const problem = this.api.engine.next(1, this.bias)
    const result = await this.api.ask(problem, 'WARP GATE BONUS')
    if (result.correct) {
      const reward = 20 + randInt(0, 15)
      this.api.addCoins(reward)
      this.distance = Math.min(RUN_DISTANCE, this.distance + 7)
      this.api.toast(`WARP! +${reward} coins, +7% distance`)
      burst(this.particles, this.ship.x, this.ship.y, '#00ffff', 26, 220)
    } else {
      this.api.toast('Gate fizzled... no boost this time.')
    }
    this.asking = false
  }

  update(dt: number) {
    if (this.done || this.asking) return
    this.time += dt
    const speed = this.api.speed()
    this.invuln = Math.max(0, this.invuln - dt)

    // player movement (not speed-scaled — controls always feel the same)
    const move = 330 * dt
    if (this.api.stage.left()) this.ship.x -= move
    if (this.api.stage.right()) this.ship.x += move
    if (this.api.stage.up()) this.ship.y -= move
    if (this.api.stage.down()) this.ship.y += move
    this.ship.x = clamp(this.ship.x, 24, W - 24)
    this.ship.y = clamp(this.ship.y, 60, H - 26)

    // world scroll
    for (const star of this.stars) {
      star.y += 40 * star.z * speed * dt
      if (star.y > H) {
        star.y = 0
        star.x = Math.random() * W
      }
    }

    const density = 0.85 + this.distance / 60 // thickens as you go deeper
    if (Math.random() < 1 - Math.exp(-density * speed * dt)) this.rocks.push(this.makeRock())
    if (Math.random() < 1 - Math.exp(-0.25 * speed * dt)) {
      this.coins.push({ x: randInt(30, W - 30), y: -20, vy: randRange(100, 160) })
    }
    this.gateTimer -= dt
    if (this.gateTimer <= 0 && this.gates.length === 0) {
      this.gateTimer = randRange(11, 16)
      this.gates.push({ x: randInt(120, W - 120), y: -40, vy: 95, width: 110 })
    }

    this.pulses.step(dt)
    this.rocks = this.rocks.filter((rock) => {
      rock.y += rock.vy * speed * dt
      rock.x += rock.vx * speed * dt
      rock.angle += rock.spin * dt
      if (this.pulses.hit(rock.x, rock.y, rock.radius)) {
        burst(this.particles, rock.x, rock.y, '#ffb347')
        audio.play('hit')
        this.api.addScore(10)
        return false
      }
      if (rock.y > H + 70) return false
      if (this.invuln <= 0 && Math.hypot(rock.x - this.ship.x, rock.y - this.ship.y) < rock.radius + 14) {
        burst(this.particles, this.ship.x, this.ship.y, '#ff7755', 20, 200)
        audio.play('explode')
        this.shield--
        this.invuln = 1.2
        if (this.shield <= 0) {
          void this.shieldRepair()
        } else {
          this.api.toast(`Shield: ${this.shield}/${this.shieldMax}`)
        }
        return false
      }
      return true
    })

    if (this.asking) return
    this.coins = this.coins.filter((coin) => {
      coin.y += coin.vy * speed * dt
      if (coin.y > H + 30) return false
      if (Math.hypot(coin.x - this.ship.x, coin.y - this.ship.y) < 24) {
        this.api.addCoins(1)
        this.api.addScore(10)
        return false
      }
      return true
    })

    this.gates = this.gates.filter((gate) => {
      gate.y += gate.vy * speed * dt
      if (gate.y > H + 40) return false
      if (Math.abs(gate.y - this.ship.y) < 16 && Math.abs(gate.x - this.ship.x) < gate.width / 2) {
        void this.warpBonus()
        return false
      }
      return true
    })

    if (this.asking) return
    this.distance += dt * 1.45 * speed
    this.api.setProgress(`${Math.min(100, Math.floor(this.distance))}% of the belt`)
    if (this.distance >= RUN_DISTANCE) {
      this.done = true
      burst(this.particles, this.ship.x, this.ship.y, '#00ff66', 40, 300)
      this.api.banner('BELT CLEARED!', 1500)
      setTimeout(() => this.api.complete(), 1000)
    }

    this.particles = stepParticles(this.particles, dt)
  }

  draw() {
    const ctx = this.api.ctx
    ctx.fillStyle = '#000015'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#9fe6ff'
    for (const star of this.stars) ctx.fillRect(star.x, star.y, star.z, star.z)

    const nebula = ctx.createRadialGradient(W * 0.75, H * 0.25, 10, W * 0.75, H * 0.25, W * 0.5)
    nebula.addColorStop(0, 'rgba(150,120,255,0.12)')
    nebula.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = nebula
    ctx.fillRect(0, 0, W, H)

    for (const gate of this.gates) this.drawGate(ctx, gate)
    for (const rock of this.rocks) this.drawRock(ctx, rock)
    for (const coin of this.coins) this.drawCoin(ctx, coin)
    this.pulses.draw(ctx)
    this.drawShip(ctx)
    drawParticles(ctx, this.particles)

    // progress bar
    ctx.save()
    ctx.strokeStyle = '#00ff66'
    ctx.shadowColor = '#00ff66'
    ctx.shadowBlur = 6
    ctx.strokeRect(W / 2 - 150, 14, 300, 10)
    ctx.fillStyle = '#00ff66'
    ctx.fillRect(W / 2 - 150, 14, (300 * Math.min(100, this.distance)) / 100, 10)
    ctx.restore()
    drawGlowText(ctx, 'HOME', W / 2 + 175, 24, 13, '#00ff66', 'left')

    // shield pips
    for (let i = 0; i < this.shieldMax; i++) {
      ctx.save()
      ctx.strokeStyle = '#00ffff'
      ctx.globalAlpha = i < this.shield ? 1 : 0.18
      ctx.shadowColor = '#00ffff'
      ctx.shadowBlur = 8
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(30 + i * 26, H - 26, 10, Math.PI * 0.8, Math.PI * 2.2)
      ctx.stroke()
      ctx.restore()
    }
  }

  private drawShip(ctx: CanvasRenderingContext2D) {
    const { x, y } = this.ship
    const blink = this.invuln > 0 && Math.floor(this.time * 12) % 2 === 0
    if (blink) return
    ctx.save()
    ctx.shadowColor = '#7afcff'
    ctx.shadowBlur = 14
    ctx.fillStyle = '#aef'
    ctx.beginPath()
    ctx.moveTo(x, y - 18)
    ctx.lineTo(x - 13, y + 14)
    ctx.lineTo(x, y + 8)
    ctx.lineTo(x + 13, y + 14)
    ctx.closePath()
    ctx.fill()
    // thruster
    ctx.fillStyle = '#ffb347'
    ctx.shadowColor = '#ff7a00'
    ctx.beginPath()
    ctx.moveTo(x - 5, y + 12)
    ctx.lineTo(x, y + 20 + Math.random() * 7)
    ctx.lineTo(x + 5, y + 12)
    ctx.closePath()
    ctx.fill()
    if (this.shield > 0) {
      ctx.strokeStyle = 'rgba(0,255,255,0.35)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x, y, 24, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawRock(ctx: CanvasRenderingContext2D, rock: Rock) {
    ctx.save()
    ctx.translate(rock.x, rock.y)
    ctx.rotate(rock.angle)
    ctx.fillStyle = '#5a4a3a'
    ctx.strokeStyle = '#b09a7a'
    ctx.lineWidth = 2
    ctx.shadowColor = '#886644'
    ctx.shadowBlur = 8
    ctx.beginPath()
    rock.verts.forEach((v, i) => {
      const a = (i / rock.verts.length) * Math.PI * 2
      const px = Math.cos(a) * rock.radius * v
      const py = Math.sin(a) * rock.radius * v
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  private drawGate(ctx: CanvasRenderingContext2D, gate: Gate) {
    ctx.save()
    ctx.strokeStyle = '#00ffff'
    ctx.shadowColor = '#00ffff'
    ctx.shadowBlur = 16
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(gate.x - gate.width / 2, gate.y)
    ctx.lineTo(gate.x + gate.width / 2, gate.y)
    ctx.stroke()
    ctx.fillStyle = '#00ffff'
    ctx.fillRect(gate.x - gate.width / 2 - 5, gate.y - 14, 10, 28)
    ctx.fillRect(gate.x + gate.width / 2 - 5, gate.y - 14, 10, 28)
    ctx.globalAlpha = 0.5 + Math.sin(this.time * 6) * 0.3
    drawGlowText(ctx, '? BONUS ?', gate.x, gate.y - 20, 13, '#00ffff')
    ctx.restore()
  }

  private drawCoin(ctx: CanvasRenderingContext2D, coin: Coin) {
    ctx.save()
    ctx.fillStyle = '#ffd966'
    ctx.shadowColor = '#ffd966'
    ctx.shadowBlur = 10
    ctx.beginPath()
    ctx.arc(coin.x, coin.y, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = '#fff2bb'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(coin.x, coin.y, 4.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }
}
