import type { ReactNode } from 'react'

export type WeatherAnimationKind =
  | 'cloudy' | 'rain' | 'drizzle' | 'sunny' | 'partly-cloudy' | 'thunderstorm' | 'snow' | 'fog'

function Particles({ className, count = 16 }: { className: string; count?: number }) {
  return <span className={className} aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} />)}</span>
}

function CloudLayers({ dark = false }: { dark?: boolean }) {
  return <span className={`weather-art-clouds${dark ? ' is-dark' : ''}`} aria-hidden="true"><i /><i /><i /></span>
}

function WeatherArt({ children }: { children: ReactNode }) {
  return <div className="weather-art" aria-hidden="true">{children}</div>
}

export function CloudyAnimation() { return <WeatherArt><CloudLayers /></WeatherArt> }
export function RainAnimation() { return <WeatherArt><CloudLayers dark /><Particles className="weather-art-rain" count={24} /></WeatherArt> }
export function DrizzleAnimation() { return <WeatherArt><CloudLayers /><Particles className="weather-art-drizzle" count={22} /></WeatherArt> }
export function SunnyAnimation() { return <WeatherArt><span className="weather-art-sun"><i /></span></WeatherArt> }
export function PartlyCloudyAnimation() { return <WeatherArt><span className="weather-art-sun"><i /></span><CloudLayers /></WeatherArt> }
export function ThunderstormAnimation() { return <WeatherArt><CloudLayers dark /><Particles className="weather-art-rain" count={25} /><i className="weather-art-lightning" /></WeatherArt> }
export function SnowAnimation() { return <WeatherArt><CloudLayers /><Particles className="weather-art-snow" count={22} /></WeatherArt> }
export function FogAnimation() { return <WeatherArt><span className="weather-art-fog"><i /><i /><i /></span></WeatherArt> }

export function getWeatherAnimationKind(code: number): WeatherAnimationKind {
  if (code === 0) return 'sunny'
  if (code === 1 || code === 2) return 'partly-cloudy'
  if (code === 3) return 'cloudy'
  if (code === 45 || code === 48) return 'fog'
  if (code >= 51 && code <= 57) return 'drizzle'
  if (code >= 61 && code <= 67 || code >= 80 && code <= 82) return 'rain'
  if (code >= 71 && code <= 77 || code === 85 || code === 86) return 'snow'
  if (code >= 95 && code <= 99) return 'thunderstorm'
  return 'cloudy'
}

export function WeatherAnimation({ kind }: { kind: WeatherAnimationKind }) {
  const animation = {
    cloudy: <CloudyAnimation />,
    rain: <RainAnimation />,
    drizzle: <DrizzleAnimation />,
    sunny: <SunnyAnimation />,
    'partly-cloudy': <PartlyCloudyAnimation />,
    thunderstorm: <ThunderstormAnimation />,
    snow: <SnowAnimation />,
    fog: <FogAnimation />,
  }[kind]
  return <div className="weather-art-transition" key={kind}>{animation}</div>
}
