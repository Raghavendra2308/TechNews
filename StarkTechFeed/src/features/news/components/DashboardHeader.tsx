import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { z } from 'zod'
import { WeatherLocationPicker } from './WeatherLocationPicker'
import type { ResolvedLocation } from '../services/locationCatalog'

const LOCATION_KEY = 'starktechfeed.location.v1'

type ReadyLocation = {
  city: string
  label: string
  source: 'device' | 'manual'
  lat?: number
  lon?: number
  state?: string
  country?: string
  countryCode?: string
}

type Loc =
  | { status: 'loading' }
  | ({ status: 'ready' } & ReadyLocation)
  | { status: 'error'; message: string }

export type DashboardWeather =
  | { status: 'loading' }
  | {
      status: 'ready'
      temperature: number
      apparentTemperature: number
      humidity: number
      windSpeed: number
      high: number
      low: number
      code: number
    }
  | { status: 'error' }

const weatherResponseSchema = z.object({
  current: z.object({
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    relative_humidity_2m: z.number(),
    wind_speed_10m: z.number(),
    weather_code: z.number(),
  }),
  daily: z.object({
    temperature_2m_max: z.array(z.number()).min(1),
    temperature_2m_min: z.array(z.number()).min(1),
  }),
})

const geocodingResponseSchema = z.object({
  results: z.array(z.object({
    name: z.string(),
    latitude: z.number(),
    longitude: z.number(),
  })).optional(),
})

export const getWeatherLabel = (code: number): string => {
  if (code === 0) return 'Clear'
  if (code <= 3) return 'Cloudy'
  if (code <= 48) return 'Fog'
  if (code <= 67) return 'Rain'
  if (code <= 77) return 'Snow'
  if (code <= 82) return 'Showers'
  if (code <= 99) return 'Storm'
  return 'Weather'
}

type DashboardHeaderProps = {
  onWeatherChange: (weather: DashboardWeather) => void
  onLocationChange: (location: string) => void
  onLocationPickerReady: (picker: (() => void) | null) => void
}

const readLoc = (): Loc => {
  try {
    const raw = localStorage.getItem(LOCATION_KEY)
    if (!raw) return { status: 'loading' }
    const p = JSON.parse(raw) as Record<string, unknown>
    if (
      typeof p.city !== 'string' ||
      (p.source !== 'device' && p.source !== 'manual')
    ) {
      return { status: 'loading' }
    }
    return {
      status: 'ready',
      city: p.city.trim(),
      label: typeof p.label === 'string' ? p.label : p.city.trim(),
      source: p.source,
      lat: typeof p.lat === 'number' && Number.isFinite(p.lat) ? p.lat : undefined,
      lon: typeof p.lon === 'number' && Number.isFinite(p.lon) ? p.lon : undefined,
      state: typeof p.state === 'string' ? p.state : undefined,
      country: typeof p.country === 'string' ? p.country : undefined,
      countryCode: typeof p.countryCode === 'string' ? p.countryCode : undefined,
    }
  } catch { return { status: 'loading' } }
}

const saveLoc = (location: ReadyLocation) =>
  localStorage.setItem(LOCATION_KEY, JSON.stringify(location))

const TV_BROWSER_USER_AGENT =
  /Tizen|webOS|Web0S|NetCast|SMART-TV|SmartTV|Android[^)]*TV|BRAVIA|AFT[A-Z0-9]+|HbbTV|Viera|Roku|VIDAA|Opera TV/i

export function DashboardHeader({
  onWeatherChange,
  onLocationChange,
  onLocationPickerReady,
}: DashboardHeaderProps) {
  const [fs, setFs] = useState(() =>
    !!document.fullscreenElement ||
    document.documentElement.classList.contains('tv-pseudo-fullscreen'),
  )
  const [loc, setLoc] = useState<Loc>(readLoc)
  const [weather, setWeather] = useState<DashboardWeather>({ status: 'loading' })
  const [locationPickerOpen, setLocationPickerOpen] = useState(false)
  const reqId = useRef(0)

  useEffect(() => {
    if (!TV_BROWSER_USER_AGENT.test(navigator.userAgent)) return

    document.documentElement.classList.add('tv-browser')
    return () => document.documentElement.classList.remove('tv-browser')
  }, [])

  useEffect(() => {
    onWeatherChange(weather)
  }, [onWeatherChange, weather])

  useEffect(() => {
    onLocationChange(loc.status === 'ready' ? loc.label : '')
  }, [loc, onLocationChange])

  /* Fullscreen listener */
  useEffect(() => {
    const h = () => {
      const isFullscreen = !!document.fullscreenElement
      if (!isFullscreen) document.documentElement.classList.remove('tv-pseudo-fullscreen')
      setFs(isFullscreen)
    }
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  /* Geolocation */
  const geoLocate = useCallback((onSuccess?: () => void) => {
    const id = ++reqId.current
    const ok = () => id === reqId.current
    if (!window.isSecureContext || !navigator.geolocation) {
      setLoc({
        status: 'error',
        message: 'Current location is unavailable in this browser.',
      })
      return
    }
    setLoc({ status: 'loading' })
    navigator.geolocation.getCurrentPosition(
      pos => {
        if (!ok()) return
        const q = new URLSearchParams({
          format:'jsonv2', lat: String(pos.coords.latitude),
          lon: String(pos.coords.longitude), zoom:'10', addressdetails:'1',
        })
        fetch(`https://nominatim.openstreetmap.org/reverse?${q}`, {
          headers: { 'Accept-Language': navigator.language },
        })
          .then((response) => {
            if (!response.ok) throw new Error('Current location lookup failed.')
            return response.json()
          })
          .then((d: { address?: Record<string,unknown> }) => {
            if (!ok()) return
            const a = d.address ?? {}
            const city = ['city', 'town', 'village', 'municipality', 'county']
              .map(k => a[k]).find((v): v is string => typeof v === 'string' && !!v.trim())?.trim()
            const state = typeof a.state === 'string' ? a.state.trim() : ''
            const country = typeof a.country === 'string' ? a.country.trim() : ''
            const countryCode = typeof a.country_code === 'string'
              ? a.country_code.toUpperCase()
              : ''
            const parts = [city, state, country].filter(
              (part, index, values) =>
                !!part && values.findIndex(
                  (candidate) =>
                    candidate?.toLowerCase() === part.toLowerCase(),
                ) === index,
            )
            const label = parts.join(', ')
            if (!label) {
              setLoc({
                status: 'error',
                message: 'Could not identify a city for your current location.',
              })
              return
            }
            const nextLocation: ReadyLocation = {
              city: city ?? state ?? country,
              label,
              source: 'device',
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
              state,
              country,
              countryCode,
            }
            saveLoc(nextLocation)
            setLoc({
              status: 'ready',
              ...nextLocation,
            })
            onSuccess?.()
          })
          .catch((error: unknown) => {
            if (ok()) {
              setLoc({
                status: 'error',
                message: error instanceof Error
                  ? error.message
                  : 'Current location lookup failed.',
              })
            }
          })
      },
      () => {
        if (ok()) {
          setLoc({
            status: 'error',
            message: 'Location permission was denied. Choose a city from the lists instead.',
          })
        }
      },
      { enableHighAccuracy:false, timeout:12_000 },
    )
  }, [])

  useEffect(() => {
    if (loc.status !== 'loading') return
    const t = setTimeout(geoLocate, 0)
    return () => clearTimeout(t)
  }, [loc.status, geoLocate])

  const pickCity = useCallback(() => setLocationPickerOpen(true), [])

  const selectLocation = useCallback((location: ResolvedLocation) => {
    reqId.current += 1
    const label = [location.city, location.state, location.country]
      .filter((part, index, values) =>
        values.findIndex(
          (candidate) =>
            candidate.toLowerCase() === part.toLowerCase(),
        ) === index,
      )
      .join(', ')
    const nextLocation: ReadyLocation = {
      city: location.city,
      label,
      source: 'manual',
      lat: location.latitude,
      lon: location.longitude,
      state: location.state,
      country: location.country,
      countryCode: location.countryCode,
    }
    saveLoc(nextLocation)
    setLoc({ status: 'ready', ...nextLocation })
    setLocationPickerOpen(false)
  }, [])

  useEffect(() => {
    onLocationPickerReady(pickCity)
    return () => onLocationPickerReady(null)
  }, [onLocationPickerReady, pickCity])

  useEffect(() => {
    if (loc.status !== 'ready') return
    let active = true
    let interval: number | undefined

    const fetchWeather = async (lat: number, lon: number) => {
      setWeather({ status: 'loading' })
      try {
        const q = new URLSearchParams({
          latitude: String(lat),
          longitude: String(lon),
          current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code',
          daily: 'temperature_2m_max,temperature_2m_min',
          forecast_days: '1',
          timezone: 'auto',
        })
        const response = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)
        if (!response.ok) throw new Error('Weather request failed')
        const parsed = weatherResponseSchema.safeParse(await response.json())
        if (!parsed.success || !active) throw new Error('Invalid weather response')
        setWeather({
          status: 'ready',
          temperature: parsed.data.current.temperature_2m,
          apparentTemperature: parsed.data.current.apparent_temperature,
          humidity: parsed.data.current.relative_humidity_2m,
          windSpeed: parsed.data.current.wind_speed_10m,
          high: parsed.data.daily.temperature_2m_max[0],
          low: parsed.data.daily.temperature_2m_min[0],
          code: parsed.data.current.weather_code,
        })
      } catch {
        if (active) setWeather({ status: 'error' })
      }
    }

    const resolveAndFetch = async () => {
      if (typeof loc.lat === 'number' && typeof loc.lon === 'number') {
        await fetchWeather(loc.lat, loc.lon)
        return
      }
      try {
        const q = new URLSearchParams({
          name: loc.city,
          count: '1',
          language: 'en',
          format: 'json',
        })
        const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`)
        const parsed = geocodingResponseSchema.safeParse(await response.json())
        const result = parsed.success ? parsed.data.results?.[0] : undefined
        if (!result) throw new Error('City not found')
        await fetchWeather(result.latitude, result.longitude)
      } catch {
        if (active) setWeather({ status: 'error' })
      }
    }

    void resolveAndFetch()
    interval = window.setInterval(() => void resolveAndFetch(), 30 * 60_000)
    return () => {
      active = false
      if (interval !== undefined) window.clearInterval(interval)
    }
  }, [loc])

  const toggleFs = () => {
    const root = document.documentElement
    const pseudoFullscreen = root.classList.contains('tv-pseudo-fullscreen')
    if (document.fullscreenElement || pseudoFullscreen) {
      root.classList.remove('tv-pseudo-fullscreen')
      setFs(false)
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      return
    }

    root.classList.add('tv-pseudo-fullscreen')
    setFs(true)
    if (typeof root.requestFullscreen === 'function') {
      void root.requestFullscreen().catch(() => {})
    }
  }

  return (
    <>
      <header className="dashboard-header">
        <div className="dashboard-header-brand">
          <a href="/" aria-label="StarKTechFeed">
            <img src="/techfeed-logo.svg" alt="TechFeed"
              className="dashboard-brand-logo" />
          </a>
          <img src="/star-knowledge-logo-official.webp" alt="Star Knowledge"
            className="dashboard-star-knowledge-logo" />
        </div>

        <div className="dashboard-header-controls">
          <button type="button" onClick={toggleFs}
            aria-label={fs ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="dashboard-header-fullscreen fixed right-3 top-3 z-50 sm:right-4 sm:top-4 tv:right-6 tv:top-6">
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={1.6}
              className="h-5 w-5" aria-hidden="true">
              {fs
                ? <path d="M7 2v5H2M11 2v5h5M16 11h-5v5M7 16v-5H2"/>
                : <path d="M2 7V2h5M11 2h5v5M16 11v5h-5M7 16H2v-5"/>}
            </svg>
          </button>
        </div>
      </header>

      {locationPickerOpen && createPortal(
        <WeatherLocationPicker
          initialCountryCode={loc.status === 'ready' ? loc.countryCode : ''}
          initialState={loc.status === 'ready' ? loc.state : ''}
          initialCity={loc.status === 'ready' ? loc.city : ''}
          detectingLocation={loc.status === 'loading'}
          detectionError={loc.status === 'error' ? loc.message : undefined}
          onDetectLocation={() => geoLocate(() => setLocationPickerOpen(false))}
          onClose={() => setLocationPickerOpen(false)}
          onSelect={selectLocation}
        />,
        document.body,
      )}
    </>
  )
}

