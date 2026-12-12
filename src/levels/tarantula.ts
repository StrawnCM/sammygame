// Coordinates in the tunnel are measured at the near plane. Wall order is
// floor, right, ceiling, left. Depth decreases as the spider approaches.
type Point = [number, number]
type Joint = [number, number, number]
type Pen = CanvasRenderingContext2D
const focal = 430
const tau = Math.PI * 2
const stride = 68.75

export function tunnel() {
  const layer = document.createElement('canvas')
  layer.width = 960; layer.height = 600
  const c = layer.getContext('2d')!
  const g = c.createLinearGradient(0, 0, 0, 600)
  g.addColorStop(0, '#000'); g.addColorStop(1, '#003400')
  c.fillStyle = g; c.fillRect(0, 0, 960, 600)
  c.translate(480, 300)
  c.shadowBlur = 4; c.shadowColor = '#007533'
  c.lineWidth = 1.5; c.strokeStyle = '#006529'
  for (let i = 1; i <= 17; i++) {
    const f = focal / (focal + 135 * i)
    c.strokeRect(-480 * f, -300 * f, 960 * f, 600 * f)
  }
  function rays(x: number, y: number, count: number, color: string, width: number) {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath()
    for (let i = -count; i <= count; i++)for (const sign of [-1, 1]) {
      c.moveTo(0, 0); c.lineTo(x ? x * sign : i * 48, y ? y * sign : i * 50)
    }
    c.stroke()
  }
  rays(0, 300, 10, '#00481b', 1.3); rays(480, 0, 6, '#005223', 1.3)
  c.strokeStyle = '#009449'; c.lineWidth = 2
  for (const sign of [-1, 1]) {
    c.beginPath(); c.moveTo(-480, 300 * sign); c.lineTo(480, -300 * sign); c.stroke()
  }
  c.shadowBlur = 0; c.scale(1.6, 1)
  const fog = c.createRadialGradient(0, 0, 32, 0, 0, 160)
  fog.addColorStop(0, '#000903'); fog.addColorStop(1, '#00090300')
  c.fillStyle = fog; c.fillRect(-160, -160, 320, 320)
  return layer
}

export class Tarantula {
  z = 1640
  constructor(readonly wall: number, readonly lane: number) { }
  get scale() { return focal / this.z }
  get phase() { return (1640 - this.z) / stride }
  get lift() { return 26 + 2 * Math.sin(this.phase * tau * 2) }
  advance(dt: number) {
    this.z -= stride * 2.5 * dt
    return this.z <= 360
  }

  // a is across the surface, b is toward the viewer, h is off the wall.
  project(a: number, b: number, h = 0): Point {
    const m = focal / (this.z - b), sign = this.wall < 2 ? 1 : -1
    return this.wall % 2 ? [480 + sign * (480 - h) * m, 300 + (this.lane + a) * m]
      : [480 + (this.lane + a) * m, 300 + sign * (300 - h) * m]
  }

  leg(j: number, i: number): Joint[] {
    const q = (this.phase + .5 * ((i + Number(j === 1)) % 2)) % 1
    // On the planted half-step, z - b stays constant even when speed changes.
    const dz = stride * (q < .5 ? .25 - q : -.25 * Math.cos(tau * (q - .5)))
    const air = q < .5 ? 0 : 23 * Math.sin(tau * (q - .5))
    const a = j * [58, 87, 95, 76][i], b = [80, 30, -24, -70][i]
    return [[j * 15, 24 - i * 14, this.lift], [a * .65, b * .52 + dz * .28, 49 + air * .57], [a * .91, b * .82 + dz * .7, 23 + air * .85], [a, b + dz, air]]
  }

  hit(x: number, y: number) {
    const near = ([u, v]: Point, r: number) => Math.hypot(x - u, y - v) <= Math.max(15, r * this.scale)
    if (near(this.project(0, -24, this.lift + 6), 36) || near(this.project(0, 16, this.lift), 32)) return true
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const points = this.leg(side, i).map(j => this.project(...j))
      for (let k = 1; k < points.length; k++) {
        const [u, v] = points[k - 1], dx = points[k][0] - u, dy = points[k][1] - v
        const t = Math.max(0, Math.min(1, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1)))
        if (Math.hypot(x - u - t * dx, y - v - t * dy) < Math.max(5, 9 * this.scale)) return true
      }
    }
    return false
  }

  draw(c: Pen) {
    const s = this.scale, P = (a: number, b: number, h = 0) => this.project(a, b, h)
    function line(a: Point, b: Point, color: string, w: number) {
      c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.strokeStyle = color; c.lineWidth = w * s; c.stroke()
    }
    function dot(p: Point, r: number, color: string) {
      c.fillStyle = color; c.beginPath(); c.arc(...p, r * s, 0, tau); c.fill()
    }
    function limb(leg: Joint[]) {
      for (let i = 0; i < leg.length - 1; i++) {
        const a = P(...leg[i]), b = P(...leg[i + 1]), r = [6, 5, 3.4][i], d = r * s * .5
        line(a, b, '#26000d', 2 * r + 3); dot(a, r + 1, '#28000c')
        line(a, b, ['#ba122a', '#ff372e', '#cd1027'][i], 2 * r); dot(a, r, '#ff5237')
        line([a[0] - d, a[1] - d], [b[0] - d, b[1] - d], '#ff8050', r * .46)
        dot(b, r * .72, '#61051b')
      }
    }
    function body([x, y]: Point, r: number, colors: string[]) {
      const tuft = (a: number, l: number): Point => [x + Math.cos(a) * l * r * s, y + Math.sin(a) * l * r * s]
      for (let n = 0; n < 52; n++) {
        const a = n * tau / 52
        c.fillStyle = n % 3 ? '#c31024' : '#73001a'; c.beginPath()
        c.moveTo(...tuft(a - .11, .9)); c.lineTo(...tuft(a + .02, 1.04 + .09 * Math.sin(n * 74) ** 2))
        c.lineTo(...tuft(a + .11, .9)); c.fill()
      }
      colors.forEach((color, i) => dot([x - r * i * .08 * s, y - r * i * .11 * s], r * (1 - .17 * i), color))
    }
    c.save(); c.lineCap = 'round'
    const legs: Joint[][] = []
    for (const j of [-1, 1]) for (let i = 0; i < 4; i++) {
      const leg = this.leg(j, i); legs.push(leg)
      const shadow = leg.map(([a, b]) => P(a, b))
      for (let k = 1; k < 4; k++)line(shadow[k - 1], shadow[k], '#001509', 6)
    }
    c.fillStyle = '#001207'; c.beginPath(); c.ellipse(...P(0, 0), 34 * s, 24 * s, 0, 0, tau); c.fill()
    for (const leg of legs) if (leg[3][1] < 0) limb(leg)
    body(P(0, -24, this.lift + 6), 31, ['#27000e', '#820722', '#bf1027', '#ec192a', '#ff4733', '#ff6742'])
    for (const leg of legs) if (leg[3][1] >= 0) limb(leg)
    body(P(0, 16, this.lift), 24, ['#20000c', '#810820', '#c40820', '#f62d28', '#ff5235'])
    for (const j of [-1, 1]) {
      limb([[j * 10, 30, 22], [j * 18, 47, 20], [j * 13, 56, 12]])
      line(P(j * 6, 36, 21), P(j * 4, 44, 14), '#ffe7ba', 3)
      for (const [a, h, r] of [[9, 34, 7], [18, 33, 3.4]]) {
        const p = P(a * j, 35, h)
        dot(p, r + 2, '#370010'); dot(p, r, '#ffad16'); dot(p, r * .63, '#ffffb5')
      }
    }
    c.restore()
  }
}
