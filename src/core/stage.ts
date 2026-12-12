// Fixed 960x600 logical stage scaled to fit the window. All gameplay code
// works in logical coordinates; mouse events are mapped through the scale.

export const W = 960
export const H = 600

export interface Pointer {
  x: number
  y: number
  down: boolean
}

export class Stage {
  readonly root: HTMLDivElement
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly pointer: Pointer = { x: W / 2, y: H / 2, down: false }
  readonly keys = new Set<string>()
  onShoot: ((x: number, y: number) => void) | null = null
  onKeyDown: ((key: string) => void) | null = null

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div')
    this.root.id = 'stage'
    this.canvas = document.createElement('canvas')
    this.canvas.id = 'gameCanvas'
    this.canvas.width = W
    this.canvas.height = H
    this.root.appendChild(this.canvas)
    parent.appendChild(this.root)
    this.ctx = this.canvas.getContext('2d', { alpha: false })!

    window.addEventListener('resize', () => this.fit())
    this.fit()

    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect()
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * W
      this.pointer.y = ((e.clientY - rect.top) / rect.height) * H
    })
    this.canvas.addEventListener('mousedown', (e) => {
      this.pointer.down = true
      const rect = this.canvas.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * W
      const y = ((e.clientY - rect.top) / rect.height) * H
      this.onShoot?.(x, y)
    })
    window.addEventListener('mouseup', () => (this.pointer.down = false))

    window.addEventListener('keydown', (e) => {
      // don't steal keys while the player types an answer
      const target = e.target as HTMLElement
      if (target.closest('input, button, select, textarea')) return
      if (e.repeat) { if (e.key === ' ') e.preventDefault(); return }
      this.keys.add(e.key.toLowerCase())
      if (e.key === ' ') e.preventDefault()
      this.onKeyDown?.(e.key.toLowerCase())
    })
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase())
    })
    window.addEventListener('blur', () => this.keys.clear())
  }

  private fit() {
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H)
    this.root.style.transform = `scale(${scale})`
  }

  left(): boolean {
    return this.keys.has('arrowleft') || this.keys.has('a')
  }
  right(): boolean {
    return this.keys.has('arrowright') || this.keys.has('d')
  }
  up(): boolean {
    return this.keys.has('arrowup') || this.keys.has('w')
  }
  down(): boolean {
    return this.keys.has('arrowdown') || this.keys.has('s')
  }
}
