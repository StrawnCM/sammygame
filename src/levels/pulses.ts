import { audio } from '../core/audio.ts'

// A shot keeps its own position when the player moves. Sweep between frames
// so small objects are still hittable at low frame rates.
export class Pulses {
  private bolts: { x: number, y: number, previous: number, power: number }[] = []
  fire(x: number, y: number, power = 1) {
    audio.play('shoot')
    this.bolts.push({ x, y, previous: y, power })
  }
  clear() { this.bolts = [] }
  step(dt: number) {
    this.bolts = this.bolts.filter(b => {
      b.previous = b.y
      b.y -= dt * 680
      return b.previous > 0
    })
  }
  hit(x: number, y: number, r: number) {
    const i = this.bolts.findIndex(b => Math.hypot(b.x - x, Math.max(b.y - y, y - b.previous, 0)) <= r + 3)
    return i === -1 ? 0 : this.bolts.splice(i, 1)[0].power
  }
  draw(c: CanvasRenderingContext2D) {
    c.save()
    for (const b of this.bolts) {
      c.shadowBlur = 14
      c.shadowColor = c.fillStyle = b.power > 1 ? '#ffc751' : '#2becff'
      c.fillRect(b.x - 4, b.y, 8, 23)
      c.fillStyle = '#fff'
      c.fillRect(b.x - 1.5, b.y, 3, 17)
    }
    c.restore()
  }
}
