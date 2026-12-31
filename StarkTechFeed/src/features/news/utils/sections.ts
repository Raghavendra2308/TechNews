import {
  getTechnologyRelevanceScore,
  isTechRelatedCategory,
  isTechnologyNews,
} from './categorization'
import {
  groupNewsEventsWithMembers,
  rankNewsEventsByRecencyAndCoverage,
  type NewsArticleCandidate,
  type NewsEventCoverage,
} from './deduplication'
import { getStartOfLocalDay } from '../../../shared/utils/time'
import { TRENDING_MIN_SOURCE_COVERAGE } from '../../../shared/constants/appConfig'

const NEWS_LOOKBACK_DAYS = 3

export interface NewsDateWindow {
  todayStart: Date
  recentStart: Date
  now: Date
}

export const getNewsDateWindow = (now: Date = new Date()): NewsDateWindow => {
  const todayStart = getStartOfLocalDay(now)
  return {
    todayStart,
    recentStart: new Date(
      todayStart.getTime() - NEWS_LOOKBACK_DAYS * 24 * 60 * 60 * 1_000,
    ),
    now: new Date(now.getTime()),
  }
}

const compareByPublicationDate = (
  left: NewsArticleCandidate,
  right: NewsArticleCandidate,
): number =>
  right.publishedAt.getTime() - left.publishedAt.getTime() ||
  (typeof left.id === 'number' && typeof right.id === 'number'
    ? right.id - left.id
    : String(right.id).localeCompare(String(left.id)))

export interface NewsSections<T extends NewsArticleCandidate> {
  latestArticles: T[]
  featuredArticles: T[]
  trending: Array<NewsEventCoverage<T>>
}

export const selectNewsSections = <T extends NewsArticleCandidate>(
  articles: T[],
  dateWindow: NewsDateWindow,
): NewsSections<T> => {
  const eligible = articles.filter(({ publishedAt }) => {
    const time = publishedAt.getTime()
    return (
      Number.isFinite(time) &&
      time >= dateWindow.recentStart.getTime() &&
      time <= dateWindow.now.getTime()
    )
  })

  const eventGroups = groupNewsEventsWithMembers(eligible)
  const featuredGroups = groupNewsEventsWithMembers(
    eligible.filter(({ title, description, category }) => {
      if (!description?.trim()) return false
      return (
        isTechnologyNews(title, description) ||
        (category != null && isTechRelatedCategory(category))
      )
    }),
  )

  const latestGroups = eventGroups.flatMap((group) => {
    const todayArticles = group.members
      .filter(
        ({ publishedAt }) =>
          publishedAt.getTime() >= dateWindow.todayStart.getTime() &&
          publishedAt.getTime() <= dateWindow.now.getTime(),
      )
      .sort(compareByPublicationDate)
    const latestArticle = todayArticles[0]
    return latestArticle ? [latestArticle] : []
  })
  latestGroups.sort(compareByPublicationDate)

  const trending = rankNewsEventsByRecencyAndCoverage(
    eventGroups.filter(
      (group) => group.sourceCoverage >= TRENDING_MIN_SOURCE_COVERAGE,
    ),
    dateWindow.now,
    5,
  )

  const featuredArticles = featuredGroups
    .map((event) => {
      const ageHours =
        Math.max(
          0,
          dateWindow.now.getTime() -
            (event.latestPublishedAt ?? event.article.publishedAt).getTime(),
        ) / 3_600_000
      const recencyScore = Math.exp(-ageHours / 72)
      const coverageScore = Math.min(
        Math.log2(Math.max(1, event.sourceCoverage)) / Math.log2(5),
        1,
      )
      const relevanceScore = getTechnologyRelevanceScore(
        event.article.title,
        event.article.description,
      )
      return {
        event,
        score:
          relevanceScore * 0.5 + recencyScore * 0.3 + coverageScore * 0.2,
      }
    })
    .sort(
      (left, right) =>
        (right.event.latestPublishedAt?.getTime() ??
          right.event.article.publishedAt.getTime()) -
          (left.event.latestPublishedAt?.getTime() ??
            left.event.article.publishedAt.getTime()) ||
        right.score - left.score ||
        compareByPublicationDate(left.event.article, right.event.article),
    )
    .map(({ event }) => event.article)

  return {
    latestArticles: latestGroups,
    featuredArticles,
    trending,
  }
}
