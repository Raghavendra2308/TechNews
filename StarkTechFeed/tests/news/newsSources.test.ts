import { describe, expect, it } from 'vitest'
import {
  blockedNewsSources,
  fetchableNewsSources,
  selectScheduledNewsSources,
} from '../../src/shared/constants/newsSources'

describe('scheduled news source selection', () => {
  it('includes server-worker feeds by default alongside browser feeds', () => {
    const sources = selectScheduledNewsSources()
    const names = sources.map((source) => source.name)

    expect(names).toContain('Hacker News')
    expect(names).toContain('Ars Technica')
  })

  it('respects separate browser and server source selections', () => {
    const browserSource = fetchableNewsSources[0]
    const serverSource = blockedNewsSources[0]
    if (!browserSource || !serverSource) throw new Error('Test sources are missing.')

    expect(
      selectScheduledNewsSources(
        [browserSource.name],
        [serverSource.name],
      ).map((source) => source.name),
    ).toEqual([browserSource.name, serverSource.name])
  })

  it('rejects source names from the wrong source group', () => {
    const serverSource = blockedNewsSources[0]
    if (!serverSource) throw new Error('Test source is missing.')

    expect(() => selectScheduledNewsSources([serverSource.name], []))
      .toThrow('Enabled browser news sources include an unknown source.')
  })
})
