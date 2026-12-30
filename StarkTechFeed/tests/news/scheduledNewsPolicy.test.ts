import { describe, expect, it } from 'vitest'
import {
  isScheduledFetchDue,
  parseScheduledRefreshMinutes,
} from '../../src/features/news/services/scheduledNewsPolicy'

describe('scheduled news refresh policy', () => {
  const now = new Date('2026-12-30T12:00:00.000Z')

  it('runs immediately when no prior scheduled run exists', () => {
    expect(isScheduledFetchDue(now, null, 30)).toBe(true)
  })

  it('never runs more often than the 30-minute GitHub schedule', () => {
    const fifteenMinutesAgo = '2026-12-30T11:45:00.000Z'
    const thirtyMinutesAgo = '2026-12-30T11:30:00.000Z'

    expect(isScheduledFetchDue(now, fifteenMinutesAgo, 15)).toBe(false)
    expect(isScheduledFetchDue(now, thirtyMinutesAgo, 15)).toBe(true)
  })

  it('honors longer refresh intervals and forced dispatch', () => {
    const thirtyMinutesAgo = '2026-12-30T11:30:00.000Z'

    expect(isScheduledFetchDue(now, thirtyMinutesAgo, 60)).toBe(false)
    expect(isScheduledFetchDue(now, thirtyMinutesAgo, 60, true)).toBe(true)
  })

  it('rejects invalid previous run timestamps', () => {
    expect(() => isScheduledFetchDue(now, 'not-a-date', 30)).toThrow(
      'saved scheduled news run time is invalid',
    )
  })

  it('uses the 30-minute default for missing or unsupported cadence values', () => {
    expect(parseScheduledRefreshMinutes(undefined)).toBe(30)
    expect(parseScheduledRefreshMinutes(60)).toBe(60)
    expect(parseScheduledRefreshMinutes(5)).toBe(30)
  })
})
