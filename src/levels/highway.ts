import type { Level, LevelApi } from '../game.ts'
import type { Problem } from '../math/types.ts'
import { audio } from '../core/audio.ts'
import { clamp, randInt } from '../core/rng.ts'
import { burst, drawGlowText, drawParticles, makeStars, stepParticles, type Particle } from './common.ts'

const horizon = 190
const goal = 6
const cyan = '#55faff', pink = '#ff488e', gold = '#ffdc78'
type Traffic = { lane: number, depth: number, coin: boolean }
export class HighwayLevel implements Level {
  name = 'Neon Highway'
  aim = false
  bias = []
  intro = '← → or A / D to steer. Dodge traffic.\nDrive through the correct answer!'
  private api!: LevelApi
  private lane = 1
  private pos = 1
  private direction = 0
  private held = 0
  private clock = 0
  private distance = 0
  private stars = makeStars(95, horizon)
  private cars: Traffic[] = []
  private particles: Particle[] = []
  private problem: Problem | null = null
  private cleared = 0
  private boost = 0
  private time = 0
  private feedback = ''
  private right = false
  private phase: 'race' | 'gate' | 'result' | 'done' = 'race'
  private spawn = 1
  private shield = 0
  private flash = 0
  private firedLane = 1
  fire() {
    if (this.phase === 'done') return
    this.flash = .14
    this.firedLane = this.lane
    audio.play('shoot')
    const car = this.cars.find(c => !c.coin && c.lane === this.lane)
    if (car) {
      this.cars.splice(this.cars.indexOf(car), 1)
      const t = car.depth ** 1.6
      burst(this.particles, this.at(car.lane, t), horizon + 320 * t, pink)
      this.api.addScore(10)
    }
  }

  init(api: LevelApi) {
    this.api = api
    api.setProgress('0 / 6 gates')
    api.stage.onShoot = (x, y) => {
      const span = this.span(clamp((y - horizon) / 320, 0, 1))
      this.lane = clamp(Math.round((x - this.center(clamp((y - horizon) / 320, 0, 1))) / span) + 1, 0, 2)
    }
  }
  dispose() { this.api.stage.onShoot = null }
  private center(t: number) { return 480 + Math.sin(this.distance * .57) * 112 * (1 - t) ** 2 }
  private span(t: number) { return 35 + t * 185 }
  private at(lane: number, t: number) { return this.center(t) + (lane - 1) * this.span(t) }
  update(dt: number) {
    if (this.phase === 'done') return
    const a = this.api, s = a.stage
    this.flash -= dt
    this.clock += dt
    const dir = Number(s.right()) - Number(s.left())
    this.held -= dt
    if (dir && (dir !== this.direction || this.held <= 0)) {
      this.lane = clamp(this.lane + dir, 0, 2)
      this.held = dir === this.direction ? .21 : .32
      audio.play('click')
    }
    this.direction = dir
    this.pos += (this.lane - this.pos) * (1 - Math.exp(-16 * dt))
    const speed = a.speed() * (this.boost > 0 ? 1.38 : 1)
    this.distance += dt * speed
    this.time += dt * (this.phase === 'race' ? speed : 1)
    this.boost -= dt
    this.shield -= dt
    this.particles = stepParticles(this.particles, dt)
    if (this.phase === 'race') {
      this.spawn -= dt * speed
      if (this.spawn <= 0 && this.time < 3.9) {
        const lane = randInt(0, 2)
        this.cars.push({ lane, depth: 0, coin: false }, { lane: (lane + randInt(1, 2)) % 3, depth: 0, coin: true })
        this.spawn = 1.23
      }
      this.cars = this.cars.filter(car => {
        car.depth += dt * speed * .56
        if (car.depth < 1) return true
        if (Math.abs(car.lane - this.pos) < .46) {
          if (car.coin) { a.addCoins(1); a.addScore(15) }
          else if (this.shield <= 0) { this.shield = 1.2; a.damage(10) }
          burst(this.particles, this.at(car.lane, 1), 500, car.coin ? gold : pink, 18)
        }
        return false
      })
      if (this.time >= 5.6) {
        this.cars = []
        this.phase = 'gate'
        this.time = 0
        const prev = this.problem?.choices?.join()
        this.problem = a.engine.nextGate()
        if (prev === this.problem.choices?.join()) this.problem = a.engine.nextGate()
        audio.play('levelup')
      }
    } else if (this.phase === 'gate' && this.time >= 5.5) {
      const p = this.problem!
      this.right = this.lane === p.answer
      a.recordAim(p, this.right)
      if (this.right) {
        this.cleared++
        this.feedback = 'BOOST  +100'
        this.boost = 3.6
        a.addScore(100); a.addCoins(3)
        audio.play('correct')
        burst(this.particles, this.at(this.lane, 1), 470, cyan, 46, 310)
      } else {
        this.feedback = `Correct lane: ${p.choices![Number(p.answer)]}`
        audio.play('wrong')
        a.engine.requeue(p)
      }
      a.setProgress(`${this.cleared} / ${goal} gates`)
      this.phase = 'result'
      this.time = 0
    } else if (this.phase === 'result' && this.time > (this.right ? 1.2 : 2.4)) {
      if (this.cleared >= goal) { this.phase = 'done'; a.complete(); return }
      this.phase = 'race'
      this.time = 0; this.spawn = .25
    }
  }

  private car(x: number, y: number, k: number, player: boolean) {
    const c = this.api.ctx
    c.save(); c.translate(x, y); c.scale(k, k)
    if (player) c.rotate((this.lane - this.pos) * .16)
    const paint = player ? cyan : pink
    if (player) {
      const length = this.boost > 0 ? 108 : 32 + 6 * Math.sin(this.clock * 33)
      const trail = c.createLinearGradient(0, 12, 0, 12 + length)
      trail.addColorStop(0, this.boost > 0 ? '#fff694' : cyan); trail.addColorStop(1, '#097aff00')
      c.fillStyle = trail
      for (const i of [-1, 1]) c.fillRect(i * 27 - 7, 14, 14, length)
    }
    c.fillStyle = '#040826'
    for (const i of [-1, 1]) c.fillRect(i * 43 - 7, -13, 14, 38)
    c.shadowColor = paint; c.shadowBlur = 12; c.lineWidth = 2.5; c.strokeStyle = paint
    c.beginPath(); c.moveTo(-46, 16); c.lineTo(-49, -10); c.lineTo(-33, -17); c.lineTo(-23, -39); c.lineTo(23, -39); c.lineTo(33, -17); c.lineTo(49, -10); c.lineTo(46, 16); c.closePath(); c.fill(); c.stroke()
    c.shadowBlur = 0
    for (let i = 0; i < 5; i++) { c.fillStyle = i === 0 ? '#fff' : paint; c.fillRect(-22 - i * 2, -36 + i * 4, 44 + i * 4, 2) }
    c.fillStyle = paint; c.fillRect(-46, -9, 92, 3)
    c.fillStyle = '#ff466e'; c.shadowColor = pink; c.shadowBlur = 9
    for (const i of [-1, 1]) c.fillRect(i * 31 - 12, -2, 24, 7)
    c.fillStyle = '#e2feff'; c.fillRect(-10, 3, 20, 7)
    c.restore()
  }

  draw() {
    const c = this.api.ctx
    const sky = c.createLinearGradient(0, 0, 0, 310)
    sky.addColorStop(0, '#060928'); sky.addColorStop(.36, '#472075'); sky.addColorStop(.62, '#fa587a'); sky.addColorStop(.63, '#211048'); sky.addColorStop(1, '#080b22')
    c.fillStyle = sky; c.fillRect(0, 0, 960, 600)
    c.fillStyle = '#f6dcff'
    for (const s of this.stars) c.fillRect(s.x, s.y, s.z, s.z)
    for (let i = -58; i <= 58; i += 4) {
      const dx = Math.sqrt(58 ** 2 - i * i)
      c.fillStyle = `hsl(${28 - i * .35} 100% 70%)`; c.fillRect(732 - dx, 132 + i, dx * 2, i < 0 ? 4 : 2.6)
    }
    for (let i = 0; i < 42; i++) {
      const x = i * 24 - 8, h = 12 + Math.floor((Math.sin(i * 17.412) + 1) * 31)
      c.fillStyle = '#160f39'; c.fillRect(x, 191 - h, 23, h)
      c.fillStyle = i % 3 ? '#6c43a4' : '#ee5fa2'
      for (let j = 0; j < h - 6; j += 9)c.fillRect(x + 4, 195 - h + j, 6, 3)
    }
    for (let i = 0; i < 24; i++) {
      const t = ((i + this.distance * 5) % 24 / 24) ** 2
      c.fillStyle = '#431969'; c.fillRect(0, 190 + 420 * t, 960, 1 + t * 2)
    }
    for (let i = 0; i <= 410; i += 2) {
      const t = i / 320, x = this.center(t), w = this.span(t)
      c.fillStyle = '#101532'; c.fillRect(x - 1.5 * w, i + horizon, w * 3, 2.2)
      c.fillStyle = '#13315a'; c.fillRect(x + (this.lane - 1.5) * w, i + horizon, w, 2.2)
      for (const j of [-1, 1]) {
        c.fillStyle = this.boost > 0 ? gold : pink; c.fillRect(x + j * 1.5 * w - 3, i + horizon, 6, 2.2)
        if ((Math.log(t + .18) * 8 - this.distance * 7 + 10000) % 2 < 1) {
          c.fillStyle = '#86cfff'; c.fillRect(x + j * .5 * w, i + horizon, 1 + 4 * t, 2)
        }
      }
    }
    for (let i = 0; i < 12; i++) {
      const t = ((i + this.distance * 3) % 12 / 12) ** 2 * 1.27
      for (const j of [-1, 1]) {
        const x = this.center(t) + j * this.span(t) * 1.62
        c.fillStyle = cyan; c.fillRect(x, horizon + 260 * t, 2 + 6 * t, 60 * t + 1)
      }
    }
    for (const car of [...this.cars].reverse()) {
      const t = car.depth ** 1.6, x = this.at(car.lane, t), y = horizon + 320 * t
      if (!car.coin) this.car(x, y, .22 + t * .82, false)
      else {
        c.beginPath(); c.arc(x, y, 6 + 12 * t, 0, Math.PI * 2); c.fillStyle = gold; c.fill()
        drawGlowText(c, '$', x, y + 5, 12 + 6 * t, '#8a4704')
      }
    }
    if (this.flash > 0) {
      c.save()
      c.strokeStyle = cyan; c.shadowBlur = 10; c.shadowColor = cyan; c.lineWidth = 4
      c.globalAlpha = this.flash / .14; c.beginPath()
      c.moveTo(this.at(this.pos, 1), 477)
      for (let i = 18; i >= 0; i--)c.lineTo(this.at(this.firedLane, i / 20), horizon + 320 * i / 20)
      c.stroke(); c.restore()
    }
    if (this.phase === 'gate') {
      const t = this.time / 5.5
      const y = 259 + 197 * t ** 2
      this.problem!.choices!.forEach((str, i) => {
        const x = this.at(i, (y - horizon) / 320), on = i === this.lane
        const w = 68 + 68 * t
        c.fillStyle = on ? cyan : '#0a112f'; c.strokeStyle = cyan; c.lineWidth = 3
        c.fillRect(x - w / 2, y - 23, w, 46); c.strokeRect(x - w / 2, y - 23, w, 46)
        drawGlowText(c, str, x, y + 8, 20 + 6 * t, on ? '#08152e' : '#fff')
      })
      c.fillStyle = gold; c.fillRect(310, 93, 340 * (1 - t), 4)
    }
    if (this.shield <= 0 || Math.sin(this.clock * 28) > 0) this.car(this.at(this.pos, 1), 512, 1.14, true)
    drawParticles(c, this.particles)
    const label = this.phase === 'gate' ? this.problem!.prompt : this.phase === 'race' ? (this.boost > 0 ? 'TURBO  ✦  COLLECT GOLD' : 'DODGE RED • COLLECT GOLD') : this.feedback
    c.fillStyle = '#070a22ed'; c.fillRect(280, 23, 400, 64)
    drawGlowText(c, label, 480, 64, Math.min(26, 585 / label.length), this.phase === 'result' && !this.right ? gold : cyan)
    drawGlowText(c, '←  STEER  →     •     SPACE TO FIRE', 480, 584, 15, '#d2edff')
  }
}
