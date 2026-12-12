import { audio } from './core/audio.ts'
import { loadSave, resetSave, writeSave, type SaveData } from './core/save.ts'
import { Stage } from './core/stage.ts'
import { MathEngine } from './math/engine.ts'
import type { PackId, Problem } from './math/types.ts'
import { Hud } from './ui/hud.ts'
import { MathPrompt, type AskResult } from './ui/mathPrompt.ts'
import { Screens, type ShopItem } from './ui/screens.ts'

export interface LevelApi {
  stage: Stage
  ctx: CanvasRenderingContext2D
  engine: MathEngine
  speed(): number
  hasPerk(id: string): boolean
  ask(problem: Problem, title: string): Promise<AskResult>
  recordAim(problem: Problem, firstTry: boolean): void
  addScore(n: number): void
  addCoins(n: number): void
  damage(amount: number): void
  heal(amount: number): void
  health(): number
  streak(): number
  toast(msg: string, ms?: number): void
  banner(msg: string, ms?: number): void
  setProgress(label: string): void
  complete(): void
  crosshairStyle(): string
}

export interface Level {
  name: string
  bias: PackId[]
  fire(): void
  aim: boolean // crosshair cursor?
  intro: string
  init(api: LevelApi): void
  update(dt: number): void
  draw(): void
  dispose?(): void
}

type LevelFactory = () => Level

interface RunState {
  score: number
  hearts: number
  health: number
  streak: number
  levelIndex: number
  perks: Set<string>
  progressLabel: string
}

type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'over' | 'won' | 'settings'

export class Game {
  private stage: Stage
  private hud: Hud
  private prompt: MathPrompt
  private screens: Screens
  private save: SaveData
  private engine: MathEngine
  private levelFactories: LevelFactory[]
  private level: Level | null = null
  private run: RunState = this.freshRun()
  private phase: GamePhase = 'title'
  private lastTime = 0
  private cooldown = 0
  private completing = false
  private single = false

  constructor(app: HTMLElement, levelFactories: LevelFactory[]) {
    this.levelFactories = levelFactories
    this.stage = new Stage(app)
    this.hud = new Hud(this.stage.root)
    this.prompt = new MathPrompt(this.stage.root)
    this.screens = new Screens(this.stage.root)
    this.save = loadSave()
    audio.enabled = this.save.sound
    this.engine = new MathEngine(this.save.packs)

    this.screens.onStart = () => this.startRun()
    this.screens.onRound = index => this.startRun(index)
    this.screens.onResume = () => {
      this.phase = 'playing'
    }
    this.screens.onBackToTitle = () => this.toTitle()
    this.screens.onShopClose = () => {
      if (this.phase === 'shop') {
        this.advanceLevel()
      } else {
        this.screens.showTitle(this.save)
      }
    }
    this.screens.onSettingsClose = () => {
      this.engine.updateSettings(this.save.packs)
      writeSave(this.save)
      this.screens.showTitle(this.save)
    }
    this.screens.onBuy = (item) => this.buy(item)
    this.screens.onPackSettingsChange = (packs) => {
      this.save.packs = packs
      this.engine.updateSettings(packs)
      writeSave(this.save)
    }
    this.screens.onToggleSound = (on) => {
      this.save.sound = on
      audio.enabled = on
      writeSave(this.save)
    }
    this.screens.onSpeedChange = (speed) => {
      this.save.gameSpeed = speed
      writeSave(this.save)
    }
    this.screens.onResetSave = () => {
      this.save = resetSave()
      audio.enabled = this.save.sound
      this.engine = new MathEngine(this.save.packs)
      this.screens.showTitle(this.save)
    }

    const devMode = new URLSearchParams(location.search).has('dev')
    this.stage.onKeyDown = (key) => {
      if (key === ' ' && this.phase === 'playing' && !this.prompt.isOpen && !this.completing && this.level) {
        this.level.fire()
        this.cooldown = .24
      }
      if (key === 'p' || key === 'escape') {
        if (this.phase === 'playing' && !this.completing && !this.prompt.isOpen) {
          this.stage.keys.clear()
          this.phase = 'paused'
          this.screens.showPause()
        } else if (this.phase === 'paused') {
          this.screens.hidePause()
          this.phase = 'playing'
        }
      }
      if (devMode && key === ']' && this.phase === 'playing' && !this.prompt.isOpen) {
        this.levelComplete()
      }
    }

    if (devMode) {
      // test harness: advance the simulation without relying on rAF
      ; (window as unknown as Record<string, unknown>).__game = {
        tick: (seconds: number) => {
          const steps = Math.ceil(seconds / 0.016)
          for (let i = 0; i < steps; i++) {
            if (this.phase === 'playing' && !this.completing && !this.prompt.isOpen) this.level?.update(0.016)
          }
          this.level?.draw()
        },
        skip: () => this.levelComplete(),
        state: () => ({
          phase: this.phase,
          level: this.run.levelIndex,
          hearts: this.run.hearts,
          health: this.run.health,
          score: this.run.score,
          coins: this.save.coins,
          progress: this.run.progressLabel,
        }),
      }
    }

    this.screens.showTitle(this.save)
    requestAnimationFrame((t) => this.loop(t))
  }

  private freshRun(): RunState {
    return {
      score: 0,
      hearts: 3,
      health: 100,
      streak: 0,
      levelIndex: 0,
      perks: new Set(),
      progressLabel: '',
    }
  }

  private baseSpeed(): number {
    const bySetting = { chill: 0.8, normal: 1, fast: 1.25 }[this.save.gameSpeed]
    return bySetting * (this.run.perks.has('slowmo') ? 0.85 : 1)
  }

  private api(): LevelApi {
    const owner = this.level
    return {
      stage: this.stage,
      ctx: this.stage.ctx,
      engine: this.engine,
      speed: () => this.baseSpeed(),
      hasPerk: (id) => this.run.perks.has(id),
      ask: (problem, title) => this.ask(problem, title),
      recordAim: (problem, firstTry) => {
        this.engine.recordResult(problem, firstTry)
        this.bumpStreak(firstTry)
      },
      addScore: (n) => {
        this.run.score += n
        this.refreshHud()
      },
      addCoins: (n) => {
        this.save.coins += n
        audio.play('coin')
        this.refreshHud()
      },
      damage: (amount) => this.damage(amount),
      heal: (amount) => {
        this.run.health = Math.min(100, this.run.health + amount)
        audio.play('heart')
        this.refreshHud()
      },
      health: () => this.run.health,
      streak: () => this.run.streak,
      toast: (msg, ms) => this.hud.toast(msg, ms),
      banner: (msg, ms) => this.hud.showBanner(msg, ms),
      setProgress: (label) => {
        this.run.progressLabel = label
        this.refreshHud()
      },
      complete: () => { if (this.level === owner) this.levelComplete() },
      crosshairStyle: () => this.save.crosshairStyle,
    }
  }

  private async ask(problem: Problem, title: string): Promise<AskResult> {
    this.stage.keys.clear()
    const result = await this.prompt.ask(problem, title)
    this.stage.keys.clear()
    this.engine.recordResult(problem, result.correct && result.firstTry)
    if (result.correct) {
      this.run.score += result.firstTry ? 25 : 10
      this.bumpStreak(result.firstTry)
    } else {
      this.engine.requeue(problem)
      this.run.streak = 0
    }
    this.refreshHud()
    return result
  }

  private bumpStreak(firstTry: boolean) {
    if (firstTry) {
      this.run.streak++
      if (this.run.streak > 0 && this.run.streak % 5 === 0) {
        this.run.score += 50
        this.hud.toast(`Streak bonus! +50`)
      }
    } else {
      this.run.streak = 0
    }
    this.refreshHud()
  }

  private damage(amount: number) {
    if (this.phase !== 'playing') return
    this.run.health -= amount
    audio.play('hurt')
    if (this.run.health <= 0) {
      this.run.hearts--
      if (this.run.hearts > 0) {
        this.run.health = 100
        this.hud.showBanner('💔 Heart lost!', 1200)
      } else {
        this.run.health = 0
        this.refreshHud()
        this.gameOver()
        return
      }
    }
    this.refreshHud()
  }

  private buy(item: ShopItem): boolean {
    if (item.kind === 'cosmetic' && this.save.ownedCosmetics.includes(item.id)) {
      this.save.crosshairStyle = item.id
      writeSave(this.save)
      return true
    }
    if (this.save.coins < item.cost) return false
    if (item.id === 'heart') {
      if (this.run.hearts >= 5 || this.phase !== 'shop') return false
      this.run.hearts++
    }
    this.save.coins -= item.cost
    if (item.kind === 'cosmetic') {
      this.save.ownedCosmetics.push(item.id)
      this.save.crosshairStyle = item.id
    } else if (item.id !== 'heart') {
      this.run.perks.add(item.id)
    }
    writeSave(this.save)
    this.refreshHud()
    return true
  }

  private startRun(index?: number) {
    this.single = index !== undefined
    this.screens.hideAll()
    audio.unlock()
    this.engine = new MathEngine(this.save.packs)
    this.run = this.freshRun()
    this.loadLevel(index ?? 0)
  }

  private loadLevel(index: number) {
    this.level?.dispose?.()
    this.run.levelIndex = index
    this.completing = false
    const factory = this.levelFactories[index]
    this.level = factory()
    this.stage.root.classList.toggle('aim', this.level.aim)
    this.stage.root.classList.toggle('hidecursor', !this.level.aim)
    this.stage.keys.clear()
    this.hud.clearMessages()
    this.stage.root.dataset.round = String(index + 1)
    this.level.init(this.api())
    this.phase = 'playing'
    audio.play('levelup')
    this.hud.showBanner(`LEVEL ${index + 1}: ${this.level.name}\n${this.level.intro}`, 3000)
    this.refreshHud()
    writeSave(this.save)
  }

  private levelComplete() {
    if (this.completing || !this.level) return
    this.completing = true
    audio.play('win')
    if (this.single) { this.finishRun(true); return }
    this.save.bestLevel = Math.max(this.save.bestLevel, this.run.levelIndex + 2)
    const isLast = this.run.levelIndex >= this.levelFactories.length - 1
    if (isLast) {
      this.finishRun(true)
      return
    }
    this.run.score += 200
    this.hud.showBanner(`LEVEL ${this.run.levelIndex + 1} CLEARED! +200`, 1800)
    const cleared = this.level
    setTimeout(() => {
      if (this.level !== cleared) return
      this.phase = 'shop'
      this.screens.showShop(this.save, 'run', () => this.save.coins)
    }, 1400)
  }

  private advanceLevel() {
    this.loadLevel(this.run.levelIndex + 1)
  }

  private mergeStatsIntoSave() {
    for (const [pack, s] of Object.entries(this.engine.stats)) {
      const t = (this.save.totalsByPack[pack as PackId] ??= { asked: 0, firstTry: 0 })
      t.asked += s.asked
      t.firstTry += s.firstTry
    }
  }

  private finishRun(won: boolean) {
    this.level?.dispose?.()
    this.level = null
    this.mergeStatsIntoSave()
    this.save.highScore = Math.max(this.save.highScore, this.run.score)
    writeSave(this.save)
    if (won) {
      this.phase = 'won'
      audio.play('win')
      this.screens.showWin(this.run.score, this.engine.stats, this.single ? this.run.levelIndex : undefined)
    } else {
      this.phase = 'over'
      audio.play('lose')
      this.screens.showGameOver(this.run.score, this.engine.stats, this.single ? this.run.levelIndex : undefined)
    }
  }

  private gameOver() {
    this.finishRun(false)
  }

  private toTitle() {
    this.level?.dispose?.()
    this.level = null
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.mergeStatsIntoSave()
      this.save.highScore = Math.max(this.save.highScore, this.run.score)
      writeSave(this.save)
    }
    this.phase = 'title'
    this.hud.clearMessages()
    this.screens.showTitle(this.save)
  }

  private refreshHud() {
    if (!this.level) return
    this.hud.update({
      score: this.run.score,
      coins: this.save.coins,
      hearts: this.run.hearts,
      health: this.run.health,
      levelNum: this.run.levelIndex + 1,
      levelName: this.level.name,
      progressLabel: this.run.progressLabel,
      streak: this.run.streak,
    })
  }

  private loop(timestamp: number) {
    const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000 || 0.016)
    this.lastTime = timestamp
    if (this.level) {
      if (this.phase === 'playing' && !this.completing && !this.prompt.isOpen) {
        this.cooldown -= dt
        if (this.stage.keys.has(' ') && this.cooldown <= 0) {
          this.level.fire()
          this.cooldown = .24
        }
        if (!this.prompt.isOpen) this.level.update(dt)
      }
      this.level?.draw()
    } else {
      // idle backdrop behind title/menus
      const c = this.stage.ctx
      c.fillStyle = '#000'
      c.fillRect(0, 0, 960, 600)
    }
    requestAnimationFrame((t) => this.loop(t))
  }
}
