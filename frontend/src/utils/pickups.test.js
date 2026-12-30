import { describe, expect, it } from 'vitest'
import { formatDuration, formatKm, loadLabel, minutesUntil } from './pickups'

describe('minutesUntil', () => {
  it('rounds up and never goes below zero', () => {
    const now = Date.UTC(2026, 11, 22, 12)
    expect(minutesUntil(now + 90 * 1000, now)).toBe(2)
    expect(minutesUntil(now - 60 * 1000, now)).toBe(0)
    expect(minutesUntil(null, now)).toBeNull()
  })
})

describe('formatDuration', () => {
  it.each([
    [45, '45 min'],
    [60, '1 h'],
    [135, '2 h 15 min'],
    [60 * 24, '1 d'],
    [3000, '2 d 2 h'],
    [null, ''],
  ])('%s → "%s"', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text)
  })
})

describe('formatKm', () => {
  it('shows one decimal under 10 km and none above', () => {
    expect(formatKm(3.456)).toBe('3.5 km')
    expect(formatKm(12.4)).toBe('12 km')
    expect(formatKm('n/a')).toBe('—')
  })
})

describe('loadLabel', () => {
  it("shows what the donor entered", () => {
    expect(loadLabel({ itemQuantity: 10, itemUnit: 'boxes', weightKg: 3 })).toBe('10 boxes · 3 kg')
    expect(loadLabel({ itemQuantity: 4, itemUnit: 'kg', weightKg: 4 })).toBe('4 kg')
  })
  it('marks guessed weights on older pickups', () => {
    expect(loadLabel({ weightKg: 2 })).toBe('about 2 kg')
    expect(loadLabel({ itemQuantity: 10, itemUnit: 'boxes', weightKg: 20, weightEstimated: true })).toBe('10 boxes · about 20 kg')
  })
})
