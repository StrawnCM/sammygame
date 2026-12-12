import { W } from '../core/stage.ts'

export function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  style: string,
) {
  const color = style === 'xhair-amber' ? '#ffb347' : style === 'xhair-cyan' ? '#00ffff' : '#00ff66'
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.shadowColor = color
  ctx.shadowBlur = 6
  ctx.beginPath()
  ctx.arc(x, y, 14, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - 19, y); ctx.lineTo(x - 9, y)
  ctx.moveTo(x + 9, y); ctx.lineTo(x + 19, y)
  ctx.moveTo(x, y - 19); ctx.lineTo(x, y - 9)
  ctx.moveTo(x, y + 9); ctx.lineTo(x, y + 19)
  ctx.stroke()
  if (style === 'xhair-cyan') {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, 2.5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  color: string
  size: number
}

export function burst(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  count = 14,
  power = 160,
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2
    const speed = Math.random() * power + 30
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.6 + Math.random() * 0.4,
      color,
      size: 2 + Math.random() * 3,
    })
  }
}

export function stepParticles(particles: Particle[], dt: number): Particle[] {
  return particles.filter((p) => {
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 120 * dt
    p.life -= dt * 1.4
    return p.life > 0
  })
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  ctx.save()
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life))
    ctx.fillStyle = p.color
    ctx.shadowColor = p.color
    ctx.shadowBlur = 8
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
  }
  ctx.restore()
}

export interface Star {
  x: number
  y: number
  z: number
}

export function makeStars(count: number, height: number): Star[] {
  return Array.from({ length: count }, () => ({
    x: Math.random() * W,
    y: Math.random() * height,
    z: Math.random() * 2 + 0.5,
  }))
}

export function drawGlowText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'center',
) {
  ctx.save()
  ctx.font = `bold ${size}px 'Courier New', monospace`
  ctx.textAlign = align
  ctx.fillStyle = color
  ctx.shadowColor = color
  ctx.shadowBlur = 10
  ctx.fillText(text, x, y)
  ctx.restore()
}
