import { useCallback, useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { useNow } from '../../../shared/hooks/useNow'

const LOCATION_KEY = 'starktechfeed.location.v1'

type Loc =
  | { status: 'loading' }
  | { status: 'ready'; city: string; source: 'device' | 'manual'; lat?: number; lon?: number }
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
    const p = JSON.parse(raw) as { city?: unknown; source?: unknown }
    if (typeof p.city !== 'string' || (p.source !== 'device' && p.source !== 'manual'))
      return { status: 'loading' }
    return { status: 'ready', city: p.city.trim(), source: p.source }
  } catch { return { status: 'loading' } }
}
const saveLoc = (city: string, source: 'device' | 'manual') =>
  localStorage.setItem(LOCATION_KEY, JSON.stringify({ city, source }))

export function DashboardHeader({
  onWeatherChange,
  onLocationChange,
  onLocationPickerReady,
}: DashboardHeaderProps) {
  const now = useNow()
  const [fs, setFs] = useState(() => !!document.fullscreenElement)
  const [loc, setLoc] = useState<Loc>(readLoc)
  const [weather, setWeather] = useState<DashboardWeather>({ status: 'loading' })
  const reqId = useRef(0)

  useEffect(() => {
    onWeatherChange(weather)
  }, [onWeatherChange, weather])

  useEffect(() => {
    onLocationChange(loc.status === 'ready' ? loc.city : '')
  }, [loc, onLocationChange])

  /* Fullscreen listener */
  useEffect(() => {
    const h = () => setFs(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', h)
    return () => document.removeEventListener('fullscreenchange', h)
  }, [])

  /* Geolocation */
  const geoLocate = useCallback(() => {
    const id = ++reqId.current
    const ok = () => id === reqId.current
    if (!window.isSecureContext || !navigator.geolocation) {
      setLoc({ status: 'error', message: 'Unavailable' }); return
    }
    setLoc({ status: 'loading' })
    navigator.geolocation.getCurrentPosition(
      pos => {
        if (!ok()) return
        const q = new URLSearchParams({
          format:'jsonv2', lat: String(pos.coords.latitude),
          lon: String(pos.coords.longitude), zoom:'10', addressdetails:'1',
        })
        fetch(`https://nominatim.openstreetmap.org/reverse?${q}`, { headers:{'Accept-Language':navigator.language} })
          .then(r => r.json())
          .then((d: { address?: Record<string,unknown> }) => {
            if (!ok()) return
            const a = d.address ?? {}
            const city = ['city','town','village','municipality','county']
              .map(k => a[k]).find((v): v is string => typeof v === 'string' && !!v.trim())?.trim()
            const state = typeof a.state === 'string' ? a.state.trim() : ''
            const label = city && state && city.toLowerCase() !== state.toLowerCase()
              ? `${city}, ${state}` : city || state
            if (!label) { setLoc({ status:'error', message:'Not found' }); return }
            saveLoc(label, 'device')
            setLoc({
              status: 'ready',
              city: label,
              source: 'device',
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
            })
          })
          .catch(() => { if (ok()) setLoc({ status:'error', message:'Failed' }) })
      },
      () => { if (ok()) setLoc({ status:'error', message:'Denied' }) },
      { enableHighAccuracy:false, timeout:12_000 },
    )
  }, [])

  useEffect(() => {
    if (loc.status !== 'loading') return
    const t = setTimeout(geoLocate, 0)
    return () => clearTimeout(t)
  }, [loc.status, geoLocate])

  const pickCity = useCallback(() => {
    const cur = loc.status === 'ready' ? loc.city : ''
    const entered = prompt('Enter city (blank = auto-detect)', cur)
    if (entered === null) return
    const city = entered.trim()
    if (!city) { geoLocate(); return }
    const id = ++reqId.current
    setLoc({ status: 'loading' })
    const q = new URLSearchParams({ name: city, count: '1', language: 'en', format: 'json' })
    fetch(`https://geocoding-api.open-meteo.com/v1/search?${q}`)
      .then((response) => response.json())
      .then((payload: unknown) => {
        if (id !== reqId.current) return
        const parsed = geocodingResponseSchema.safeParse(payload)
        const result = parsed.success ? parsed.data.results?.[0] : undefined
        if (!result) {
          setLoc({ status: 'error', message: 'City not found' })
          return
        }
        saveLoc(result.name, 'manual')
        setLoc({
          status: 'ready',
          city: result.name,
          source: 'manual',
          lat: result.latitude,
          lon: result.longitude,
        })
      })
      .catch(() => {
        if (id === reqId.current) setLoc({ status: 'error', message: 'Location failed' })
      })
  }, [loc, geoLocate])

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
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen().catch(() => {})
  }

  const dateStr = new Intl.DateTimeFormat('en-IN', {
    weekday:'short', day:'2-digit', month:'short', year:'numeric',
  }).format(now)

  return (
    <header className="dashboard-header">
      <div className="dashboard-header-brand">
        <a href="/" aria-label="StarKTechFeed">
          <img src="/techfeed-logo.svg" alt="TechFeed"
            className="dashboard-brand-logo" />
        </a>
      </div>

      <div className="dashboard-header-controls">
        <div className="dashboard-header-pill dashboard-date-pill">
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={1.5}
            className="h-[1em] w-[1em] text-accent" aria-hidden="true">
            <rect x="1" y="2" width="16" height="14" rx="2"/>
            <path d="M12 1v3M6 1v3M1 7h16"/>
          </svg>
          <time dateTime={now.toISOString()} title={dateStr}>{dateStr}</time>
        </div>

        <button type="button" onClick={toggleFs}
          aria-label={fs ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="dashboard-header-fullscreen">
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={1.6}
            className="h-5 w-5" aria-hidden="true">
            {fs
              ? <path d="M7 2v5H2M11 2v5h5M16 11h-5v5M7 16v-5H2"/>
              : <path d="M2 7V2h5M11 2h5v5M16 11v5h-5M7 16H2v-5"/>}
          </svg>
        </button>
      </div>
    </header>
  )
}
