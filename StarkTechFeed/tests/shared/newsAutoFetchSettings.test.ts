import { describe, expect, it } from 'vitest'
import { parseNewsAutoFetchEnabled } from '../../src/shared/firebase/newsAutoFetchSettings'

describe('news automatic-fetch setting', () => {
  it('defaults to enabled when no setting has been created', () => {
    expect(parseNewsAutoFetchEnabled(null)).toBe(true)
  })

  it.each([true, false])('parses enabled=%s', (enabled) => {
    expect(parseNewsAutoFetchEnabled({ value: enabled })).toBe(enabled)
  })

  it('rejects malformed values rather than silently enabling ingestion', () => {
    expect(() => parseNewsAutoFetchEnabled({ value: 'false' })).toThrow(
      'Automatic news fetch setting is invalid.',
    )
  })
})
