import { z } from 'zod'

export type LocationCountry = {
  name: string
  code: string
}

export type ResolvedLocation = {
  city: string
  state: string
  country: string
  countryCode: string
  latitude: number
  longitude: number
}

const apiResponseSchema = z.object({
  error: z.boolean(),
  msg: z.string().optional(),
})

const countriesResponseSchema = apiResponseSchema.extend({
  data: z.array(z.object({
    name: z.string().min(1),
    Iso2: z.string().length(2),
  })),
})

const statesResponseSchema = apiResponseSchema.extend({
  data: z.object({
    states: z.array(z.object({ name: z.string().min(1) })),
  }),
})

const citiesResponseSchema = apiResponseSchema.extend({
  data: z.array(z.string().min(1)),
})

const geocodingResponseSchema = z.object({
  results: z.array(z.object({
    name: z.string(),
    latitude: z.number(),
    longitude: z.number(),
    country_code: z.string().optional(),
    admin1: z.string().optional(),
    admin2: z.string().optional(),
    admin3: z.string().optional(),
  })).optional(),
})

type GeocodingResult = NonNullable<
  z.infer<typeof geocodingResponseSchema>['results']
>[number]

let countriesCache: LocationCountry[] | null = null
const statesCache = new Map<string, string[]>()
const citiesCache = new Map<string, string[]>()

const fetchJson = async (
  url: string,
  signal?: AbortSignal,
): Promise<unknown> => {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`Location service returned HTTP ${response.status}.`)
  }
  return response.json() as Promise<unknown>
}

const readApiError = (
  payload: unknown,
  message: string,
): string | null => {
  const parsed = apiResponseSchema.safeParse(payload)
  if (!parsed.success) throw new Error(message)
  return parsed.data.error ? parsed.data.msg ?? message : null
}

export const fetchLocationCountries = async (
  signal?: AbortSignal,
): Promise<LocationCountry[]> => {
  if (countriesCache) return countriesCache

  const payload = await fetchJson(
    'https://countriesnow.space/api/v0.1/countries/iso',
    signal,
  )
  const apiError = readApiError(payload, 'Could not load the country list.')
  if (apiError) throw new Error(apiError)
  const parsed = countriesResponseSchema.safeParse(payload)
  if (!parsed.success) throw new Error('The country list response was invalid.')

  countriesCache = parsed.data.data
    .map(({ name, Iso2 }) => ({ name, code: Iso2.toUpperCase() }))
    .sort((left, right) => left.name.localeCompare(right.name))
  return countriesCache
}

export const fetchLocationStates = async (
  country: string,
  signal?: AbortSignal,
): Promise<string[]> => {
  const cacheKey = country.toLowerCase()
  const cached = statesCache.get(cacheKey)
  if (cached) return cached

  const query = new URLSearchParams({ country })
  const payload = await fetchJson(
    `https://countriesnow.space/api/v0.1/countries/states/q?${query}`,
    signal,
  )
  const apiError = readApiError(payload, 'Could not load the state list.')
  if (apiError) throw new Error(apiError)
  const parsed = statesResponseSchema.safeParse(payload)
  if (!parsed.success) throw new Error('The state list response was invalid.')

  const states = parsed.data.data.states
    .map(({ name }) => name)
    .sort((left, right) => left.localeCompare(right))
  statesCache.set(cacheKey, states)
  return states
}

export const fetchLocationCities = async (
  country: string,
  state: string | null,
  signal?: AbortSignal,
): Promise<string[]> => {
  const cacheKey = `${country.toLowerCase()}|${state?.toLowerCase() ?? ''}`
  const cached = citiesCache.get(cacheKey)
  if (cached) return cached

  const query = new URLSearchParams({ country })
  const endpoint = state
    ? 'countries/state/cities/q'
    : 'countries/cities/q'
  if (state) query.set('state', state)
  const payload = await fetchJson(
    `https://countriesnow.space/api/v0.1/${endpoint}?${query}`,
    signal,
  )
  const apiError = readApiError(payload, 'Could not load the city list.')
  if (apiError) throw new Error(apiError)
  const parsed = citiesResponseSchema.safeParse(payload)
  if (!parsed.success) throw new Error('The city list response was invalid.')

  const cities = [...new Set(parsed.data.data)]
    .sort((left, right) => left.localeCompare(right))
  citiesCache.set(cacheKey, cities)
  return cities
}

const normalizeLocationName = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

export const resolveLocationCoordinates = async (
  city: string,
  state: string,
  country: string,
  countryCode: string,
  signal?: AbortSignal,
): Promise<ResolvedLocation> => {
  const expectedState = normalizeLocationName(state)
  const expectedCountryCode = countryCode.toUpperCase()
  const search = async (name: string) => {
    const query = new URLSearchParams({
      name,
      count: '100',
      language: 'en',
      format: 'json',
      countryCode: expectedCountryCode,
    })
    const payload = await fetchJson(
      `https://geocoding-api.open-meteo.com/v1/search?${query}`,
      signal,
    )
    const parsed = geocodingResponseSchema.safeParse(payload)
    return parsed.success ? parsed.data.results ?? [] : []
  }
  const matchesLocation = (candidate: GeocodingResult) =>
    candidate.country_code?.toUpperCase() === expectedCountryCode &&
    (!expectedState ||
      normalizeLocationName(candidate.admin1 ?? '') === expectedState)

  const results = await search(city)
  let result = results.find((candidate) =>
    normalizeLocationName(candidate.name) === normalizeLocationName(city) &&
    matchesLocation(candidate),
  )

  if (!result) {
    const aliasResult = results.find((candidate) =>
      normalizeLocationName(candidate.name).startsWith(
        `${normalizeLocationName(city)} `,
      ) &&
      matchesLocation(candidate) &&
      (candidate.admin3 || candidate.admin2),
    )
    const cityAlias = aliasResult?.admin3 ?? aliasResult?.admin2

    if (cityAlias) {
      result = (await search(cityAlias)).find((candidate) =>
        normalizeLocationName(candidate.name) ===
          normalizeLocationName(cityAlias) &&
        matchesLocation(candidate) &&
        [candidate.admin2, candidate.admin3]
          .filter((admin): admin is string => !!admin)
          .some((admin) =>
            normalizeLocationName(admin) ===
            normalizeLocationName(cityAlias)),
      )
    }
  }

  if (!result) {
    throw new Error(
      'Could not match that city to the selected state and country. Choose another city.',
    )
  }

  return {
    city,
    state,
    country,
    countryCode: expectedCountryCode,
    latitude: result.latitude,
    longitude: result.longitude,
  }
}
