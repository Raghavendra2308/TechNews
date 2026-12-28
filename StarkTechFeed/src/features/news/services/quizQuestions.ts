import { appDb } from '../../../shared/database/db'
import type { QuizQuestionRecord } from '../../../shared/database/schema'

const API_URL = 'https://opentdb.com/api.php?amount=10&type=multiple&category='
const API_COOLDOWN_MS = 5_500
const LOW_CACHE_MARK = 5
const CATEGORY_IDS = [18, 30] as const
const CATEGORY_NAMES: Record<string, string> = {
  'General Knowledge': 'General Knowledge',
  'Science & Nature': 'Science & Innovation',
  'Science: Computers': 'Software & Programming',
  Geography: 'Geography & Environment',
  'Science: Gadgets': 'AI & Technology',
}
const LAST_API_ATTEMPT_KEY = 'quiz.lastApiAttemptAt'
const CATEGORY_OFFSET_KEY = 'quiz.categoryOffset'

interface OpenTriviaQuestion {
  type: string
  category: string
  question: string
  correct_answer: string
  incorrect_answers: string[]
}

interface OpenTriviaResponse {
  response_code: number
  results: OpenTriviaQuestion[]
}

interface PreparedQuestion {
  question: string
  options: string[]
  correctIndex: number
  category: string
  explanation: string | null
  sourceName: string
  sourceUrl: string | null
}

const verifiedFallbackQuestions: PreparedQuestion[] = [
  {
    question: 'When did Chandrayaan-3 make its soft landing on the Moon?',
    options: ['14 July 2023', '23 August 2023', '2 September 2023', '6 January 2024'],
    correctIndex: 1,
    category: 'India & ISRO',
    explanation: 'ISRO records the Vikram lander touchdown on 23 August 2023.',
    sourceName: 'ISRO',
    sourceUrl: 'https://www.isro.gov.in/ISRO_EN/Chandrayaan3.html?timeline=timeline',
  },
  {
    question: 'Which ISRO spacecraft is India’s first space-based observatory to study the Sun?',
    options: ['AstroSat', 'Chandrayaan-2', 'Aditya-L1', 'Mangalyaan'],
    correctIndex: 2,
    category: 'India & ISRO',
    explanation: 'Aditya-L1 is India’s first space-based solar observatory mission.',
    sourceName: 'ISRO',
    sourceUrl: 'https://www.isro.gov.in/ISRO_EN/Aditya_L1-MissionDetails.html',
  },
  {
    question: 'What is the name of the Chandrayaan-3 rover?',
    options: ['Pragyan', 'Vikram', 'Aryabhata', 'Rohini'],
    correctIndex: 0,
    category: 'India & ISRO',
    explanation: 'Pragyan was the rover deployed by the Vikram lander.',
    sourceName: 'ISRO',
    sourceUrl: 'https://www.isro.gov.in/ISRO_EN/Chandrayaan3.html?timeline=timeline',
  },
  {
    question: 'What does IPO stand for when a company offers shares to the public for the first time?',
    options: ['International Purchase Option', 'Initial Public Offering', 'Investor Price Order', 'Issued Private Ownership'],
    correctIndex: 1,
    category: 'Business & Companies',
    explanation: 'SEBI defines an IPO as the first public offer of shares by an unlisted company.',
    sourceName: 'SEBI Investor',
    sourceUrl: 'https://investor.sebi.gov.in/pdf/reference-material/primarymarkets.pdf',
  },
  {
    question: 'In India, which organisation regulates the securities market?',
    options: ['ISRO', 'RBI alone', 'SEBI', 'NITI Aayog'],
    correctIndex: 2,
    category: 'Business & Companies',
    explanation: 'SEBI is India’s securities-market regulator.',
    sourceName: 'SEBI',
    sourceUrl: 'https://www.sebi.gov.in/about-sebi.html',
  },
  {
    question: 'A bat and ball cost ₹110 together. The bat costs ₹100 more than the ball. What does the ball cost?',
    options: ['₹5', '₹10', '₹15', '₹20'],
    correctIndex: 0,
    category: 'Brain Teasers',
    explanation: 'At ₹5 for the ball, the bat is ₹105, making the total ₹110.',
    sourceName: 'Logic puzzle',
    sourceUrl: null,
  },
  {
    question: 'If 5 machines make 5 parts in 5 minutes, how long do 100 identical machines take to make 100 parts?',
    options: ['5 minutes', '20 minutes', '100 minutes', '500 minutes'],
    correctIndex: 0,
    category: 'Brain Teasers',
    explanation: 'Each machine makes one part in five minutes, so 100 machines make 100 parts in five minutes.',
    sourceName: 'Logic puzzle',
    sourceUrl: null,
  },
  {
    question: 'What number comes next in this sequence: 2, 4, 8, 16, …?',
    options: ['18', '24', '30', '32'],
    correctIndex: 3,
    category: 'Brain Teasers',
    explanation: 'Each number doubles, so the next number is 32.',
    sourceName: 'Logic puzzle',
    sourceUrl: null,
  },
]

const isTechQuestion = (question: Pick<PreparedQuestion, 'category'>): boolean =>
  question.category === 'Software & Programming' ||
  question.category === 'AI & Technology' ||
  question.category === 'India & ISRO'

let refreshInFlight: Promise<number> | null = null

const decodeHtml = (value: string): string => {
  const decoder = document.createElement('textarea')
  decoder.innerHTML = value
  return decoder.value.trim()
}

const fingerprint = (question: string): string =>
  question.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim()

const shuffle = <T,>(values: T[]): T[] => {
  const result = [...values]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
  }
  return result
}

const validateResponse = (value: unknown): OpenTriviaResponse => {
  if (!value || typeof value !== 'object') throw new Error('Invalid trivia response.')
  const response = value as Partial<OpenTriviaResponse>
  if (response.response_code !== 0 || !Array.isArray(response.results)) {
    throw new Error(`Open Trivia DB returned response code ${String(response.response_code)}.`)
  }
  const valid = response.results.filter((item): item is OpenTriviaQuestion =>
    !!item && item.type === 'multiple' && typeof item.category === 'string' &&
    typeof item.question === 'string' && typeof item.correct_answer === 'string' &&
    Array.isArray(item.incorrect_answers) && item.incorrect_answers.length === 3 &&
    item.incorrect_answers.every(answer => typeof answer === 'string'),
  )
  if (valid.length === 0) throw new Error('Open Trivia DB returned no usable questions.')
  return { response_code: 0, results: valid }
}

const prepareApiQuestion = (item: OpenTriviaQuestion): PreparedQuestion => {
  const correct = decodeHtml(item.correct_answer)
  const options = shuffle([correct, ...item.incorrect_answers.map(decodeHtml)])
  return {
    question: decodeHtml(item.question),
    options,
    correctIndex: options.indexOf(correct),
    category: CATEGORY_NAMES[item.category] ?? decodeHtml(item.category),
    explanation: null,
    sourceName: 'Open Trivia DB',
    sourceUrl: 'https://opentdb.com/',
  }
}

const storeQuestions = async (questions: PreparedQuestion[]): Promise<number> => {
  const fetchedAt = new Date().toISOString()
  return appDb.transaction('rw', appDb.quizQuestions, async () => {
    const existing = new Set(await appDb.quizQuestions.orderBy('fingerprint').keys())
    let inserted = 0
    for (const question of questions) {
      const key = fingerprint(question.question)
      if (!key || existing.has(key)) continue
      await appDb.quizQuestions.add({ ...question, fingerprint: key, fetchedAt, shownAt: '' })
      existing.add(key)
      inserted += 1
    }
    return inserted
  })
}

const seedVerifiedQuestions = async (): Promise<void> => {
  const missing = verifiedFallbackQuestions.filter(question =>
    question.question.trim() && isTechQuestion(question),
  )
  await storeQuestions(missing)
}

const readSettingNumber = async (key: string): Promise<number | null> => {
  const entry = await appDb.settings.get(key)
  if (!entry) return null
  const parsed = Number(entry.value)
  return Number.isFinite(parsed) ? parsed : null
}

const fetchAndStoreBatch = async (): Promise<number> => {
  const now = Date.now()
  const lastAttempt = await readSettingNumber(LAST_API_ATTEMPT_KEY)
  if (lastAttempt !== null && now - lastAttempt < API_COOLDOWN_MS) return 0

  const offset = (await readSettingNumber(CATEGORY_OFFSET_KEY) ?? 0) % CATEGORY_IDS.length
  const categoryId = CATEGORY_IDS[offset]
  await appDb.settings.put({ key: LAST_API_ATTEMPT_KEY, value: String(now) })
  await appDb.settings.put({ key: CATEGORY_OFFSET_KEY, value: String((offset + 1) % CATEGORY_IDS.length) })

  const response = await fetch(`${API_URL}${categoryId}`, { signal: AbortSignal.timeout(12_000) })
  if (!response.ok) throw new Error(`Open Trivia DB request failed (${response.status}).`)
  const payload = validateResponse(await response.json())
  const questions = payload.results.map(prepareApiQuestion)
  return storeQuestions(questions)
}

export const refreshQuizQuestionCache = async (): Promise<void> => {
  if (refreshInFlight) {
    await refreshInFlight
    return
  }
  refreshInFlight = fetchAndStoreBatch()
  try {
    await refreshInFlight
  } catch {
    // Cached and verified local questions remain available while offline or on API failure.
  } finally {
    refreshInFlight = null
  }
}

const getNextCachedQuestion = async (): Promise<QuizQuestionRecord | undefined> => {
  return appDb.transaction('rw', appDb.quizQuestions, async () => {
    const questions = (await appDb.quizQuestions.where('shownAt').equals('').toArray())
      .filter(isTechQuestion)
      .sort((left, right) => left.fetchedAt.localeCompare(right.fetchedAt))
    const next = questions[0]
    if (!next || next.id === undefined) return undefined
    const shownAt = new Date().toISOString()
    await appDb.quizQuestions.update(next.id, { shownAt })
    return { ...next, shownAt }
  })
}

export const getNextQuizQuestion = async (): Promise<QuizQuestionRecord> => {
  await seedVerifiedQuestions()
  const unshownQuestions = await appDb.quizQuestions.where('shownAt').equals('').toArray()
  const unshownCount = unshownQuestions.filter(isTechQuestion).length
  if (unshownCount === 0) await refreshQuizQuestionCache()
  else if (unshownCount < LOW_CACHE_MARK) void refreshQuizQuestionCache()
  const question = await getNextCachedQuestion()
  if (!question) throw new Error('No quiz questions are available.')
  return question
}

export const warmQuizQuestionCache = async (): Promise<void> => {
  await seedVerifiedQuestions()
  const lastAttempt = await readSettingNumber(LAST_API_ATTEMPT_KEY)
  if (lastAttempt === null || Date.now() - lastAttempt >= API_COOLDOWN_MS) {
    void refreshQuizQuestionCache()
  }
}
