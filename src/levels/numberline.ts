import type { Level, LevelApi } from '../game.ts'
import { Pulses } from './pulses.ts'
import { clamp, randInt } from '../core/rng.ts'
import { audio } from '../core/audio.ts'
import type { Problem } from '../math/types.ts'
import { burst, drawGlowText, drawParticles, makeStars, stepParticles, type Particle } from './common.ts'

const left = 90, width = 780, sea = 409, goal = 6
const ice = '#93faff', yellow = '#ffe784', rose = '#ff7799'
export class NumberLineLevel implements Level {
  name = 'Moon Hopper'
  bias = []
  aim = true
  intro = 'Land on the right number to rescue a moonling!\nClick a pad or use ← → and Enter. Space fires.'
  private api!: LevelApi
  private problem!: Problem
  private time = 0
  private stars = makeStars(140, 440)
  private particles: Particle[] = []
  private count = 0
  private divisions = 10
  private target = 0
  private selected = 0
  private ship = 480
  private from = 480
  private phase: 'aim' | 'jump' | 'storm' | 'land' | 'done' = 'aim'
  private elapsed = 0
  private lastKey = 0
  private lastMouse = -1
  private hit = false
  private bonus = false
  private misses = 0
  private chain = 0
  private pulses = new Pulses()
  private rocks: { x: number, y: number, v: number, r: number }[] = []
  private nextRock = 0
  private grace = 0
  private shipY() {
    const t = this.phase === 'jump' ? this.elapsed / .7 : 0
    return sea - 32 - 650 * t * (1 - t) + Math.sin(this.time * 4) * 3
  }
  fire() {
    if (this.phase !== 'done') this.pulses.fire(this.ship, this.shipY() - 28)
  }
  private storm(dt: number) {
    const s = this.api.stage
    const dir = Number(s.right()) - Number(s.left())
    const slide = dir ? dir * 390 * dt : s.pointer.down ? clamp(s.pointer.x - this.ship, -390 * dt, 390 * dt) : 0
    this.ship = clamp(this.ship + slide, 45, 915)
    this.grace -= dt
    this.nextRock -= dt
    if (this.nextRock <= 0 && this.elapsed < 5.5) {
      this.nextRock = this.count === 2 ? .93 : .72
      const x = this.ship
      // A warning trail marks the incoming path. Always leave an escape gap.
      for (const offset of [0, x < 480 ? 165 : -165]) {
        this.rocks.push({ x: x + offset, y: 108, r: randInt(16, 23), v: randInt(160, 215) * this.api.speed() })
      }
    }
    this.rocks = this.rocks.filter(r => {
      r.y += r.v * dt
      if (this.pulses.hit(r.x, r.y, r.r)) {
        burst(this.particles, r.x, r.y, yellow); this.api.addScore(20); audio.play('hit'); return false
      }
      if (Math.hypot(r.x - this.ship, r.y - this.shipY()) < r.r + 20) {
        if (this.grace <= 0) { this.grace = 1; this.api.damage(10) }
        burst(this.particles, r.x, r.y, rose); return false
      }
      return r.y < 460
    })
    if (this.elapsed >= 5.5 && !this.rocks.length) {
      this.pulses.clear()
      this.next()
    }
  }

  init(api: LevelApi) {
    this.api = api
    this.next()
    api.stage.onShoot = (x, y) => {
      if (this.phase !== 'aim' || y < 200 || y > 520 || x < 42 || x > 918) return
      this.selected = this.index(x)
      this.launch()
    }
  }
  dispose() { this.api.stage.onShoot = null }
  private x(i: number) { return left + i * width / this.divisions }
  private index(x: number) { return clamp(Math.round((x - left) / width * this.divisions), 0, this.divisions) }
  private comet() { return 480 + 390 * Math.sin(this.time * 1.55) }
  private next() {
    let p = this.api.engine.nextNumberLine(4)
    for (let i = 0; i < 8 && p.prompt === this.problem?.prompt; i++)p = this.api.engine.nextNumberLine(4)
    this.problem = p
    const line = p.line!
    this.divisions = Math.round((line.max - line.min) / line.tickStep)
    this.target = Math.round((line.target - line.min) / line.tickStep)
    this.selected = this.index(this.ship)
    this.misses = 0
    this.phase = 'aim'
    this.api.setProgress(`${this.count} / ${goal} rescued`)
  }
  private launch() {
    this.from = this.ship
    this.bonus = Math.abs(this.comet() - this.x(this.selected)) < 55
    this.phase = 'jump'; this.elapsed = 0
    audio.play('shoot')
    burst(this.particles, this.ship, 365, ice, 12, 80)
  }
  update(dt: number) {
    if (this.phase === 'done') return
    const a = this.api, s = a.stage
    this.time += dt * a.speed()
    this.elapsed += dt
    this.particles = stepParticles(this.particles, dt)
    this.pulses.step(dt)
    if (this.phase === 'storm') { this.storm(dt); return }
    const key = s.keys.has('enter') ? 2 : Number(s.right()) - Number(s.left())
    if (this.phase === 'aim') {
      if (this.lastMouse !== s.pointer.x) this.selected = this.index(s.pointer.x)
      if (key !== this.lastKey) {
        if (key === 2) this.launch()
        else this.selected = clamp(this.selected + key, 0, this.divisions)
      }
    } else if (this.phase === 'jump') {
      this.ship = this.from + (this.x(this.selected) - this.from) * Math.min(1, this.elapsed / .7)
      if (this.elapsed >= .7) {
        this.hit = this.selected === this.target
        this.phase = 'land'; this.elapsed = 0
        if (this.hit) {
          this.count++
          this.chain = this.misses ? 0 : this.chain + 1
          a.recordAim(this.problem, this.misses === 0)
          a.addScore(50 + 10 * this.chain); a.addCoins(this.bonus ? 6 : 2)
          audio.play('correct')
          burst(this.particles, this.ship, 390, yellow, 44, 260)
          a.setProgress(`${this.count} / ${goal} rescued`)
        } else {
          this.chain = 0; this.misses++
          audio.play('wrong')
          burst(this.particles, this.ship, 390, rose)
          if (this.misses === 2) a.recordAim(this.problem, false)
        }
      }
    } else if (this.elapsed > (this.hit ? 1.15 : this.misses === 1 ? 1.5 : 2.6)) {
      if (this.count === goal) { this.phase = 'done'; a.complete(); return }
      if (this.hit && this.count % 2 === 0) {
        this.phase = 'storm'; this.elapsed = 0; this.nextRock = .75; this.grace = 0
        audio.play('boss')
        return
      }
      if (this.hit || this.misses >= 2) this.next()
      else this.phase = 'aim'
    }
    this.lastKey = key; this.lastMouse = s.pointer.x
  }

  private moonling(x: number, y: number, k: number) {
    const c = this.api.ctx; c.save(); c.translate(x, y); c.scale(k, k)
    c.fillStyle = '#94ffac'; c.beginPath(); c.ellipse(0, 0, 16, 13, 0, 0, Math.PI * 2); c.fill()
    for (const i of [-1, 1]) {
      c.fillRect(i * 9 - 1, -18, 2, 9); c.fillRect(i * 9 - 3, -19, 6, 4)
      c.fillStyle = '#0c2146'; c.fillRect(i * 6 - 2, -5, 4, 6); c.fillStyle = '#94ffac'
    }
    c.fillStyle = '#0c2146'; c.fillRect(-3, 5, 6, 2); c.restore()
  }

  draw() {
    const c = this.api.ctx, line = this.problem.line!
    const sky = c.createLinearGradient(0, 0, 0, 600)
    sky.addColorStop(0, '#040d28'); sky.addColorStop(.49, '#383575'); sky.addColorStop(.75, '#cd668f'); sky.addColorStop(1, '#100e32')
    c.fillStyle = sky; c.fillRect(0, 0, 960, 600)
    for (const s of this.stars) {
      c.fillStyle = 'rgba(243,250,255,' + (.62 + .36 * Math.sin(this.time + s.x)) + ')'
      c.fillRect((s.x + 960 - this.time * s.z % 960) % 960, s.y, s.z, s.z)
    }
    c.save(); c.translate(803, 178); c.rotate(-.32)
    const planet = c.createLinearGradient(0, -72, 0, 72)
    planet.addColorStop(0, '#ffdc91'); planet.addColorStop(.55, '#e572ad'); planet.addColorStop(1, '#582a84')
    c.fillStyle = planet; c.beginPath(); c.arc(0, 0, 72, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#ffc4aa'; c.lineWidth = 6; c.beginPath(); c.ellipse(0, 0, 114, 19, 0, -.3, Math.PI + .3); c.stroke(); c.restore()
    for (let j = 0; j < 2; j++) {
      c.fillStyle = j ? '#151537' : '#39305f'; c.beginPath(); c.moveTo(0, 600)
      for (let i = 0; i <= 24; i++)c.lineTo(i * 40, 368 + 60 * j + Math.sin(i * 16 + j) * 49 + Math.cos(i * 4) * 23)
      c.lineTo(960, 600); c.fill()
    }
    const storm = this.phase === 'storm'
    if (storm) {
      drawGlowText(c, 'METEOR SHOWER', 480, 56, 32, rose)
      c.fillStyle = yellow; c.fillRect(320, 78, 320 * Math.max(0, 1 - this.elapsed / 5.5), 5)
      for (const r of this.rocks) {
        c.save()
        const tail = c.createLinearGradient(0, r.y - 92, 0, r.y)
        tail.addColorStop(0, '#ff355500'); tail.addColorStop(1, '#ff974b')
        c.fillStyle = tail; c.beginPath(); c.moveTo(r.x - r.r, r.y); c.lineTo(r.x, r.y - 92); c.lineTo(r.x + r.r, r.y); c.fill()
        c.fillStyle = '#62223f'; c.shadowColor = rose; c.shadowBlur = 14; c.strokeStyle = '#ffb264'; c.lineWidth = 3
        c.beginPath(); c.arc(r.x, r.y, r.r, 0, Math.PI * 2); c.fill(); c.stroke()
        c.fillStyle = '#bc4960'; c.beginPath(); c.arc(r.x - 5, r.y - 4, 6, 0, Math.PI * 2); c.fill()
        c.fillStyle = '#ff9a79'; c.fillRect(r.x - 9, sea - 3, 18, 5); c.restore()
      }
    } else {
      drawGlowText(c, 'LAND ON', 480, 51, 16, ice)
      const label = this.problem.prompt
      drawGlowText(c, label, 480, 103, Math.min(46, 600 / label.length), '#ffffff')
    }
    for (let i = 0; i < goal; i++) {
      if (i < this.count) this.moonling(762 + 32 * i, 36, .74)
      else { c.strokeStyle = '#928ec8'; c.lineWidth = 2; c.beginPath(); c.arc(762 + 32 * i, 36, 10, 0, Math.PI * 2); c.stroke() }
    }
    const result = this.phase === 'land'
    const reveal = result && !this.hit && this.misses >= 2
    c.fillStyle = ice; c.fillRect(left, sea, width, 3)
    if (!storm) {
      for (let i = 0; i <= this.divisions; i++) {
        const x = this.x(i)
        const color = (reveal && i === this.target) ? '#94ffac' : i === this.selected ? (result && !this.hit ? rose : yellow) : ice
        c.fillStyle = '#090f2b'; c.beginPath(); c.moveTo(x - 30, sea); c.lineTo(x, sea + 33); c.lineTo(x + 30, sea); c.fill()
        c.fillStyle = color; c.fillRect(x - 28, sea - 5, 56, 9); c.fillRect(x - 2, sea + 4, 4, 13)
        const show = i === 0 || i === this.divisions || i * 2 === this.divisions || reveal && i === this.target
        if (show) drawGlowText(c, String(+(i * line.tickStep).toFixed(3)), x, sea + 57, 20, color)
        if (i === this.selected) drawGlowText(c, '▼', x, sea - 62, 21, color)
      }
      const comet = this.comet()
      for (let i = 0; i < 9; i++) {
        c.fillStyle = 'rgba(255,219,100,' + (1 - i / 9) + ')'; c.beginPath()
        c.arc(480 + 390 * Math.sin((this.time - i * .014) * 1.55), 295, 10 - i, 0, Math.PI * 2); c.fill()
      }
      drawGlowText(c, '✦', comet, 303, 26, '#fff')
    }
    this.pulses.draw(c)
    const y = this.shipY()
    if (this.phase === 'aim') {
      c.fillStyle = '#fffac799'
      for (let i = 1; i < 17; i++) {
        const u = i / 17
        c.fillRect(this.ship + (this.x(this.selected) - this.ship) * u, y - 650 * u * (1 - u), 4, 4)
      }
    }
    c.save(); c.translate(this.ship, y)
    if (storm && this.grace > 0 && Math.sin(this.time * 30) > 0) c.globalAlpha = .4
    c.fillStyle = '#91e9ff'; c.beginPath(); c.arc(0, -6, 22, Math.PI, 2 * Math.PI); c.fill()
    c.fillStyle = '#112852'; c.fillRect(-16, -13, 32, 11)
    c.fillStyle = ice; c.fillRect(-9, -10, 5, 6); c.fillRect(4, -10, 5, 6)
    c.fillStyle = '#eee9ff'; c.beginPath(); c.ellipse(0, 0, 32, 9, 0, 0, Math.PI * 2); c.fill()
    c.fillStyle = yellow; c.fillRect(-15, 10, 30, 5); c.restore()
    if (result && this.hit) this.moonling(this.ship, y - 50 - this.elapsed * 65, 1.2)
    drawParticles(c, this.particles)
    if (storm) {
      drawGlowText(c, '←  DODGE  →     •     SPACE TO FIRE', 480, 516, 22, ice)
      drawGlowText(c, 'Protect your passengers!  +20 per meteor', 480, 557, 16, yellow)
      return
    }
    const text = result ? (this.hit ? `Rescued!  +${this.bonus ? 6 : 2} coins   •   Chain ${this.chain}` : reveal ? `The green pad is ${line.target}` : `Go ${this.target > this.selected ? 'right' : 'left'}!  ${this.problem.hint}`) : 'Click a landing pad  •  Or use ← → and Enter'
    drawGlowText(c, text, 480, 524, 21, result && !this.hit ? yellow : ice)
    drawGlowText(c, 'Launch when the comet is above your pad for +4 coins', 480, 563, 16, yellow)
  }
}
