import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import { getWeatherLabel, type DashboardWeather } from './DashboardHeader'
import { getWeatherAnimationKind, WeatherAnimation } from './WeatherAnimations'
import { useNow } from '../../../shared/hooks/useNow'

type WeatherOverviewCardProps = {
  weather: DashboardWeather
  location: string
  onLocationClick: () => void
}

function WeatherGlyph({ code }: { code: number }) {
  if (code <= 1) {
    return (
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="24" cy="24" r="8" />
        <path d="M24 3v6M24 39v6M3 24h6M39 24h6M9.15 9.15l4.25 4.25M34.6 34.6l4.25 4.25M38.85 9.15l-4.25 4.25M13.4 34.6l-4.25 4.25" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 33h22a8 8 0 0 0 .5-16 12 12 0 0 0-23-1.5A9 9 0 0 0 13 33Z" />
      {code >= 95
        ? <path d="m26 23-5 9h6l-3 8 9-12h-7l3-5" />
        : <path d="m18 37-2 4m11-4-2 4m11-4-2 4" />}
    </svg>
  )
}

export function WeatherOverviewCard({ weather, location, onLocationClick }: WeatherOverviewCardProps) {
  const animationKind = weather.status === 'ready' ? getWeatherAnimationKind(weather.code) : 'cloudy'
  const now = useNow(60_000)
  const [isMobileLayout, setIsMobileLayout] = useState(false)
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
  }).format(now)

  useEffect(() => {
    const mobileLayout = window.matchMedia('(max-width: 760px)')
    const updateLayout = () => setIsMobileLayout(mobileLayout.matches)
    updateLayout()
    mobileLayout.addEventListener('change', updateLayout)
    return () => mobileLayout.removeEventListener('change', updateLayout)
  }, [])

  const weatherCard = (
    <aside className="weather-overview-card" aria-label="Local weather overview">
      <WeatherAnimation kind={animationKind} />
      <header className="weather-overview-header">
        <time className="weather-overview-date" dateTime={now.toISOString()}>{dateLabel}</time>
        <button
          type="button"
          className="weather-overview-location"
          onClick={onLocationClick}
          aria-label={location ? `Change location from ${location}` : 'Set weather location'}
          title="Change weather location"
        >
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
            <path d="M9 17S2 11.5 2 7a7 7 0 1 1 14 0c0 4.5-7 10-7 10Z" />
            <circle cx="9" cy="7" r="2.5" />
          </svg>
          <span>{location || 'Set location'}</span>
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
            <path d="m4 7 5 5 5-5" />
          </svg>
        </button>
      </header>

      {weather.status === 'loading' ? (
        <div className="weather-overview-state" role="status">Getting local conditions…</div>
      ) : weather.status === 'error' ? (
        <div className="weather-overview-state" role="status">
          <strong>Weather unavailable</strong>
          <span>Check your connection, or tap the location to choose another city.</span>
        </div>
      ) : (
        <>
          <div className="weather-overview-current">
            <div className="weather-overview-glyph"><WeatherGlyph code={weather.code} /></div>
            <div className="weather-overview-reading">
              <strong>{Math.round(weather.temperature)}°C</strong>
              <span>{getWeatherLabel(weather.code)}</span>
            </div>
            <div className="weather-overview-feels-like">
              <span>FEELS LIKE</span>
              <strong>{Math.round(weather.apparentTemperature)}°C</strong>
            </div>
          </div>
          <div className="weather-overview-extra">
            <div><span>HIGH / LOW</span><strong>{Math.round(weather.high)}° / {Math.round(weather.low)}°</strong></div>
            <div><span>HUMIDITY</span><strong>{Math.round(weather.humidity)}%</strong></div>
            <div><span>WIND</span><strong>{Math.round(weather.windSpeed)} km/h</strong></div>
          </div>
        </>
      )}
    </aside>
  )

  return (
    <>
      {isMobileLayout ? weatherCard : createPortal(weatherCard, document.body)}
      <span className="weather-overview-layout-spacer" aria-hidden="true" />
    </>
  )
}
