import { DIFFICULTY_CONFIG } from '../../lib/config/game-config'
import type {
  Difficulty,
  MathOperation,
  MathProblem,
  MathTopic,
} from '../../lib/types/game'
import { randomInt, sample } from '../../lib/utils/random'

function createProblemId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function parseRange(rawText: string): [number, number] | undefined {
  const match = rawText.match(/(\d+)\s*(?:through|to|-)\s*(\d+)/)

  if (!match) {
    return undefined
  }

  return [Number(match[1]), Number(match[2])]
}

function parseDigitCount(rawText: string): number | undefined {
  const match = rawText.match(/(\d)\s*digit/)
  return match ? Number(match[1]) : undefined
}

function detectOperation(rawText: string): MathOperation {
  if (/fraction|numerator|denominator/i.test(rawText)) {
    return 'fractions'
  }

  if (/decimal|tenths|hundredths/i.test(rawText)) {
    return 'decimals'
  }

  if (/subtract|subtraction|minus/i.test(rawText)) {
    return 'subtraction'
  }

  if (/multiply|multiplication|times/i.test(rawText)) {
    return 'multiplication'
  }

  if (/divide|division|quotient/i.test(rawText)) {
    return 'division'
  }

  if (/add|addition|sum|plus/i.test(rawText)) {
    return 'addition'
  }

  return 'fallback'
}

export function parseMathTopic(rawText: string, difficulty: Difficulty): MathTopic {
  const operation = detectOperation(rawText)
  const text = rawText.trim()
  const focusLabel =
    text.length > 0 ? text : 'friendly arithmetic practice'

  return {
    rawText: text,
    operation,
    focusLabel,
    difficulty,
    range: parseRange(text),
    digitCount: parseDigitCount(text),
    usesDecimals: /decimal|tenths|hundredths/i.test(text),
    usesFractions: /fraction|numerator|denominator/i.test(text),
    requiresRegrouping: /regroup|borrow|carry/i.test(text),
  }
}

function digitBounds(topic: MathTopic): [number, number] {
  if (topic.digitCount === 2) {
    return [10, 99]
  }

  if (topic.digitCount === 3) {
    return [100, 999]
  }

  const boost = DIFFICULTY_CONFIG[topic.difficulty].operandBoost
  return [2, 12 + boost * 6]
}

function reduceFraction(numerator: number, denominator: number): [number, number] {
  const divisor = greatestCommonDivisor(numerator, denominator)
  return [numerator / divisor, denominator / divisor]
}

function greatestCommonDivisor(a: number, b: number): number {
  return b === 0 ? a : greatestCommonDivisor(b, a % b)
}

function leastCommonMultiple(a: number, b: number): number {
  return (a * b) / greatestCommonDivisor(a, b)
}

function createAdditionProblem(topic: MathTopic): MathProblem {
  const [min, max] = digitBounds(topic)
  const left = randomInt(min, max)
  const right = randomInt(min, max)

  return {
    id: createProblemId(),
    prompt: `${left} + ${right} = ?`,
    answer: String(left + right),
    topicLabel: topic.focusLabel,
    explanation: 'Add the two numbers together.',
    operation: 'addition',
  }
}

function createSubtractionProblem(topic: MathTopic): MathProblem {
  const [min, max] = digitBounds(topic)
  let left = randomInt(min, max)
  let right = randomInt(min, max)

  if (topic.requiresRegrouping) {
    const tens = randomInt(2, 9)
    const ones = randomInt(0, 4)
    const borrowOnes = randomInt(5, 9)
    left = tens * 10 + ones
    right = randomInt(1, tens - 1) * 10 + borrowOnes
  }

  if (left < right) {
    ;[left, right] = [right, left]
  }

  return {
    id: createProblemId(),
    prompt: `${left} - ${right} = ?`,
    answer: String(left - right),
    topicLabel: topic.focusLabel,
    explanation: 'Subtract the smaller amount from the larger amount.',
    operation: 'subtraction',
  }
}

function createMultiplicationProblem(topic: MathTopic): MathProblem {
  const factorRange = topic.range ?? [2, 9]
  const left = randomInt(factorRange[0], factorRange[1])
  const right = randomInt(2, topic.difficulty === 'hard' ? 12 : 10)

  return {
    id: createProblemId(),
    prompt: `${left} x ${right} = ?`,
    answer: String(left * right),
    topicLabel: topic.focusLabel,
    explanation: 'Multiply the two factors.',
    operation: 'multiplication',
  }
}

function createDivisionProblem(topic: MathTopic): MathProblem {
  const divisorRange = topic.range ?? [2, 9]
  const divisor = randomInt(divisorRange[0], divisorRange[1])
  const quotient = randomInt(2, topic.difficulty === 'hard' ? 12 : 10)
  const dividend = divisor * quotient

  return {
    id: createProblemId(),
    prompt: `${dividend} / ${divisor} = ?`,
    answer: String(quotient),
    topicLabel: topic.focusLabel,
    explanation: 'Find the number that makes the division sentence true.',
    operation: 'division',
  }
}

function createDecimalProblem(topic: MathTopic): MathProblem {
  const places = /hundredths/i.test(topic.rawText) || topic.difficulty !== 'easy' ? 2 : 1
  const operation = /subtract|minus/i.test(topic.rawText) ? 'subtraction' : 'addition'
  const max = topic.difficulty === 'hard' ? 900 : 450
  let left = randomInt(10, max) / 10 ** places
  let right = randomInt(10, max) / 10 ** places

  if (operation === 'subtraction' && left < right) {
    ;[left, right] = [right, left]
  }

  const answer = operation === 'subtraction' ? left - right : left + right

  return {
    id: createProblemId(),
    prompt: `${left.toFixed(places)} ${
      operation === 'subtraction' ? '-' : '+'
    } ${right.toFixed(places)} = ?`,
    answer: answer.toFixed(places),
    topicLabel: topic.focusLabel,
    explanation: 'Line up the decimal places before solving.',
    operation: 'decimals',
  }
}

function createFractionProblem(topic: MathTopic): MathProblem {
  const unlike = /unlike/i.test(topic.rawText) || topic.difficulty !== 'easy'
  const denominatorA = unlike ? sample([2, 3, 4, 5, 6]) : sample([2, 3, 4, 5, 6])
  const denominatorB = unlike
    ? sample([3, 4, 5, 6, 8].filter((value) => value !== denominatorA))
    : denominatorA
  const numeratorA = randomInt(1, denominatorA - 1)
  const numeratorB = randomInt(1, denominatorB - 1)
  const commonDenominator = unlike
    ? leastCommonMultiple(denominatorA, denominatorB)
    : denominatorA
  const totalNumerator =
    numeratorA * (commonDenominator / denominatorA) +
    numeratorB * (commonDenominator / denominatorB)
  const [answerNumerator, answerDenominator] = reduceFraction(
    totalNumerator,
    commonDenominator,
  )

  return {
    id: createProblemId(),
    prompt: `${numeratorA}/${denominatorA} + ${numeratorB}/${denominatorB} = ?`,
    answer: `${answerNumerator}/${answerDenominator}`,
    topicLabel: topic.focusLabel,
    explanation: 'Use a common denominator, then add the numerators.',
    operation: 'fractions',
  }
}

function createFallbackProblem(topic: MathTopic): MathProblem {
  const operation = sample<MathOperation>(['addition', 'subtraction', 'multiplication'])

  if (operation === 'subtraction') {
    return createSubtractionProblem({ ...topic, operation })
  }

  if (operation === 'multiplication') {
    return createMultiplicationProblem({ ...topic, operation })
  }

  return createAdditionProblem({ ...topic, operation })
}

export function generateMathProblem(
  rawText: string,
  difficulty: Difficulty,
): MathProblem {
  const topic = parseMathTopic(rawText, difficulty)

  if (topic.operation === 'addition') {
    return createAdditionProblem(topic)
  }

  if (topic.operation === 'subtraction') {
    return createSubtractionProblem(topic)
  }

  if (topic.operation === 'multiplication') {
    return createMultiplicationProblem(topic)
  }

  if (topic.operation === 'division') {
    return createDivisionProblem(topic)
  }

  if (topic.operation === 'decimals') {
    return createDecimalProblem(topic)
  }

  if (topic.operation === 'fractions') {
    return createFractionProblem(topic)
  }

  return createFallbackProblem(topic)
}

function normalizeFraction(value: string): string | null {
  if (/^-?\d+$/.test(value.trim())) {
    return `${Number(value.trim())}/1`
  }

  const match = value.trim().match(/^(-?\d+)\s*\/\s*(-?\d+)$/)

  if (!match) {
    return null
  }

  const numerator = Number(match[1])
  const denominator = Number(match[2])

  if (denominator === 0) {
    return null
  }

  const [reducedNumerator, reducedDenominator] = reduceFraction(
    numerator,
    denominator,
  )

  return `${reducedNumerator}/${reducedDenominator}`
}

export function isCorrectAnswer(problem: MathProblem, answer: string): boolean {
  const trimmed = answer.trim()

  if (!trimmed) {
    return false
  }

  if (problem.operation === 'fractions') {
    return normalizeFraction(trimmed) === problem.answer
  }

  if (problem.operation === 'decimals') {
    return Math.abs(Number(trimmed) - Number(problem.answer)) < 0.001
  }

  return trimmed.replace(/\s+/g, '') === problem.answer.replace(/\s+/g, '')
}

export const gameMathEngine = {
  parseTopic: parseMathTopic,
  generateProblem: generateMathProblem,
  isCorrectAnswer,
}
