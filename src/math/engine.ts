import { pick, shuffle } from '../core/rng.ts'
import { generate, genNumberLine, genRecallFact, asChoice, reduce } from './generators.ts'
import type { PackId, Problem, Tier } from './types.ts'

export interface PackSettings {
  enabled: Record<PackId, boolean>
  maxTier: Tier // parent-set ceiling; the ramp never exceeds it
}

export const DEFAULT_PACK_SETTINGS: PackSettings = {
  enabled: {
    mult: true,
    div: true,
    frac: true,
    dec: true,
    placevalue: true,
    orderops: true,
    word: true,
  },
  maxTier: 3,
}

export interface TopicStats {
  asked: number
  firstTry: number
}

export type StatsByPack = Partial<Record<PackId, TopicStats>>

// Mixed review with a ramp: level 1 leans tier 1, level 6 leans maxTier.
// Levels can pass a bias list; biased packs are drawn twice as often.
export class MathEngine {
  private settings: PackSettings
  private missed: Problem[] = []
  stats: StatsByPack = {}

  constructor(settings: PackSettings) {
    this.settings = settings
  }

  updateSettings(settings: PackSettings) {
    this.settings = settings
  }

  enabledPacks(): PackId[] {
    const ids = (Object.keys(this.settings.enabled) as PackId[]).filter(
      (id) => this.settings.enabled[id],
    )
    return ids.length ? ids : ['mult']
  }

  private tierFor(levelIndex: number): Tier {
    // levelIndex 0..4 → ramp across tiers, capped by parent setting
    const roll = Math.random()
    let tier: Tier
    if (levelIndex <= 0) tier = roll < 0.75 ? 1 : 2
    else if (levelIndex === 1) tier = roll < 0.45 ? 1 : roll < 0.9 ? 2 : 3
    else if (levelIndex === 2) tier = roll < 0.25 ? 1 : roll < 0.75 ? 2 : 3
    else if (levelIndex === 3) tier = roll < 0.15 ? 1 : roll < 0.55 ? 2 : 3
    else tier = roll < 0.3 ? 2 : 3
    return Math.min(tier, this.settings.maxTier) as Tier
  }

  // A problem the player missed twice comes back later in the run.
  requeue(problem: Problem) {
    if (this.missed.length < 8) this.missed.push({ ...problem })
  }

  next(levelIndex: number, bias: PackId[] = [], opts?: { choiceOnly?: boolean }): Problem {
    // ~30% of the time, serve a previously-missed problem back
    if (this.missed.length > 0 && Math.random() < 0.3) {
      const p = this.missed.shift()!
      return opts?.choiceOnly ? asChoice(p) : p
    }
    const enabled = this.enabledPacks()
    const pool: PackId[] = []
    for (const id of enabled) {
      pool.push(id)
      if (bias.includes(id)) pool.push(id)
    }
    let packId = pick(pool)
    let problem = generate(packId, this.tierFor(levelIndex))
    if (opts?.choiceOnly) {
      // choose packs whose problems convert cleanly to multiple choice
      let guard = 0
      while (problem.kind !== 'numeric' && problem.kind !== 'choice' && guard++ < 12) {
        packId = pick(pool)
        problem = generate(packId, this.tierFor(levelIndex))
      }
      problem = asChoice(problem)
      if (problem.kind !== 'choice') problem = asChoice(generate('mult', this.tierFor(levelIndex)))
    }
    return problem
  }

  nextNumberLine(levelIndex: number): Problem {
    return genNumberLine(this.tierFor(levelIndex), this.enabledPacks())
  }

  // Fast-recall facts for levels where the action never pauses (Ghost Maze):
  // times tables only — no word problems or multi-step reasoning mid-chase.
  // Never draws from the missed queue; missed facts respawn in paused levels.
  nextRecall(levelIndex: number): Problem {
    const enabled = this.enabledPacks()
    if (!enabled.includes('mult') && !enabled.includes('div')) return this.next(levelIndex, [], { choiceOnly: true })
    return genRecallFact(this.tierFor(levelIndex), enabled.includes('div'), !enabled.includes('mult'))
  }

  nextGate(): Problem {
    const enabled = this.enabledPacks()
    const tier = this.tierFor(2)
    const pack = pick(enabled)
    if (pack === 'dec' || pack === 'frac' || pack === 'placevalue') {
      const sets = pack === 'frac' ? [['1/4', '1/2', '3/4'], ['1/5', '1/3', '1/2'], ['3/8', '1/2', '5/8'], ['1/4', '2/5', '3/5']] :
        [['0.08', '0.7', '0.17'], ['0.04', '0.4', '0.44'], ['0.6', '0.06', '0.16'], ['0.31', '0.3', '0.13'], ['0.09', '0.19', '0.9']]
      const choices = shuffle([...pick(sets)])
      const value = (x: string) => { const [n, d = 1] = x.split('/').map(Number); return n / d }
      const largest = Math.random() < .5
      const sorted = [...choices].sort((a, b) => value(a) - value(b))
      return {
        pack, tier, kind: 'choice', prompt: largest ? 'Choose the largest' : 'Choose the smallest', choices,
        answer: choices.indexOf(sorted[largest ? 2 : 0]), hint: pack === 'frac' ? 'Compare each to one half.' : 'Start with the tenths.', explain: sorted.join(' < ')
      }
    }
    const p = generate(pack, tier)
    const n = Number(p.answer)
    const choices = shuffle([String(n), String(n - 1), String(n + 1)])
    return { ...p, kind: 'choice', choices, answer: choices.indexOf(String(n)) }
  }

  recordResult(problem: Problem, firstTry: boolean) {
    const s = (this.stats[problem.pack] ??= { asked: 0, firstTry: 0 })
    s.asked++
    if (firstTry) s.firstTry++
  }
}

// ---------- answer checking ----------

function parseFractionText(text: string): [number, number] | null {
  const t = text.trim()
  // "1 1/2" mixed
  let m = t.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/)
  if (m) {
    const whole = Number(m[1])
    const n = Number(m[2])
    const d = Number(m[3])
    if (d === 0) return null
    return [whole * d + n, d]
  }
  // "3/4"
  m = t.match(/^(\d+)\s*\/\s*(\d+)$/)
  if (m) {
    const d = Number(m[2])
    if (d === 0) return null
    return [Number(m[1]), d]
  }
  // plain integer counts as n/1
  m = t.match(/^(\d+)$/)
  if (m) return [Number(m[1]), 1]
  return null
}

export function checkNumeric(problem: Problem, text: string): boolean {
  const cleaned = text.trim().replace(/,/g, '')
  if (cleaned === '') return false
  const value = Number(cleaned)
  if (Number.isNaN(value)) return false
  return Math.abs(value - (problem.answer as number)) < 0.0001
}

export function checkFraction(problem: Problem, text: string): boolean {
  const parsed = parseFractionText(text)
  if (!parsed) return false
  const [n, d] = parsed
  const [an, ad] = problem.answer as [number, number]
  const [rn, rd] = reduce(n, d)
  const [ran, rad] = reduce(an, ad)
  return rn === ran && rd === rad
}

export function checkDivRem(problem: Problem, qText: string, rText: string): boolean {
  const q = Number(qText.trim())
  const r = Number(rText.trim() === '' ? '0' : rText.trim())
  if (Number.isNaN(q) || Number.isNaN(r)) return false
  const [aq, ar] = problem.answer as [number, number]
  return q === aq && r === ar
}
