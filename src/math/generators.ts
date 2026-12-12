import { pick, randInt, shuffle } from '../core/rng.ts'
import type { NumberLineSpec, PackId, Problem, Tier } from './types.ts'

// ---------- shared helpers ----------

export function gcd(a: number, b: number): number {
  return b === 0 ? Math.abs(a) : gcd(b, a % b)
}

export function reduce(n: number, d: number): [number, number] {
  const g = gcd(n, d) || 1
  return [n / g, d / g]
}

function commas(n: number): string {
  return n.toLocaleString('en-US')
}

// Build a multiple-choice problem out of a numeric answer plus plausible
// wrong answers (common-mistake distractors). Used heavily by Maze Muncher.
function toChoices(
  answer: string,
  distractors: string[],
): { choices: string[]; answerIndex: number } {
  const unique = [...new Set(distractors.filter((d) => d !== answer))].slice(0, 3)
  const fracMatch = answer.match(/^(\d+)\/(\d+)$/)
  let guard = 0
  while (unique.length < 3 && guard++ < 30) {
    let candidate: string
    if (fracMatch) {
      // keep padding fraction-shaped so no bare integer gives the answer away
      const n = Number(fracMatch[1])
      const d = Number(fracMatch[2])
      candidate = `${Math.max(1, n + randInt(1, 3) * (Math.random() < 0.5 ? -1 : 1))}/${Math.max(2, d + randInt(1, 3) * (Math.random() < 0.5 ? -1 : 1))}`
    } else {
      const bump = Number(answer.replace(/[^\d.-]/g, '')) + randInt(2, 9) * (Math.random() < 0.5 ? -1 : 1)
      candidate = String(Math.abs(Math.round(bump)))
    }
    if (candidate !== answer && !unique.includes(candidate)) unique.push(candidate)
  }
  const choices = shuffle([answer, ...unique])
  return { choices, answerIndex: choices.indexOf(answer) }
}

function numericDistractors(answer: number): string[] {
  const out = new Set<string>()
  out.add(String(answer + pick([1, 2, 10, -1, -2, -10])))
  const s = String(answer)
  if (s.length >= 2) {
    const arr = s.split('')
    const i = randInt(0, arr.length - 2)
    ;[arr[i], arr[i + 1]] = [arr[i + 1], arr[i]]
    const swapped = arr.join('').replace(/^0+(?=\d)/, '')
    if (swapped !== s) out.add(swapped)
  }
  out.add(String(answer + pick([100, -100, 20, -20])))
  return [...out].filter((d) => Number(d) > 0)
}

// ---------- multiplication ----------

function genMult(tier: Tier): Problem {
  let a: number, b: number
  if (tier === 1) {
    a = randInt(12, 49)
    b = randInt(3, 9)
  } else if (tier === 2) {
    if (Math.random() < 0.5) {
      a = randInt(112, 599)
      b = randInt(3, 9)
    } else {
      a = randInt(12, 39)
      b = pick([10, 20, 30, 11, 12])
    }
  } else {
    a = randInt(13, 79)
    b = randInt(13, 49)
  }
  const ans = a * b
  const tensPart = b >= 10 ? Math.floor(b / 10) * 10 : 0
  const hint =
    b < 10
      ? `Break it up: ${a} × ${b} = (${Math.floor(a / 10) * 10} × ${b}) + (${a % 10} × ${b})`
      : `Break it up: ${a} × ${b} = (${a} × ${tensPart}) + (${a} × ${b - tensPart})`
  return {
    pack: 'mult',
    tier,
    kind: 'numeric',
    prompt: `${a} × ${b} = ?`,
    answer: ans,
    hint,
    explain: `${a} × ${b} = ${commas(ans)}`,
  }
}

// ---------- division ----------

function genDiv(tier: Tier): Problem {
  if (tier === 1) {
    const d = randInt(3, 9)
    const q = randInt(4, 12)
    return {
      pack: 'div',
      tier,
      kind: 'numeric',
      prompt: `${d * q} ÷ ${d} = ?`,
      answer: q,
      hint: `Think: ${d} × ? = ${d * q}`,
      explain: `${d * q} ÷ ${d} = ${q}, because ${d} × ${q} = ${d * q}`,
    }
  }
  const d = randInt(3, 9)
  const q = tier === 2 ? randInt(6, 24) : randInt(25, 140)
  const r = randInt(1, d - 1)
  const dividend = d * q + r
  return {
    pack: 'div',
    tier,
    kind: 'divrem',
    prompt: `${commas(dividend)} ÷ ${d} = ?`,
    answer: [q, r],
    hint: `How many whole ${d}s fit in ${commas(dividend)}? Whatever is left over is the remainder.`,
    explain: `${commas(dividend)} ÷ ${d} = ${q} R ${r}, because ${d} × ${q} = ${commas(d * q)} and ${commas(dividend)} − ${commas(d * q)} = ${r}`,
  }
}

// ---------- fractions ----------

function genFrac(tier: Tier): Problem {
  const roll = Math.random()

  if (tier === 1) {
    if (roll < 0.34) {
      // equivalent fractions (choice)
      const d = pick([2, 3, 4, 5])
      const n = randInt(1, d - 1)
      const k = pick([2, 3, 4])
      const answer = `${n * k}/${d * k}`
      const wrong = [
        `${n * k + k}/${d * k}`, // multiplied the top one time too many
        `${n * k}/${d * k + k}`,
        `${n + k}/${d + k}`, // added instead of multiplied — the classic trap
      ]
      const { choices, answerIndex } = toChoices(answer, wrong)
      return {
        pack: 'frac',
        tier,
        kind: 'choice',
        prompt: `Which fraction equals ${n}/${d}?`,
        answer: answerIndex,
        choices,
        hint: `Multiply the top AND the bottom of ${n}/${d} by the same number.`,
        explain: `${n}/${d} = ${answer} (multiply top and bottom by ${k})`,
      }
    }
    if (roll < 0.67) {
      // compare (choice)
      const d1 = pick([3, 4, 5, 6, 8])
      let d2 = pick([3, 4, 5, 6, 8])
      if (d2 === d1) d2 = d1 === 8 ? 6 : 8
      const n1 = randInt(1, d1 - 1)
      const n2 = randInt(1, d2 - 1)
      if (n1 / d1 === n2 / d2) return genFrac(tier)
      const bigger = n1 / d1 > n2 / d2 ? `${n1}/${d1}` : `${n2}/${d2}`
      const choices = [`${n1}/${d1}`, `${n2}/${d2}`]
      return {
        pack: 'frac',
        tier,
        kind: 'choice',
        prompt: `Which is bigger?`,
        answer: choices.indexOf(bigger),
        choices,
        hint: `Compare both to a benchmark like 1/2, or give them the same denominator.`,
        explain: `${bigger} is bigger. (${n1}/${d1} = ${(n1 / d1).toFixed(2)}, ${n2}/${d2} = ${(n2 / d2).toFixed(2)})`,
      }
    }
    // add, same denominator
    const d = pick([4, 5, 6, 8, 10])
    const n1 = randInt(1, d - 2)
    const n2 = randInt(1, d - n1 - 1)
    return {
      pack: 'frac',
      tier,
      kind: 'fraction',
      prompt: `${n1}/${d} + ${n2}/${d} = ?`,
      answer: reduce(n1 + n2, d),
      hint: `The bottoms match, so just add the tops: ${n1} + ${n2}.`,
      explain: `${n1}/${d} + ${n2}/${d} = ${n1 + n2}/${d}`,
    }
  }

  if (tier === 2) {
    if (roll < 0.5) {
      // subtract, same denominator
      const d = pick([5, 6, 8, 10, 12])
      const n1 = randInt(2, d - 1)
      const n2 = randInt(1, n1 - 1)
      return {
        pack: 'frac',
        tier,
        kind: 'fraction',
        prompt: `${n1}/${d} − ${n2}/${d} = ?`,
        answer: reduce(n1 - n2, d),
        hint: `The bottoms match, so subtract the tops: ${n1} − ${n2}.`,
        explain: `${n1}/${d} − ${n2}/${d} = ${n1 - n2}/${d}`,
      }
    }
    // add unlike, one denominator is a multiple of the other
    const d1 = pick([2, 3, 4, 5, 6])
    const d2 = d1 * pick([2, 3])
    const n1 = randInt(1, d1 - 1)
    const n2 = randInt(1, d2 - 1)
    return {
      pack: 'frac',
      tier,
      kind: 'fraction',
      prompt: `${n1}/${d1} + ${n2}/${d2} = ?`,
      answer: reduce(n1 * (d2 / d1) + n2, d2),
      hint: `Rename ${n1}/${d1} in ${d2}ths first: ${n1}/${d1} = ${n1 * (d2 / d1)}/${d2}.`,
      explain: `${n1}/${d1} = ${n1 * (d2 / d1)}/${d2}, so the sum is ${n1 * (d2 / d1) + n2}/${d2}`,
    }
  }

  if (roll < 0.5) {
    // mixed numbers, same denominator
    const d = pick([4, 5, 6, 8])
    const w1 = randInt(1, 4)
    const w2 = randInt(1, 3)
    const n1 = randInt(1, d - 1)
    const n2 = randInt(1, d - 1)
    const total = (w1 + w2) * d + n1 + n2
    return {
      pack: 'frac',
      tier,
      kind: 'fraction',
      prompt: `${w1} ${n1}/${d} + ${w2} ${n2}/${d} = ?`,
      answer: reduce(total, d),
      hint: `Add the whole numbers, add the fractions, then combine. Watch for the fraction going over 1!`,
      explain: `${w1} + ${w2} = ${w1 + w2} and ${n1}/${d} + ${n2}/${d} = ${n1 + n2}/${d}; together: ${Math.floor(total / d)} ${total % d === 0 ? '' : `${total % d}/${d}`}`.trim(),
    }
  }
  // add unlike, general small denominators
  const d1 = pick([3, 4, 5, 6])
  let d2 = pick([4, 5, 6, 8])
  if (d2 === d1) d2 = d1 + 1 === 7 ? 8 : d1 + 1
  const n1 = randInt(1, d1 - 1)
  const n2 = randInt(1, d2 - 1)
  const common = (d1 * d2) / gcd(d1, d2)
  return {
    pack: 'frac',
    tier: 3,
    kind: 'fraction',
    prompt: `${n1}/${d1} + ${n2}/${d2} = ?`,
    answer: reduce(n1 * (common / d1) + n2 * (common / d2), common),
    hint: `Use a common denominator of ${common}.`,
    explain: `${n1}/${d1} = ${n1 * (common / d1)}/${common} and ${n2}/${d2} = ${n2 * (common / d2)}/${common}; sum = ${n1 * (common / d1) + n2 * (common / d2)}/${common}`,
  }
}

// ---------- decimals ----------

function genDec(tier: Tier): Problem {
  const roll = Math.random()
  if (tier === 1) {
    if (roll < 0.5) {
      // tenths addition
      const a = randInt(11, 89) / 10
      const b = randInt(11, 89) / 10
      const ans = Math.round((a + b) * 10) / 10
      return {
        pack: 'dec',
        tier,
        kind: 'numeric',
        prompt: `${a.toFixed(1)} + ${b.toFixed(1)} = ?`,
        answer: ans,
        hint: `Line up the decimal points, then add like normal.`,
        explain: `${a.toFixed(1)} + ${b.toFixed(1)} = ${ans.toFixed(1)}`,
      }
    }
    // compare decimals (choice) — classic 0.7 vs 0.65 trap
    const a = randInt(2, 9) / 10
    const b = a * 100 - pick([5, 15, 25])
    const bd = b / 100
    const bigger = a > bd ? a.toFixed(1) : bd.toFixed(2)
    const choices = shuffle([a.toFixed(1), bd.toFixed(2)])
    return {
      pack: 'dec',
      tier,
      kind: 'choice',
      prompt: `Which is bigger?`,
      answer: choices.indexOf(bigger),
      choices,
      hint: `Give them the same number of digits: ${a.toFixed(1)} is the same as ${a.toFixed(2)}.`,
      explain: `${a.toFixed(1)} = ${a.toFixed(2)}, which beats ${bd.toFixed(2)}`,
    }
  }
  if (tier === 2) {
    // hundredths addition/subtraction
    const sub = roll < 0.5
    let a = randInt(150, 899) / 100
    let b = randInt(101, 749) / 100
    if (sub && a < b) [a, b] = [b, a]
    const ans = Math.round((sub ? a - b : a + b) * 100) / 100
    return {
      pack: 'dec',
      tier,
      kind: 'numeric',
      prompt: `${a.toFixed(2)} ${sub ? '−' : '+'} ${b.toFixed(2)} = ?`,
      answer: ans,
      hint: `Line up the decimal points and the places (ones with ones, tenths with tenths...).`,
      explain: `${a.toFixed(2)} ${sub ? '−' : '+'} ${b.toFixed(2)} = ${ans.toFixed(2)}`,
    }
  }
  if (roll < 0.5) {
    // mixed places: tenths + hundredths (the alignment trap)
    const a = randInt(11, 99) / 10
    const b = randInt(101, 899) / 100
    const ans = Math.round((a + b) * 100) / 100
    return {
      pack: 'dec',
      tier,
      kind: 'numeric',
      prompt: `${a.toFixed(1)} + ${b.toFixed(2)} = ?`,
      answer: ans,
      hint: `Write ${a.toFixed(1)} as ${a.toFixed(2)} so the places line up.`,
      explain: `${a.toFixed(2)} + ${b.toFixed(2)} = ${ans.toFixed(2)}`,
    }
  }
  // multiply/divide by 10 or 100
  const n = randInt(12, 96) / 10
  const factor = pick([10, 100])
  const mul = Math.random() < 0.6
  const ans = mul ? Math.round(n * factor * 100) / 100 : Math.round((n / factor) * 10000) / 10000
  return {
    pack: 'dec',
    tier: 3,
    kind: 'numeric',
    prompt: `${n.toFixed(1)} ${mul ? '×' : '÷'} ${factor} = ?`,
    answer: ans,
    hint: `${mul ? 'Multiplying' : 'Dividing'} by ${factor} slides the decimal point ${factor === 10 ? 'one place' : 'two places'} to the ${mul ? 'right' : 'left'}.`,
    explain: `${n.toFixed(1)} ${mul ? '×' : '÷'} ${factor} = ${ans}`,
  }
}

// ---------- place value & rounding ----------

function genPlaceValue(tier: Tier): Problem {
  const roll = Math.random()
  if (roll < 0.5) {
    // rounding
    const places =
      tier === 1 ? pick([10, 100]) : tier === 2 ? pick([100, 1000]) : pick([1000, 10000])
    const n = randInt(places * 2, places * 90) + randInt(1, places - 1)
    const ans = Math.round(n / places) * places
    const placeName =
      places === 10 ? 'ten' : places === 100 ? 'hundred' : places === 1000 ? 'thousand' : 'ten thousand'
    return {
      pack: 'placevalue',
      tier,
      kind: 'numeric',
      prompt: `Round ${commas(n)} to the nearest ${placeName}.`,
      answer: ans,
      hint: `Look at the digit one place to the right of the ${placeName}s place. 5 or more rounds up.`,
      explain: `${commas(n)} rounds to ${commas(ans)}`,
    }
  }
  // value of a digit (choice)
  const digits = tier === 1 ? 4 : tier === 2 ? 5 : 6
  let n = randInt(10 ** (digits - 1) + 1, 10 ** digits - 1)
  let s = String(n)
  // ensure some nonzero digit to ask about (skip the leading digit to keep it interesting)
  let idx = randInt(1, s.length - 1)
  let guard = 0
  while (s[idx] === '0' && guard++ < 20) {
    n = randInt(10 ** (digits - 1) + 1, 10 ** digits - 1)
    s = String(n)
    idx = randInt(1, s.length - 1)
  }
  if (s[idx] === '0') idx = 0
  const digit = Number(s[idx])
  const value = digit * 10 ** (s.length - 1 - idx)
  const wrong = [
    String(digit),
    commas(digit * 10 ** Math.max(0, s.length - 2 - idx)),
    commas(digit * 10 ** (s.length - idx)),
  ]
  const { choices, answerIndex } = toChoices(commas(value), wrong)
  return {
    pack: 'placevalue',
    tier,
    kind: 'choice',
    prompt: `In ${commas(n)}, what is the value of the digit ${digit}?`,
    answer: answerIndex,
    choices,
    hint: `Count the places from the right end to the digit ${digit}.`,
    explain: `That ${digit} sits in a place worth ${commas(10 ** (s.length - 1 - idx))}, so its value is ${commas(value)}`,
  }
}

// ---------- order of operations ----------

function genOrderOps(tier: Tier): Problem {
  if (tier === 1) {
    const a = randInt(2, 9)
    const b = randInt(2, 9)
    const c = randInt(2, 9)
    const addFirstShown = Math.random() < 0.5
    const prompt = addFirstShown ? `${c} + ${a} × ${b} = ?` : `${a} × ${b} + ${c} = ?`
    return {
      pack: 'orderops',
      tier,
      kind: 'numeric',
      prompt,
      answer: a * b + c,
      hint: `Multiply first, then add. (× before + even when + comes first!)`,
      explain: `${a} × ${b} = ${a * b}, then + ${c} = ${a * b + c}`,
    }
  }
  if (tier === 2) {
    const a = randInt(2, 9)
    const b = randInt(2, 9)
    const c = randInt(2, 6)
    return {
      pack: 'orderops',
      tier,
      kind: 'numeric',
      prompt: `(${a} + ${b}) × ${c} = ?`,
      answer: (a + b) * c,
      hint: `Parentheses first: work out ${a} + ${b} before multiplying.`,
      explain: `(${a} + ${b}) = ${a + b}, × ${c} = ${(a + b) * c}`,
    }
  }
  const a = randInt(2, 8)
  const b = randInt(2, 8)
  const c = randInt(2, 5)
  const d = randInt(2, 5)
  return {
    pack: 'orderops',
    tier,
    kind: 'numeric',
    prompt: `${a} × (${b} + ${c}) − ${d} = ?`,
    answer: a * (b + c) - d,
    hint: `Parentheses first, then multiply, then subtract.`,
    explain: `(${b} + ${c}) = ${b + c}; ${a} × ${b + c} = ${a * (b + c)}; − ${d} = ${a * (b + c) - d}`,
  }
}

// tier-2 non-parens variant was getting convoluted above; do it cleanly here
function genOrderOpsT2Sub(): Problem {
  const start = randInt(20, 60)
  const d = pick([2, 3, 4, 5])
  const q = randInt(2, 8)
  const total = d * q
  return {
    pack: 'orderops',
    tier: 2,
    kind: 'numeric',
    prompt: `${start} − ${total} ÷ ${d} = ?`,
    answer: start - q,
    hint: `Divide first: ${total} ÷ ${d}. Then subtract from ${start}.`,
    explain: `${total} ÷ ${d} = ${q}, then ${start} − ${q} = ${start - q}`,
  }
}

// ---------- word problems ----------

interface WordTemplate {
  build: (tier: Tier) => Problem
}

const WORD_TEMPLATES: WordTemplate[] = [
  {
    build: (tier) => {
      const crates = tier === 1 ? randInt(3, 9) : randInt(12, 36)
      const per = tier === 3 ? randInt(14, 48) : randInt(4, 12)
      return {
        pack: 'word',
        tier,
        kind: 'numeric',
        prompt: `A cargo rocket carries ${crates} crates.\nEach crate holds ${per} fuel cells.\nHow many fuel cells in all?`,
        answer: crates * per,
        hint: `"Each" with a total wanted means multiply: ${crates} × ${per}.`,
        explain: `${crates} × ${per} = ${crates * per} fuel cells`,
      }
    },
  },
  {
    build: (tier) => {
      const kids = pick([3, 4, 5, 6, 8])
      const each = tier === 1 ? randInt(3, 9) : randInt(12, 45)
      const left = tier === 1 ? 0 : randInt(1, kids - 1)
      const total = kids * each + left
      return {
        pack: 'word',
        tier,
        kind: 'numeric',
        prompt: `${total} neon coins are shared equally by ${kids} pilots.\nHow many coins does each pilot get?`,
        answer: each,
        hint: `Share equally means divide: ${total} ÷ ${kids}.${left ? ' Some coins will be left over — the question only asks for each pilot’s share.' : ''}`,
        explain: `${total} ÷ ${kids} = ${each}${left ? ` R ${left}` : ''}, so each pilot gets ${each}`,
      }
    },
  },
  {
    build: (tier) => {
      const seat = pick([4, 6, 8])
      const people = tier === 1 ? randInt(10, 30) : randInt(35, 95)
      const full = Math.floor(people / seat)
      const rem = people % seat
      const answer = rem === 0 ? full : full + 1
      return {
        pack: 'word',
        tier,
        kind: 'numeric',
        prompt: `${people} robots need escape pods.\nEach pod fits ${seat} robots.\nHow many pods are needed so every robot gets a seat?`,
        answer,
        hint: `Divide, then think about the leftover robots — they still need a pod!`,
        explain: `${people} ÷ ${seat} = ${full} R ${rem}${rem ? `, so ${full} full pods + 1 more = ${answer}` : ` exactly, so ${answer} pods`}`,
      }
    },
  },
  {
    build: (tier) => {
      const start = tier === 1 ? randInt(200, 900) : randInt(1200, 4800)
      const spent = randInt(Math.floor(start * 0.2), Math.floor(start * 0.6))
      const earned = randInt(50, 400)
      return {
        pack: 'word',
        tier,
        kind: 'numeric',
        prompt: `Sammy starts with ${commas(start)} points, spends ${commas(spent)} at the supply shop,\nthen wins ${commas(earned)} more. How many points now?`,
        answer: start - spent + earned,
        hint: `Two steps: subtract the spending, then add the winnings.`,
        explain: `${commas(start)} − ${commas(spent)} = ${commas(start - spent)}, + ${commas(earned)} = ${commas(start - spent + earned)}`,
      }
    },
  },
  {
    build: (tier) => {
      const d = pick([4, 8])
      const n = randInt(1, d - 1)
      const whole = tier === 3 ? pick([16, 24, 32]) : pick([8, 12])
      const answer = (whole / d) * n
      return {
        pack: 'word',
        tier,
        kind: 'numeric',
        prompt: `A pizza party has ${whole} slices.\nThe ghosts eat ${n}/${d} of them.\nHow many slices did the ghosts eat?`,
        answer,
        hint: `Find 1/${d} of ${whole} first (divide), then take ${n} of those parts.`,
        explain: `${whole} ÷ ${d} = ${whole / d}, × ${n} = ${answer} slices`,
      }
    },
  },
]

function genWord(tier: Tier): Problem {
  return pick(WORD_TEMPLATES).build(tier)
}

// ---------- fast-recall facts (Ghost Maze special) ----------
// The maze never pauses the chase, so it only asks memory-recall questions:
// times tables (and inverse division facts when that pack is on). Distractors
// are neighbor-row products — the mistakes kids actually make on tables.

export function genRecallFact(tier: Tier, allowDiv: boolean): Problem {
  if (allowDiv && Math.random() < 0.3) {
    const d = tier === 1 ? randInt(2, 5) : tier === 2 ? randInt(3, 9) : randInt(6, 12)
    const q = tier === 1 ? randInt(2, 10) : tier === 2 ? randInt(3, 9) : randInt(6, 12)
    const { choices, answerIndex } = toChoices(String(q), [
      String(q + 1),
      String(Math.max(1, q - 1)),
      String(d),
      String(q + 2),
    ])
    return {
      pack: 'div',
      tier,
      kind: 'choice',
      prompt: `${d * q} ÷ ${d} = ?`,
      answer: answerIndex,
      choices,
      hint: `Think: ${d} × ? = ${d * q}`,
      explain: `${d} × ${q} = ${d * q}, so ${d * q} ÷ ${d} = ${q}`,
    }
  }
  const a = tier === 1 ? randInt(2, 5) : tier === 2 ? randInt(6, 9) : randInt(6, 12)
  const b = tier === 1 ? randInt(2, 10) : tier === 2 ? randInt(3, 10) : randInt(6, 12)
  const { choices, answerIndex } = toChoices(String(a * b), [
    String((a + 1) * b), // one row up
    String(a * (b + 1)), // one column up
    String(a * b - a), // a × (b − 1)
    String(Math.max(1, a - 1) * b),
  ])
  return {
    pack: 'mult',
    tier,
    kind: 'choice',
    prompt: `${a} × ${b} = ?`,
    answer: answerIndex,
    choices,
    hint: `${a} × ${b} is ${a} × ${b - 1} plus one more ${a}.`,
    explain: `${a} × ${b} = ${a * b}`,
  }
}

// ---------- number line (Level 3 special) ----------

export function genNumberLine(tier: Tier, enabled: PackId[]): Problem {
  const modes: Array<'frac' | 'dec' | 'round'> = []
  if (enabled.includes('frac')) modes.push('frac')
  if (enabled.includes('dec')) modes.push('dec')
  if (enabled.includes('placevalue')) modes.push('round')
  if (modes.length === 0) modes.push('dec')
  const mode = pick(modes)

  if (mode === 'frac') {
    const d = tier === 1 ? pick([2, 4]) : tier === 2 ? pick([3, 4, 5]) : pick([5, 6, 8])
    const span = tier === 3 ? 2 : 1
    const n = randInt(1, d * span - 1)
    const line: NumberLineSpec = {
      min: 0,
      max: span,
      tickStep: 1 / d,
      labelStep: tier === 1 ? 1 / d : 0,
      target: n / d,
      tolerance: 1 / d / 2.4,
    }
    const label = n >= d ? `${Math.floor(n / d)} ${n % d ? `${n % d}/${d}` : ''}`.trim() : `${n}/${d}`
    return {
      pack: 'frac',
      tier,
      kind: 'numberline',
      prompt: `Shoot ${label} on the number line!`,
      answer: n / d,
      line,
      hint: `The line from ${line.min} to ${line.max} is cut into ${d * span} equal jumps. Count ${n} jumps from 0.`,
      explain: `${label} sits ${n} tick${n > 1 ? 's' : ''} from 0 when each tick is 1/${d}`,
    }
  }
  if (mode === 'dec') {
    const tenths = tier >= 2 && Math.random() < 0.4
    const target = tenths ? randInt(5, 95) / 100 : randInt(1, 9) / 10
    const line: NumberLineSpec = {
      min: 0,
      max: 1,
      tickStep: 0.1,
      labelStep: tier === 1 ? 0.5 : 0,
      target,
      tolerance: tenths ? 0.035 : 0.042,
    }
    return {
      pack: 'dec',
      tier,
      kind: 'numberline',
      prompt: `Shoot ${target} on the number line!`,
      answer: target,
      line,
      hint: `Each tick is one tenth (0.1). ${tenths ? `${target} lands between two ticks.` : ''}`,
      explain: `${target} is ${Math.round(target * 10)} tenths of the way from 0 to 1`,
    }
  }
  // rounding mode: where does N round to?
  const base = tier === 3 ? 1000 : 10
  const lo = base === 10 ? randInt(2, 88) * 10 : randInt(2, 8) * 1000
  const span = base === 10 ? 100 : 10000
  const n = lo + randInt(base === 10 ? 11 : 1100, span - (base === 10 ? 11 : 1100))
  const target = Math.round(n / base) * base
  const line: NumberLineSpec = {
    min: lo,
    max: lo + span,
    tickStep: base,
    labelStep: span / 2,
    target,
    tolerance: base / 2.2,
  }
  return {
    pack: 'placevalue',
    tier,
    kind: 'numberline',
    prompt: `Shoot where ${commas(n)} rounds to!\n(nearest ${base === 10 ? 'ten' : 'thousand'})`,
    answer: target,
    line,
    hint: `${commas(n)} sits between ${commas(Math.floor(n / base) * base)} and ${commas(Math.ceil(n / base) * base)}. Which is it closer to?`,
    explain: `${commas(n)} rounds to ${commas(target)}`,
  }
}

// ---------- public API ----------

const GENERATORS: Record<PackId, (tier: Tier) => Problem> = {
  mult: genMult,
  div: genDiv,
  frac: genFrac,
  dec: genDec,
  placevalue: genPlaceValue,
  orderops: (tier) => {
    if (tier === 2 && Math.random() < 0.5) return genOrderOpsT2Sub()
    return genOrderOps(tier)
  },
  word: genWord,
}

export function generate(pack: PackId, tier: Tier): Problem {
  return GENERATORS[pack](tier)
}

// Convert a numeric-answer problem into multiple-choice (Maze Muncher pellets).
export function asChoice(p: Problem): Problem {
  if (p.kind === 'choice') return p
  if (p.kind !== 'numeric') return p
  const answerStr = String(p.answer)
  const { choices, answerIndex } = toChoices(answerStr, numericDistractors(p.answer as number))
  return { ...p, kind: 'choice', prompt: p.prompt, answer: answerIndex, choices }
}
