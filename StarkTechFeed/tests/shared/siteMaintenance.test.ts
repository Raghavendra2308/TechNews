import { describe, expect, it } from 'vitest'
import { parseSiteMaintenanceState } from '../../src/shared/firebase/siteMaintenanceState'

describe('site maintenance state', () => {
  it('defaults to an available public site when the setting is missing', () => {
    expect(parseSiteMaintenanceState(null)).toEqual({ enabled: false })
  })

  it.each([true, false])('parses enabled=%s', (enabled) => {
    expect(parseSiteMaintenanceState({ enabled })).toEqual({ enabled })
  })

  it('rejects malformed or extra setting fields', () => {
    expect(() => parseSiteMaintenanceState({ enabled: 'true' })).toThrow()
    expect(() =>
      parseSiteMaintenanceState({ enabled: true, message: 'maintenance' }),
    ).toThrow()
  })
})
