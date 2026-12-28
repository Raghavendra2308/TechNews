import { useCallback, useEffect, useRef, useState } from 'react'
import type { QuizQuestionRecord } from '../../../shared/database/schema'
import { getNextQuizQuestion, warmQuizQuestionCache } from '../services/quizQuestions'

const optionLetters = ['A', 'B', 'C', 'D']
const ANSWER_REVEAL_MS = 18_000
const QUESTION_INTERVAL_MS = 20_000

export function QuizHudFooter() {
  const [question, setQuestion] = useState<QuizQuestionRecord | null>(null)
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null)
  const [answerRevealed, setAnswerRevealed] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const initialQuestion = useRef<Promise<QuizQuestionRecord> | null>(null)

  const loadNextQuestion = useCallback(async () => {
    setSelectedAnswer(null)
    setAnswerRevealed(false)
    setLoadError(false)
    try {
      const next = await getNextQuizQuestion()
      setQuestion(next)
    } catch {
      setQuestion(null)
      setLoadError(true)
    }
  }, [])

  useEffect(() => {
    if (!question || selectedAnswer !== null) return
    const timer = window.setTimeout(() => setAnswerRevealed(true), ANSWER_REVEAL_MS)
    return () => window.clearTimeout(timer)
  }, [question?.id, selectedAnswer])

  useEffect(() => {
    let active = true
    initialQuestion.current ??= getNextQuizQuestion()
    void initialQuestion.current.then(next => {
      if (!active) return
      setQuestion(next)
    }).catch(() => {
      if (active) setLoadError(true)
    })
    void warmQuizQuestionCache()
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!question) return
    const timer = window.setTimeout(() => { void loadNextQuestion() }, QUESTION_INTERVAL_MS)
    return () => window.clearTimeout(timer)
  }, [loadNextQuestion, question?.id])

  const options = question?.options ?? []
  const correctIndex = question?.correctIndex ?? -1

  return (
    <section className="quiz-hud" aria-label="Tech knowledge quiz">
      <div className="quiz-hud-brand">
        <div className="quiz-brain-visual">
          <img src="/assets/holographic-brain.svg" alt="Holographic human brain" />
        </div>
        <div className="quiz-hud-brand-copy">
          <span className="quiz-hud-eyebrow">Tech</span>
          <h2>Knowledge</h2>
          <p>Test your knowledge · Learn more</p>
        </div>
      </div>

      <div className="quiz-hud-question" aria-live="polite">
        <div className="quiz-hud-question-topline">
          {question && (selectedAnswer !== null || answerRevealed) && (
            <span className={`quiz-hud-feedback ${selectedAnswer === null || selectedAnswer === correctIndex ? 'is-correct' : 'is-incorrect'}`}>
              {selectedAnswer === null ? 'Answer revealed' : selectedAnswer === correctIndex ? 'Correct' : 'Incorrect'}
            </span>
          )}
        </div>
        <p className="quiz-hud-prompt">
          {question?.question ?? (loadError ? 'No new questions are available right now. Reconnect to load more.' : 'Loading quiz question…')}
        </p>
        {question && (selectedAnswer !== null || answerRevealed) && (
          <p className="quiz-hud-correction">
            {(answerRevealed || selectedAnswer !== correctIndex) && <>Answer: {options[correctIndex]}. </>}
            {question.explanation}
          </p>
        )}
      </div>

      <div className="quiz-hud-answers" role="group" aria-label="Answer choices">
        {options.map((option, index) => {
          const isSelected = selectedAnswer === index
          const isCorrect = (selectedAnswer !== null || answerRevealed) && index === correctIndex
          const isWrong = isSelected && index !== correctIndex
          return (
            <button
              key={`${question?.id ?? 'loading'}-${index}`}
              type="button"
              className={`quiz-answer${isSelected ? ' is-selected' : ''}${isCorrect ? ' is-correct' : ''}${isWrong ? ' is-incorrect' : ''}`}
              aria-pressed={isSelected}
              disabled={!question || selectedAnswer !== null || answerRevealed}
              onClick={() => setSelectedAnswer(current => current === null ? index : current)}
            >
              <span className="quiz-answer-dot" aria-hidden="true" />
              <span className="quiz-answer-label">{optionLetters[index]}.</span>
              <span className="quiz-answer-text">{option}</span>
            </button>
          )
        })}
      </div>

      <div className="quiz-hud-trophy">
        <img src="/assets/neon-trophy.svg" alt="Golden technology quiz trophy" />
        <span>Challenge<br />yourself</span>
      </div>
    </section>
  )
}
