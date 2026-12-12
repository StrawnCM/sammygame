import { describe, expect, it } from 'vitest'
import {
  gameMathEngine,
  generateMathProblem,
  parseMathTopic,
} from './math-engine'

describe('parseMathTopic', () => {
  it('detects multiplication ranges from free text', () => {
    const topic = parseMathTopic('multiplication facts 6 through 9', 'easy')

    expect(topic.operation).toBe('multiplication')
    expect(topic.range).toEqual([6, 9])
  })

  it('detects regrouping subtraction instructions', () => {
    const topic = parseMathTopic('2 digit subtraction with regrouping', 'medium')

    expect(topic.operation).toBe('subtraction')
    expect(topic.digitCount).toBe(2)
    expect(topic.requiresRegrouping).toBe(true)
  })
})

describe('generateMathProblem', () => {
  it('creates decimal prompts when the topic mentions decimals', () => {
    const problem = generateMathProblem(
      'decimals, adding tenths and hundredths together',
      'medium',
    )

    expect(problem.operation).toBe('decimals')
    expect(problem.prompt).toMatch(/[+.]/)
  })

  it('accepts equivalent fractions', () => {
    const problem = {
      id: 'fraction-problem',
      prompt: '1/2 + 1/6 = ?',
      answer: '2/3',
      topicLabel: 'fractions',
      explanation: 'Use a common denominator.',
      operation: 'fractions' as const,
    }

    expect(gameMathEngine.isCorrectAnswer(problem, '4/6')).toBe(true)
  })

  it('accepts whole numbers for fractions reduced to a whole', () => {
    const problem = {
      id: 'whole-fraction-problem',
      prompt: '1/2 + 1/2 = ?',
      answer: '1/1',
      topicLabel: 'fractions',
      explanation: 'Use a common denominator.',
      operation: 'fractions' as const,
    }

    expect(gameMathEngine.isCorrectAnswer(problem, '1')).toBe(true)
  })
})
