import { describe, expect, it, vi } from 'vitest'
import { ageLabel, currentPosition, directionsUrl, distanceKm } from './geo'

describe('distanceKm', () => {
  it('measures between two points', () => {
    // Colombo Fort to Kandy is roughly 94 km in a straight line
    expect(distanceKm({ lat: 6.9344, lng: 79.8428 }, { lat: 7.2906, lng: 80.6337 })).toBeCloseTo(95, -1)
  })
  it('is null when a point is missing', () => {
    expect(distanceKm(null, { lat: 1, lng: 1 })).toBeNull()
    expect(distanceKm({ lat: 'x', lng: 1 }, { lat: 1, lng: 1 })).toBeNull()
  })
})

describe('directionsUrl', () => {
  it('uses the map point when it is real', () => {
    expect(directionsUrl({ lat: 6.9, lng: 79.8 }, '12 Main St')).toContain('destination=6.9%2C79.8')
  })
  it('uses the typed address when the point is a guess', () => {
    expect(directionsUrl({ lat: 6.9, lng: 79.8 }, '12 Main St', true)).toContain('destination=12%20Main%20St')
  })
  it('is null with nothing to go on', () => {
    expect(directionsUrl(null, '')).toBeNull()
  })
})

describe('ageLabel', () => {
  const now = Date.parse('2026-01-01T12:00:00Z')
  it.each([
    ['2026-01-01T11:59:40Z', 'just now'],
    ['2026-01-01T11:48:00Z', '12 min ago'],
    ['2026-01-01T09:30:00Z', '2 h ago'],
  ])('%s → %s', (at, label) => {
    expect(ageLabel(at, now)).toBe(label)
  })
})

describe('currentPosition', () => {
  it('gives up when the location prompt is never answered', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: () => {} } })
    const result = currentPosition({ timeout: 1000 })
    vi.advanceTimersByTime(3000)
    expect(await result).toBe(null)
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('returns the position when the browser has one', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (ok) => ok({ coords: { latitude: 6.9, longitude: 79.86, accuracy: 12.4 } }),
      },
    })
    expect(await currentPosition()).toEqual({ lat: 6.9, lng: 79.86, accuracy: 12 })
    vi.unstubAllGlobals()
  })
})
