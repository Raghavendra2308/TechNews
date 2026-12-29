import { describe, expect, it } from 'vitest'
import { getWeatherAnimationKind } from '../src/features/news/components/WeatherAnimations'

describe('weather animation API mapping', () => {
  it.each([
    [3, 'cloudy'],
    [61, 'rain'],
    [51, 'drizzle'],
    [0, 'sunny'],
    [2, 'partly-cloudy'],
    [95, 'thunderstorm'],
    [71, 'snow'],
    [45, 'fog'],
  ] as const)('maps weather code %i to %s', (code, expected) => {
    expect(getWeatherAnimationKind(code)).toBe(expected)
  })
})
