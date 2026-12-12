import { describe, expect, it } from 'vitest'
import { checkDivRem, checkFraction, checkNumeric, DEFAULT_PACK_SETTINGS, MathEngine } from './engine.ts'
import { asChoice, generate, genNumberLine, reduce } from './generators.ts'
import type { PackId, Problem, Tier } from './types.ts'
import { PACKS } from './types.ts'

const ALL_TIERS: Tier[] = [1, 2, 3]

function evalNumericPrompt(p: Problem): number | null {
  // "A × B = ?" style prompts can be re-evaluated to validate stored answers
  const m = p.prompt.match(/^([\d,]+)\s*([×÷+−])\s*([\d,]+)\s*=\s*\?$/)
  if (!m) return null
  const a = Number(m[1].replace(/,/g, ''))
  const b = Number(m[3].replace(/,/g, ''))
  switch (m[2]) {
    case '×': return a * b
    case '+': return a + b
    case '−': return a - b
    case '÷': return a / b
  }
  return null
}

describe('generators', () => {
  it('every pack/tier generates valid problems with hints and explanations', () => {
    for (const pack of PACKS.map((p) => p.id)) {
      for (const tier of ALL_TIERS) {
        for (let i = 0; i < 50; i++) {
          const p = generate(pack, tier)
          expect(p.prompt.length, `${pack} t${tier} prompt`).toBeGreaterThan(3)
          expect(p.hint.length, `${pack} t${tier} hint`).toBeGreaterThan(3)
          expect(p.explain.length, `${pack} t${tier} explain`).toBeGreaterThan(1)
          if (p.kind === 'numeric') {
            expect(Number.isFinite(p.answer as number), `${pack} t${tier} numeric`).toBe(true)
            const evaluated = evalNumericPrompt(p)
            if (evaluated !== null) {
              expect(Math.abs(evaluated - (p.answer as number))).toBeLessThan(0.0001)
            }
          }
          if (p.kind === 'choice') {
            expect(p.choices!.length).toBeGreaterThanOrEqual(2)
            expect(p.answer as number).toBeGreaterThanOrEqual(0)
            expect(p.answer as number).toBeLessThan(p.choices!.length)
            expect(new Set(p.choices!).size).toBe(p.choices!.length)
          }
          if (p.kind === 'divrem') {
            const [q, r] = p.answer as [number, number]
            const m = p.prompt.match(/^([\d,]+)\s*÷\s*(\d+)/)
            expect(m).toBeTruthy()
            const dividend = Number(m![1].replace(/,/g, ''))
            const divisor = Number(m![2])
            expect(q * divisor + r).toBe(dividend)
            expect(r).toBeLessThan(divisor)
          }
          if (p.kind === 'fraction') {
            const [n, d] = p.answer as [number, number]
            expect(d).toBeGreaterThan(0)
            expect(n).toBeGreaterThan(0)
          }
        }
      }
    }
  })

  it('uses table facts and exact inverses at all tiers', () => {
    for (const tier of ALL_TIERS) for (let i = 0; i < 100; i++) {
      const m = generate('mult', tier), d = generate('div', tier)
      const [, a, b] = m.prompt.match(/^(\d+) × (\d+)/)!
      expect(Math.max(+a, +b)).toBeLessThanOrEqual(12)
      expect(d.kind).toBe('numeric')
      expect(Number.isInteger(d.answer)).toBe(true)
      expect(Number(d.answer)).toBeLessThanOrEqual(12)
    }
  })
  it('compares fractions and decimal place values correctly', () => {
    const value = (s: string) => { const [n, d = 1] = s.split('/').map(Number); return n / d }
    for (let i = 0; i < 400; i++) {
      const p = generate(i % 2 ? 'dec' : 'frac', 3)
      if (!p.choices) continue
      const vals = p.choices.map(value)
      expect(vals[p.answer as number]).toBe((p.prompt.includes('larger') ? Math.max : Math.min)(...vals))
    }
  })
  it('gives three distinct highway lanes and aligned moon landings', () => {
    const e = new MathEngine(DEFAULT_PACK_SETTINGS)
    for (let i = 0; i < 400; i++) {
      const p = e.nextGate()
      expect(new Set(p.choices).size).toBe(3)
      expect(p.choices![Number(p.answer)]).toBeTruthy()
      const l = e.nextNumberLine(4).line!
      expect(l.target / l.tickStep).toBeCloseTo(Math.round(l.target / l.tickStep))
    }
  })

  it('number line problems keep the target inside the line', () => {
    for (let i = 0; i < 60; i++) {
      const p = genNumberLine((1 + (i % 3)) as Tier, ['frac', 'dec', 'placevalue'])
      expect(p.kind).toBe('numberline')
      expect(p.line!.target).toBeGreaterThanOrEqual(p.line!.min)
      expect(p.line!.target).toBeLessThanOrEqual(p.line!.max)
      expect(p.line!.tolerance).toBeGreaterThan(0)
    }
  })

  it('asChoice converts numeric problems with the right answer present exactly once', () => {
    for (let i = 0; i < 40; i++) {
      const p = asChoice(generate('mult', 2))
      expect(p.kind).toBe('choice')
      const correct = p.choices![p.answer as number]
      expect(p.choices!.filter((c) => c === correct)).toHaveLength(1)
    }
  })
})

describe('answer checking', () => {
  const numeric: Problem = {
    pack: 'mult', tier: 1, kind: 'numeric', prompt: '12 × 4 = ?', answer: 48, hint: '', explain: '',
  }
  it('numeric accepts commas and whitespace', () => {
    expect(checkNumeric(numeric, ' 48 ')).toBe(true)
    expect(checkNumeric({ ...numeric, answer: 1048 }, '1,048')).toBe(true)
    expect(checkNumeric(numeric, '47')).toBe(false)
    expect(checkNumeric(numeric, 'abc')).toBe(false)
    expect(checkNumeric(numeric, '')).toBe(false)
  })

  const frac: Problem = {
    pack: 'frac', tier: 2, kind: 'fraction', prompt: '1/2 + 1/2', answer: [3, 2], hint: '', explain: '',
  }
  it('fractions accept improper, mixed, and unreduced forms', () => {
    expect(checkFraction(frac, '3/2')).toBe(true)
    expect(checkFraction(frac, '1 1/2')).toBe(true)
    expect(checkFraction(frac, '6/4')).toBe(true)
    expect(checkFraction(frac, '2/2')).toBe(false)
    expect(checkFraction(frac, 'x')).toBe(false)
    expect(checkFraction({ ...frac, answer: [2, 1] }, '2')).toBe(true)
  })

  const dr: Problem = {
    pack: 'div', tier: 2, kind: 'divrem', prompt: '17 ÷ 5 = ?', answer: [3, 2], hint: '', explain: '',
  }
  it('division checks quotient and remainder together', () => {
    expect(checkDivRem(dr, '3', '2')).toBe(true)
    expect(checkDivRem(dr, '3', '')).toBe(false)
    expect(checkDivRem(dr, '2', '7')).toBe(false)
  })

  it('reduce works', () => {
    expect(reduce(6, 4)).toEqual([3, 2])
    expect(reduce(5, 5)).toEqual([1, 1])
  })
})

describe('engine', () => {
  it('only draws from enabled packs', () => {
    const engine = new MathEngine({
      enabled: {
        mult: true, div: false, frac: false, dec: false,
        placevalue: false, orderops: false, word: false,
      },
      maxTier: 2,
    })
    for (let i = 0; i < 60; i++) {
      const p = engine.next(4)
      expect(p.pack).toBe('mult')
      expect(p.tier).toBeLessThanOrEqual(2)
    }
  })

  it('respects the tier cap even on late levels', () => {
    const engine = new MathEngine({ ...DEFAULT_PACK_SETTINGS, maxTier: 1 })
    for (let i = 0; i < 40; i++) {
      expect(engine.next(4).tier).toBe(1)
    }
  })

  it('re-serves missed problems', () => {
    const engine = new MathEngine(DEFAULT_PACK_SETTINGS)
    const marker = generate('mult', 1)
    marker.prompt = 'MARKER'
    engine.requeue(marker)
    let seen = false
    for (let i = 0; i < 100 && !seen; i++) {
      if (engine.next(0).prompt === 'MARKER') seen = true
    }
    expect(seen).toBe(true)
  })

  it('choiceOnly always yields choice problems', () => {
    const engine = new MathEngine(DEFAULT_PACK_SETTINGS)
    for (let i = 0; i < 80; i++) {
      const p = engine.next(2, [], { choiceOnly: true })
      expect(p.kind).toBe('choice')
      expect(p.choices!.length).toBeGreaterThanOrEqual(2)
    }
  })

  it('tracks per-pack stats', () => {
    const engine = new MathEngine(DEFAULT_PACK_SETTINGS)
    const p = generate('frac', 1)
    engine.recordResult(p, true)
    engine.recordResult(p, false)
    expect(engine.stats.frac).toEqual({ asked: 2, firstTry: 1 })
  })

  it('nextRecall serves only quick table facts as multiple choice', () => {
    const engine = new MathEngine(DEFAULT_PACK_SETTINGS)
    let sawDivision = false
    for (let i = 0; i < 120; i++) {
      const p = engine.nextRecall(3)
      expect(p.kind).toBe('choice')
      const m = p.prompt.match(/^(\d+) ([×÷]) (\d+) = \?$/)
      expect(m, `recall prompt shape: ${p.prompt}`).toBeTruthy()
      const a = Number(m![1])
      const b = Number(m![3])
      const expected = m![2] === '×' ? a * b : a / b
      expect(Number(p.choices![p.answer as number])).toBe(expected)
      expect(new Set(p.choices!).size).toBe(p.choices!.length)
      if (m![2] === '÷') {
        sawDivision = true
        expect(Number.isInteger(expected)).toBe(true)
      }
    }
    expect(sawDivision).toBe(true)
  })

  it('nextRecall skips division facts when the div pack is off', () => {
    const engine = new MathEngine({
      enabled: {
        mult: true, div: false, frac: true, dec: true,
        placevalue: true, orderops: true, word: true,
      },
      maxTier: 3,
    })
    for (let i = 0; i < 60; i++) {
      expect(engine.nextRecall(3).prompt).toContain('×')
    }
  })

  it('biased packs appear more often', () => {
    const engine = new MathEngine(DEFAULT_PACK_SETTINGS)
    const counts: Partial<Record<PackId, number>> = {}
    for (let i = 0; i < 800; i++) {
      const p = engine.next(2, ['frac', 'dec'])
      counts[p.pack] = (counts[p.pack] ?? 0) + 1
    }
    expect((counts.frac ?? 0) + (counts.dec ?? 0)).toBeGreaterThan(counts.mult ?? 0)
  })
})
