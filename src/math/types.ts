// Problem model shared by every level and the math prompt UI.

export type PackId =
  | 'mult'
  | 'div'
  | 'frac'
  | 'dec'
  | 'placevalue'
  | 'orderops'
  | 'word'

export type Tier = 1 | 2 | 3

// How the player answers:
// - numeric: one typed number (integers or decimals)
// - fraction: typed "3/4" or "1 1/2" (any equivalent form accepted)
// - divrem: two typed fields, quotient and remainder
// - choice: pick one of the offered answers
// - numberline: click a position on a number line (Level 3 only)
export type AnswerKind = 'numeric' | 'fraction' | 'divrem' | 'choice' | 'numberline'

export interface NumberLineSpec {
  min: number
  max: number
  tickStep: number
  labelStep: number // 0 = no tick labels beyond the ends
  target: number
  tolerance: number // in number-line units
}

export interface Problem {
  pack: PackId
  tier: Tier
  kind: AnswerKind
  prompt: string
  // canonical answer, meaning depends on kind:
  // numeric -> number; fraction -> [num, den]; divrem -> [q, r];
  // choice -> index into choices; numberline -> NumberLineSpec.target
  answer: number | [number, number]
  choices?: string[]
  line?: NumberLineSpec
  hint: string // shown after the first miss
  explain: string // worked answer shown after the second miss
}

export interface PackInfo {
  id: PackId
  label: string
  short: string // compact label for the report card
}

export const PACKS: PackInfo[] = [
  { id: 'mult', label: 'Multiplication (multi-digit)', short: 'Multiply' },
  { id: 'div', label: 'Division (with remainders)', short: 'Divide' },
  { id: 'frac', label: 'Fractions', short: 'Fractions' },
  { id: 'dec', label: 'Decimals', short: 'Decimals' },
  { id: 'placevalue', label: 'Place Value & Rounding', short: 'Place Value' },
  { id: 'orderops', label: 'Order of Operations', short: 'Order of Ops' },
  { id: 'word', label: 'Word Problems', short: 'Word Probs' },
]

export function formatAnswer(p: Problem): string {
  if (p.kind === 'choice' && p.choices) return p.choices[p.answer as number]
  if (p.kind === 'fraction') {
    const [n, d] = p.answer as [number, number]
    if (n >= d && n % d === 0) return String(n / d)
    if (n > d) return `${Math.floor(n / d)} ${n % d}/${d}`
    return `${n}/${d}`
  }
  if (p.kind === 'divrem') {
    const [q, r] = p.answer as [number, number]
    return r === 0 ? `${q} R 0` : `${q} R ${r}`
  }
  return String(p.answer)
}
