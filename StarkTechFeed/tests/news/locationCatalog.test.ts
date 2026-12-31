import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchLocationCities,
  fetchLocationCountries,
  fetchLocationStates,
  resolveLocationCoordinates,
} from '../../src/features/news/services/locationCatalog'

describe('weather location catalog', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads country, state, and city options, then resolves selected coordinates', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/countries/iso')) {
        return new Response(JSON.stringify({
          error: false,
          data: [{ name: 'India', Iso2: 'IN' }],
        }))
      }
      if (url.pathname.endsWith('/countries/states/q')) {
        return new Response(JSON.stringify({
          error: false,
          data: { states: [{ name: 'Karnataka' }] },
        }))
      }
      if (url.pathname.endsWith('/countries/state/cities/q')) {
        return new Response(JSON.stringify({
          error: false,
          data: ['Mysuru'],
        }))
      }
      return new Response(JSON.stringify({
        results: [{
          name: 'Mysuru',
          latitude: 12.29791,
          longitude: 76.63925,
          country_code: 'IN',
          admin1: 'Karnataka',
        }],
      }))
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchLocationCountries()).resolves.toEqual([
      { name: 'India', code: 'IN' },
    ])
    await expect(fetchLocationStates('India')).resolves.toEqual(['Karnataka'])
    await expect(
      fetchLocationCities('India', 'Karnataka'),
    ).resolves.toEqual(['Mysuru'])
    await expect(
      resolveLocationCoordinates('Mysuru', 'Karnataka', 'India', 'IN'),
    ).resolves.toEqual({
      city: 'Mysuru',
      state: 'Karnataka',
      country: 'India',
      countryCode: 'IN',
      latitude: 12.29791,
      longitude: 76.63925,
    })

    const cityRequest = new URL(String(fetchMock.mock.calls[2]?.[0]))
    expect(cityRequest.searchParams.get('country')).toBe('India')
    expect(cityRequest.searchParams.get('state')).toBe('Karnataka')
    const geocodingRequest = new URL(String(fetchMock.mock.calls[3]?.[0]))
    expect(geocodingRequest.searchParams.get('countryCode')).toBe('IN')
  })

  it('does not resolve a city outside the selected state', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      results: [{
        name: 'Mysuru',
        latitude: 12.29791,
        longitude: 76.63925,
        country_code: 'IN',
        admin1: 'Karnataka',
      }],
    }))))

    await expect(
      resolveLocationCoordinates('Mysuru', 'Maharashtra', 'India', 'IN'),
    ).rejects.toThrow('Could not match that city to the selected state and country')
  })

  it('resolves a catalog city name through its geocoder locality alias', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input))
      if (url.searchParams.get('name') === 'Mysore') {
        return new Response(JSON.stringify({
          results: [{
            name: 'Mysore Airport',
            latitude: 12.3072,
            longitude: 76.6497,
            country_code: 'IN',
            admin1: 'Karnataka',
            admin2: 'Mysuru',
            admin3: 'Mysuru',
          }],
        }))
      }
      return new Response(JSON.stringify({
        results: [{
          name: 'Mysuru',
          latitude: 12.29791,
          longitude: 76.63925,
          country_code: 'IN',
          admin1: 'Karnataka',
          admin2: 'Mysuru',
          admin3: 'Mysuru',
        }],
      }))
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      resolveLocationCoordinates('Mysore', 'Karnataka', 'India', 'IN'),
    ).resolves.toEqual({
      city: 'Mysore',
      state: 'Karnataka',
      country: 'India',
      countryCode: 'IN',
      latitude: 12.29791,
      longitude: 76.63925,
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(new URL(String(fetchMock.mock.calls[1]?.[0])).searchParams.get('name'))
      .toBe('Mysuru')
  })
})
