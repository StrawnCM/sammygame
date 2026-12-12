import { pick, randInt, shuffle } from '../core/rng.ts'
import type { PackId, Problem, Tier } from './types.ts'

export function gcd(a: number, b: number): number { return b === 0 ? Math.abs(a) : gcd(b, a % b) }
export function reduce(n: number, d: number): [number, number] { const g = gcd(n, d); return [n / g, d / g] }

function choice(pack: PackId, tier: Tier, prompt: string, correct: string, others: string[], hint: string, explain: string): Problem {
  const choices = shuffle([...new Set([correct, ...others])])
  return { pack, tier, prompt, answer: choices.indexOf(correct), choices, kind: 'choice', hint, explain }
}

export function asChoice(p: Problem): Problem {
  if (p.kind !== 'numeric') return p
  const n = Number(p.answer)
  return choice(p.pack, p.tier, p.prompt, String(n), [n + 1, n > 1 ? n - 1 : n + 3, n + 2].map(String), p.hint, p.explain)
}

// All generators use small factors, exact division or familiar benchmarks.
// Store hundredths as integers so trailing zeroes never affect comparisons.
const decimalPairs = [[8, 70], [40, 9], [5, 50], [60, 16], [32, 30], [45, 54], [27, 70], [4, 14], [90, 89], [17, 10], [25, 20], [36, 63], [80, 79], [7, 11], [2, 20], [58, 60]]
const fractions = [['1/2', '1/4'], ['3/4', '2/3'], ['1/3', '1/5'], ['2/5', '1/2'], ['3/8', '3/4'], ['5/8', '1/2'], ['3/5', '1/2'], ['1/4', '1/8'], ['2/3', '3/5']]
export function generate(pack: PackId, tier: Tier): Problem {
  const max = [0, 6, 10, 12][tier]
  const a = randInt(2, max), b = randInt(2, max), c = randInt(1, 6)
  const num = (prompt: string, answer: number, hint: string, explain: string): Problem => ({ pack, tier, kind: 'numeric', prompt, answer, hint, explain })
  switch (pack) {
    case 'mult':
      return num(`${a} × ${b} = ?`, a * b, `Start with ${a - 1} groups of ${b}.`, `${(a - 1) * b} + ${b} = ${a * b}`)
    case 'div':
      return num(`${a * b} ÷ ${a} = ?`, b, `${a} times what makes ${a * b}?`, `${a} × ${b} = ${a * b}`)
    case 'dec': {
      const [x, y] = shuffle([...pick(decimalPairs)])
      const larger = Math.random() < 0.7
      const best = larger ? Math.max(x, y) : Math.min(x, y)
      return choice(pack, tier, `Which is ${larger ? 'larger' : 'smaller'}?`, String(best / 100), [String((x + y - best) / 100)],
        'Compare tenths first, then hundredths.', `${x} hundredths ${x > y ? '>' : '<'} ${y} hundredths.`)
    }
    case 'frac': {
      if (Math.random() < .45) {
        const d = pick([2, 4, 5, 10]), n = randInt(1, d - 1)
        return num(`What is ${n}/${d} of ${d * c}?`, n * c, `Split ${d * c} into ${d} equal parts.`, `One part is ${c}. Take ${n} to get ${n * c}.`)
      }
      const [x, y] = pick(fractions)
      const [u, v] = x.split('/').map(Number), [r, s] = y.split('/').map(Number)
      const larger = Math.random() < .5, correct = (u * s > v * r) === larger ? x : y
      return choice(pack, tier, `Which is ${larger ? 'larger' : 'smaller'}?`, correct, [correct === x ? y : x],
        'Compare equal-sized pieces.', `${x} = ${u * s}/${v * s} and ${y} = ${r * v}/${v * s}.`)
    }
    case 'placevalue': {
      const x = randInt(1, 9), y = randInt(0, 9), z = randInt(1, 9)
      if (tier > 1 && Math.random() < .5) {
        const val = x + y / 10 + z / 100, rounded = (x * 10 + y + (z >= 5 ? 1 : 0)) / 10
        return num(`Round ${val.toFixed(2)} to tenths.`, rounded, 'Look at the hundredths digit.', `${z} is ${z >= 5 ? 'at least 5, so round up' : 'under 5, so keep the tenths'}.`)
      }
      return num(`How many hundredths in ${(10 * x + y) / 100}?`, 10 * x + y, 'One tenth is ten hundredths.', `${x} tenths plus ${y} hundredths is ${10 * x + y} hundredths.`)
    }
    case 'orderops': {
      const x = Math.min(5, a), y = Math.min(6, b)
      if (tier === 3 && Math.random() < .5) return num(`(${x} + ${c}) × ${y} = ?`, (x + c) * y, 'Do the parentheses first.', `${x + c} × ${y} = ${(x + c) * y}`)
      return num(`${c} + ${x} × ${y} = ?`, c + x * y, 'Multiply before adding.', `${c} + ${x * y} = ${c + x * y}`)
    }
    case 'word': {
      const price = pick([5, 10, 25]), count = randInt(2, 4)
      if (Math.random() < .5) return num(`${count} coins worth ${price}¢ each. How many cents?`, count * price, 'Count by the value of one coin.', `${count} × ${price} = ${count * price} cents.`)
      return num(`${a * c} stars shared by ${a} pilots. How many each?`, c, 'Each pilot gets an equal share.', `${a * c} ÷ ${a} = ${c}`)
    }
  }
}

export function genRecallFact(tier: Tier, allowDiv: boolean, onlyDiv = false) {
  const p = generate(onlyDiv || (allowDiv && Math.random() < .35) ? 'div' : 'mult', tier)
  const n = Number(p.answer), step = p.pack === 'mult' ? Number(p.prompt.split(' ')[0]) : 1
  return choice(p.pack, tier, p.prompt, String(n), [n - step, n + step, n + 2 * step].map(String), p.hint, p.explain)
}

export function genNumberLine(tier: Tier, enabled: PackId[]): Problem {
  const topics = enabled.filter(id => ['frac', 'dec', 'placevalue'].includes(id))
  const pack = pick(topics.length ? topics : enabled.length ? enabled : ['mult' as PackId])
  let max = 1, divisions = 10, target: number, prompt: string
  if (pack === 'frac') {
    divisions = pick(tier === 1 ? [2, 4] : [4, 5, 8, 10])
    const n = randInt(1, divisions - 1)
    target = n / divisions
    prompt = `${n}/${divisions}`
  } else if (pack === 'dec' || pack === 'placevalue') {
    const n = randInt(1, 9)
    target = n / 10
    prompt = pack === 'dec' ? String(target) : `${n * 10} hundredths`
  } else {
    // Keep a familiar scale even with all magnitude packs disabled.
    const a = randInt(2, 5), b = randInt(2, 8)
    target = b
    max = 10
    if (pack === 'mult') { target = a * b; max = a * 10; prompt = `${a} × ${b}` }
    else if (pack === 'div') { prompt = `${a * b} ÷ ${a}` }
    else if (pack === 'orderops') { target = 2 * b + 2; max = 20; prompt = `2 + 2 × ${b}` }
    else prompt = `Half of ${b * 2} coins`
  }
  const tickStep = max / divisions
  return {
    pack, tier, kind: 'numberline', prompt, answer: target, line: { min: 0, max, tickStep, labelStep: max / 2, target, tolerance: tickStep * .45 },
    hint: `Count by ${tickStep}.`, explain: `${prompt} lands at ${target}.`
  }
}
