import { useRef, useState } from 'react'
import type { Difficulty } from '../../lib/types/game'
import { gameMathEngine } from './math-engine'
import { Modal } from '../../ui/Modal'

interface MathChallengePanelProps {
  title: string
  intro: string
  topicInput: string
  difficulty: Difficulty
  requiredCorrectAnswers: number
  onCorrectAnswer?: () => void
  onComplete: (result: { correctAnswers: number }) => void
  onCancel?: () => void
}

interface ReviewState {
  correct: boolean
  message: string
  nextCorrectAnswers: number
  complete: boolean
}

export function MathChallengePanel({
  title,
  intro,
  topicInput,
  difficulty,
  requiredCorrectAnswers,
  onCorrectAnswer,
  onComplete,
  onCancel,
}: MathChallengePanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [correctAnswers, setCorrectAnswers] = useState(0)
  const [problem, setProblem] = useState(() =>
    gameMathEngine.generateProblem(topicInput, difficulty),
  )
  const [answer, setAnswer] = useState('')
  const [review, setReview] = useState<ReviewState | null>(null)

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (review) {
      return
    }

    const trimmedAnswer = answer.trim()

    if (!trimmedAnswer) {
      return
    }

    const correct = gameMathEngine.isCorrectAnswer(problem, trimmedAnswer)
    const nextCorrectAnswers = correct ? correctAnswers + 1 : correctAnswers
    const complete = correct && nextCorrectAnswers >= requiredCorrectAnswers

    if (correct) {
      setCorrectAnswers(nextCorrectAnswers)
      onCorrectAnswer?.()
    }

    setReview({
      correct,
      message: correct
        ? complete
          ? 'Great job. The challenge is complete.'
          : 'Great job. You solved it correctly.'
        : `Not quite. The correct answer was ${problem.answer}. ${problem.explanation}`,
      nextCorrectAnswers,
      complete,
    })
  }

  function handleAdvance() {
    if (!review) {
      return
    }

    if (review.complete) {
      onComplete({ correctAnswers: review.nextCorrectAnswers })
      return
    }

    setProblem(gameMathEngine.generateProblem(topicInput, difficulty))
    setAnswer('')
    setReview(null)
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  return (
    <Modal
      title={title}
      eyebrow="Math Challenge"
      onClose={onCancel}
      canClose={Boolean(onCancel)}
    >
      <div className="math-challenge">
        <p className="lead-copy">{intro}</p>
        <p className="challenge-progress">
          Correct answers: {correctAnswers} / {requiredCorrectAnswers}
        </p>
        <div className="math-problem-card">
          <span className="math-topic-label">{problem.topicLabel}</span>
          <strong className="math-problem-prompt">{problem.prompt}</strong>
        </div>
        <form className="math-answer-form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            className="text-input text-input-large"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Type your answer"
            inputMode="decimal"
            autoFocus
            disabled={Boolean(review)}
          />
          {!review ? (
            <button className="primary-button" type="submit">
              Submit
            </button>
          ) : null}
        </form>
        {review ? (
          <div className="math-answer-actions">
            <button className="primary-button" type="button" onClick={handleAdvance}>
              {review.complete
                ? 'Finish Challenge'
                : review.correct
                  ? 'Next Question'
                  : 'Try Another'}
            </button>
          </div>
        ) : null}
        {review ? (
          <p className={`challenge-feedback${review.correct ? ' challenge-success' : ''}`}>
            {review.message}
          </p>
        ) : null}
      </div>
    </Modal>
  )
}
