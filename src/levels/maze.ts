// LEVEL 4 — GHOST MAZE MUNCHER (choose the right answer under pressure)
// A problem floats above the maze. Four pellets hold possible answers —
// eat the right one while the ghosts patrol. Wrong pellets rile them up.

import { audio } from '../core/audio.ts'
import { pick, shuffle } from '../core/rng.ts'
import { H, W } from '../core/stage.ts'
import type { Level, LevelApi } from '../game.ts'
import type { Problem } from '../math/types.ts'
import { burst, drawGlowText, drawParticles, stepParticles, type Particle } from './common.ts'

const MAZE = [
  '###############',
  '#......#......#',
  '#.###..#..###.#',
  '#.#.........#.#',
  '#...##.#.##...#',
  '#.#.#..#..#.#.#',
  '#.#....#....#.#',
  '#......#......#',
  '###############',
]
const COLS = MAZE[0].length
const ROWS = MAZE.length
const CELL = 56
const OX = (W - COLS * CELL) / 2
const OY = 78
// all cells verified open in MAZE; [1,1] avoided so the HUD never hides a pellet label
const PELLET_CELLS: Array<[number, number]> = [
  [4, 3],
  [13, 1],
  [1, 7],
  [13, 7],
  [10, 3],
]
const PLAYER_START: [number, number] = [6, 7]
const GHOST_STARTS: Array<[number, number]> = [[1, 3], [13, 5]]
const CORRECT_TO_BOSS = 7
const BOSS_CHAIN = 3

interface Walker {
  cx: number
  cy: number
  tx: number
  ty: number
  t: number // 0..1 lerp between (cx,cy) and (tx,ty)
  dir: [number, number]
}

interface Pellet {
  cx: number
  cy: number
  text: string
  correct: boolean
}

function isWall(cx: number, cy: number): boolean {
  return cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS || MAZE[cy][cx] === '#'
}

function px(walker: Walker): { x: number; y: number } {
  const x = OX + ((walker.cx + (walker.tx - walker.cx) * walker.t) + 0.5) * CELL
  const y = OY + ((walker.cy + (walker.ty - walker.cy) * walker.t) + 0.5) * CELL
  return { x, y }
}

// one BFS step direction from (from) toward (to)
function chaseDir(fromX: number, fromY: number, toX: number, toY: number): [number, number] {
  const queue: Array<[number, number]> = [[toX, toY]]
  const dist = new Map<string, number>([[`${toX},${toY}`, 0]])
  while (queue.length) {
    const [x, y] = queue.shift()!
    const d = dist.get(`${x},${y}`)!
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx
      const ny = y + dy
      if (isWall(nx, ny) || dist.has(`${nx},${ny}`)) continue
      dist.set(`${nx},${ny}`, d + 1)
      queue.push([nx, ny])
    }
  }
  let best: [number, number] = [0, 0]
  let bestDist = Infinity
  for (const [dx, dy] of shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>)) {
    const key = `${fromX + dx},${fromY + dy}`
    if (isWall(fromX + dx, fromY + dy)) continue
    const d = dist.get(key)
    if (d !== undefined && d < bestDist) {
      bestDist = d
      best = [dx, dy]
    }
  }
  return best
}

export class MazeLevel implements Level {
  name = 'Ghost Maze'
  bias: Level['bias'] = ['mult', 'div']
  aim = false
  intro = 'WASD to run. Space pulses stun nearby ghosts.\nEat the pellet with the RIGHT answer!'

  private api!: LevelApi
  private player: Walker = { cx: 7, cy: 7, tx: 7, ty: 7, t: 0, dir: [0, 0] }
  private ghosts: Walker[] = []
  private pulse: { x: number, y: number, age: number } | null = null
  private frozen = new Map<Walker, number>()
  fire() {
    if (this.done) return
    const p = px(this.player)
    this.pulse = { ...p, age: 0 }
    audio.play('shoot')
    for (const g of this.ghosts) {
      const q = px(g)
      if (Math.hypot(q.x - p.x, q.y - p.y) < 115 && !this.frozen.has(g)) {
        this.frozen.set(g, this.time)
        burst(this.particles, q.x, q.y, '#55eaff', 8, 60)
      }
    }
  }
  private wanted: [number, number] = [0, 0]
  private pellets: Pellet[] = []
  private problem: Problem | null = null
  private wrongThisProblem = 0
  private correct = 0
  private frenzy = 0
  private bossMode = false
  private bossChain = 0
  private particles: Particle[] = []
  private time = 0
  private done = false

  init(api: LevelApi) {
    this.api = api
    this.resetWalkers()
    this.newProblem()
    this.updateProgress()
  }

  private resetWalkers() {
    this.player = {
      cx: PLAYER_START[0], cy: PLAYER_START[1], tx: PLAYER_START[0], ty: PLAYER_START[1], t: 0, dir: [0, 0],
    }
    this.frozen.clear()
    this.wanted = [0, 0]
    this.ghosts = GHOST_STARTS.slice(0, this.bossMode ? 1 : 2).map(([cx, cy]) => ({
      cx, cy, tx: cx, ty: cy, t: 0, dir: [0, 0],
    }))
    if (this.bossMode) {
      const king: Walker & { king?: boolean } = { cx: 7, cy: 3, tx: 7, ty: 3, t: 0, dir: [0, 0] }
        ; (king as { king?: boolean }).king = true
      this.ghosts.push(king)
    }
  }

  private updateProgress() {
    this.api.setProgress(
      this.bossMode
        ? `GHOST KING: ${this.bossChain}/${BOSS_CHAIN} in a row`
        : `${this.correct}/${CORRECT_TO_BOSS} pellets`,
    )
  }

  private newProblem() {
    // recall-only: the ghosts never pause, so no reasoning problems here
    this.problem = this.api.engine.nextRecall(3)
    this.wrongThisProblem = 0
    const spots = shuffle([...PELLET_CELLS]).slice(0, this.problem.choices!.length)
    this.pellets = this.problem.choices!.map((text, i) => ({
      cx: spots[i][0],
      cy: spots[i][1],
      text,
      correct: i === (this.problem!.answer as number),
    }))
  }

  private eat(pellet: Pellet) {
    const { x, y } = { x: OX + (pellet.cx + 0.5) * CELL, y: OY + (pellet.cy + 0.5) * CELL }
    this.pellets = this.pellets.filter((p) => p !== pellet)
    if (pellet.correct) {
      audio.play('correct')
      burst(this.particles, x, y, '#00ff66', 20, 200)
      this.api.recordAim(this.problem!, this.wrongThisProblem === 0)
      this.api.addScore(this.wrongThisProblem === 0 ? 60 : 25)
      this.api.addCoins(2)
      if (this.bossMode) {
        this.bossChain++
        if (this.bossChain >= BOSS_CHAIN) {
          this.done = true
          this.api.addScore(300)
          audio.play('win')
          this.api.banner('THE GHOST KING FLEES!', 1600)
          setTimeout(() => this.api.complete(), 1100)
          this.updateProgress()
          return
        }
        this.api.toast(`${this.bossChain} in a row!`)
      } else {
        this.correct++
        if (this.correct >= CORRECT_TO_BOSS) {
          this.bossMode = true
          this.bossChain = 0
          audio.play('boss')
          this.api.banner(`👑 THE GHOST KING ARRIVES!\nEat ${BOSS_CHAIN} right answers in a row!`, 2600)
          this.resetWalkers()
        }
      }
      this.updateProgress()
      this.newProblem()
    } else {
      audio.play('wrong')
      burst(this.particles, x, y, '#ff4455', 14, 160)
      this.wrongThisProblem++
      this.frenzy = 6
      if (this.bossMode && this.bossChain > 0) {
        this.bossChain = 0
        this.updateProgress()
        this.api.toast('Chain broken! The King cackles.')
      }
      if (this.wrongThisProblem >= 2) {
        const answer = this.problem!.choices![this.problem!.answer as number]
        this.api.toast(`It was ${answer} — ${this.problem!.explain}`, 3400)
        this.api.recordAim(this.problem!, false)
        this.api.engine.requeue(this.problem!)
        this.newProblem()
      } else {
        this.api.toast(`Nope! Hint: ${this.problem!.hint}`, 3000)
      }
    }
  }

  update(dt: number) {
    if (this.done) return
    this.time += dt
    if (this.pulse) this.pulse.age += dt
    this.frenzy = Math.max(0, this.frenzy - dt)
    const speed = this.api.speed()

    // queue wanted direction
    if (this.api.stage.left()) this.wanted = [-1, 0]
    else if (this.api.stage.right()) this.wanted = [1, 0]
    else if (this.api.stage.up()) this.wanted = [0, -1]
    else if (this.api.stage.down()) this.wanted = [0, 1]

    this.stepWalker(this.player, 4.6, dt, () => {
      // at cell center: take wanted turn if open, else continue, else stop
      const [wx, wy] = this.wanted
      if ((wx || wy) && !isWall(this.player.cx + wx, this.player.cy + wy)) return [wx, wy]
      const [dx, dy] = this.player.dir
      if ((dx || dy) && !isWall(this.player.cx + dx, this.player.cy + dy)) return [dx, dy]
      return [0, 0]
    })

    const ghostBase = (this.bossMode ? 3.1 : 2.55) * (this.frenzy > 0 ? 1.45 : 1)
    const repellent = this.api.hasPerk('repellent') ? 0.75 : 1
    for (const ghost of this.ghosts) {
      const king = (ghost as { king?: boolean }).king === true
      const age = this.time - (this.frozen.get(ghost) ?? -10)
      if (age < .85) continue
      if (age > 3) this.frozen.delete(ghost)
      const gspeed = ghostBase * repellent * speed * (king ? 1.12 : 1)
      this.stepWalker(ghost, gspeed, dt, () => {
        if (Math.random() < 0.22) {
          // wander a bit so it's escapable
          const open = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>).filter(
            ([dx, dy]) => !isWall(ghost.cx + dx, ghost.cy + dy),
          )
          return pick(open)
        }
        return chaseDir(ghost.cx, ghost.cy, this.player.cx, this.player.cy)
      })
      const gp = px(ghost)
      const pp = px(this.player)
      if (Math.hypot(gp.x - pp.x, gp.y - pp.y) < CELL * 0.55) {
        audio.play('hurt')
        burst(this.particles, pp.x, pp.y, '#ff4455', 22, 220)
        this.api.damage(34)
        this.frenzy = 0
        this.resetWalkers()
        this.api.toast('Caught! Back to the start...')
        return
      }
    }

    // pellet pickup
    for (const pellet of [...this.pellets]) {
      if (pellet.cx === this.player.cx && pellet.cy === this.player.cy && this.player.t < 0.35) {
        this.eat(pellet)
        break
      }
    }

    this.particles = stepParticles(this.particles, dt)
  }

  private stepWalker(
    walker: Walker,
    cellsPerSec: number,
    dt: number,
    chooseDir: () => [number, number],
  ) {
    let remaining = cellsPerSec * dt
    let guard = 0
    while (remaining > 0 && guard++ < 6) {
      if (walker.cx === walker.tx && walker.cy === walker.ty) {
        const [dx, dy] = chooseDir()
        walker.dir = [dx, dy]
        if (dx === 0 && dy === 0) return
        if (isWall(walker.cx + dx, walker.cy + dy)) return
        walker.tx = walker.cx + dx
        walker.ty = walker.cy + dy
        walker.t = 0
      }
      const step = Math.min(remaining, 1 - walker.t)
      walker.t += step
      remaining -= step
      if (walker.t >= 1 - 1e-9) {
        walker.cx = walker.tx
        walker.cy = walker.ty
        walker.t = 0
      }
    }
  }

  draw() {
    const ctx = this.api.ctx
    ctx.fillStyle = '#000010'
    ctx.fillRect(0, 0, W, H)

    // problem text
    if (this.problem) {
      drawGlowText(ctx, this.problem.prompt.replace(/\n/g, '  '), W / 2, 42, this.problem.prompt.length > 46 ? 18 : 26, this.bossMode ? '#ff9df5' : '#00ffcc')
    }
    if (this.frenzy > 0) {
      drawGlowText(ctx, 'GHOSTS ENRAGED!', W / 2, 66, 14, '#ff4455')
    }

    // maze walls
    ctx.save()
    ctx.strokeStyle = this.bossMode ? '#c22ba9' : '#2244ff'
    ctx.shadowColor = this.bossMode ? '#ff44dd' : '#4466ff'
    ctx.shadowBlur = 10
    ctx.lineWidth = 3
    for (let cy = 0; cy < ROWS; cy++) {
      for (let cx = 0; cx < COLS; cx++) {
        if (MAZE[cy][cx] !== '#') continue
        const x = OX + cx * CELL
        const y = OY + cy * CELL
        ctx.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8)
      }
    }
    ctx.restore()

    // pellets
    for (const pellet of this.pellets) {
      const x = OX + (pellet.cx + 0.5) * CELL
      const y = OY + (pellet.cy + 0.5) * CELL
      const pulse = 1 + Math.sin(this.time * 4 + pellet.cx) * 0.12
      ctx.save()
      ctx.fillStyle = '#ffd966'
      ctx.shadowColor = '#ffd966'
      ctx.shadowBlur = 14
      ctx.beginPath()
      ctx.arc(x, y + 6, 9 * pulse, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
      drawGlowText(ctx, pellet.text, x, y - 12, 16, '#ffffff')
    }

    // player
    const pp = px(this.player)
    ctx.save()
    ctx.fillStyle = '#00ff66'
    ctx.shadowColor = '#00ff66'
    ctx.shadowBlur = 14
    const mouth = Math.abs(Math.sin(this.time * 9)) * 0.55
    const angle = Math.atan2(this.player.ty - this.player.cy, this.player.tx - this.player.cx)
    ctx.translate(pp.x, pp.y)
    ctx.rotate(this.player.dir[0] || this.player.dir[1] ? angle : 0)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, CELL * 0.34, mouth * 0.7, Math.PI * 2 - mouth * 0.7)
    ctx.closePath()
    ctx.fill()
    ctx.restore()

    // ghosts
    for (const ghost of this.ghosts) {
      const king = (ghost as { king?: boolean }).king === true
      const gp = px(ghost)
      ctx.save()
      if (this.time - (this.frozen.get(ghost) ?? -10) < .85) ctx.globalAlpha = .32
      this.drawGhost(ctx, gp.x, gp.y, king)
      ctx.restore()
    }

    if (this.pulse && this.pulse.age < .24) {
      const { x, y, age } = this.pulse
      ctx.save(); ctx.strokeStyle = '#78fbff'; ctx.globalAlpha = 1 - age / .24; ctx.lineWidth = 4
      ctx.beginPath(); ctx.arc(x, y, 115 * age / .24, 0, Math.PI * 2); ctx.stroke(); ctx.restore()
    }
    drawParticles(ctx, this.particles)
  }

  private drawGhost(ctx: CanvasRenderingContext2D, x: number, y: number, king: boolean) {
    const r = king ? CELL * 0.46 : CELL * 0.34
    const body = this.frenzy > 0 ? '#ff4455' : king ? '#ff9df5' : '#ff8844'
    ctx.save()
    ctx.fillStyle = body
    ctx.shadowColor = body
    ctx.shadowBlur = 16
    ctx.beginPath()
    ctx.arc(x, y - r * 0.15, r, Math.PI, 0)
    ctx.lineTo(x + r, y + r * 0.8)
    for (let i = 2; i >= -2; i--) {
      ctx.lineTo(x + (i * r) / 2.5, y + (Math.abs(i) % 2 === 0 ? r : r * 0.72))
    }
    ctx.closePath()
    ctx.fill()
    ctx.shadowBlur = 0
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.2, r * 0.2, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.2, r * 0.2, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#222'
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.2, r * 0.1, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(x + r * 0.4, y - r * 0.2, r * 0.1, 0, Math.PI * 2); ctx.fill()
    if (king) {
      ctx.fillStyle = '#ffd700'
      ctx.shadowColor = '#ffd700'
      ctx.shadowBlur = 10
      ctx.beginPath()
      ctx.moveTo(x - r * 0.6, y - r * 0.85)
      ctx.lineTo(x - r * 0.6, y - r * 1.25)
      ctx.lineTo(x - r * 0.2, y - r * 0.95)
      ctx.lineTo(x, y - r * 1.35)
      ctx.lineTo(x + r * 0.2, y - r * 0.95)
      ctx.lineTo(x + r * 0.6, y - r * 1.25)
      ctx.lineTo(x + r * 0.6, y - r * 0.85)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
  }
}
