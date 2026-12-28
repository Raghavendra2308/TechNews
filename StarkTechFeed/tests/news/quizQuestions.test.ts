import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { appDb } from '../../src/shared/database/db'
import { getNextQuizQuestion, refreshQuizQuestionCache } from '../../src/features/news/services/quizQuestions'

const decodeEntities = (value: string): string => value
  .replace(/&quot;/g, '"')
  .replace(/&#0?39;|&apos;/g, "'")
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')

const mockDocument = () => {
  vi.stubGlobal('document', {
    createElement: () => {
      let decoded = ''
      return {
        set innerHTML(value: string) { decoded = decodeEntities(value) },
        get value() { return decoded },
      }
    },
  })
}

const makeApiBatch = () => ({
  response_code: 0,
  results: Array.from({ length: 10 }, (_, index) => ({
    type: 'multiple',
    category: 'Science: Computers',
    question: `Question ${index + 1}: what does &quot;API&quot; mean?`,
    correct_answer: 'Application Programming Interface',
    incorrect_answers: ['Application Program Internet', 'Applied Protocol Index', 'Automated Program Input'],
  })),
})

describe('quiz question service', () => {
  beforeEach(async () => {
    await appDb.delete()
    await appDb.open()
    mockDocument()
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('fetches ten questions, decodes entities, shuffles answers, and tracks the correct answer', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.25)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => makeApiBatch(),
    }))

    await refreshQuizQuestionCache()
    const stored = (await appDb.quizQuestions.toArray()).filter(question => question.sourceName === 'Open Trivia DB')

    expect(stored).toHaveLength(10)
    expect(stored[0]?.question).toContain('"API"')
    expect(stored[0]?.category).toBe('Software & Programming')
    expect(stored.every(question => question.options.length === 4)).toBe(true)
    expect(stored.every(question => question.options[question.correctIndex] === 'Application Programming Interface')).toBe(true)
    expect(stored.some(question => question.correctIndex !== 0)).toBe(true)
  })

  it('keeps verified local questions available when the API is offline and records display history', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await refreshQuizQuestionCache()

    const first = await getNextQuizQuestion()
    const second = await getNextQuizQuestion()
    const savedFirst = await appDb.quizQuestions.get(first.id)

    expect(first.sourceName).not.toBe('Open Trivia DB')
    expect(first.options).toHaveLength(4)
    expect(second.fingerprint).not.toBe(first.fingerprint)
    expect(savedFirst?.shownAt).not.toBe('')

    let exhausted = false
    for (let index = 0; index < 20; index += 1) {
      try {
        await getNextQuizQuestion()
      } catch {
        exhausted = true
        break
      }
    }
    expect(exhausted).toBe(true)
  })

  it('skips duplicate API questions already stored in IndexedDB', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => makeApiBatch(),
    }))
    await refreshQuizQuestionCache()
    await appDb.settings.put({ key: 'quiz.lastApiAttemptAt', value: '0' })
    await refreshQuizQuestionCache()

    expect((await appDb.quizQuestions.toArray()).filter(question => question.sourceName === 'Open Trivia DB')).toHaveLength(10)
  })
})
