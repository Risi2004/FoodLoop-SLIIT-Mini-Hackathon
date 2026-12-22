import { describe, expect, it } from 'vitest'
import { timeAgo } from './notifications'

describe('timeAgo', () => {
  const now = new Date(2026, 11, 22, 12).getTime()
  const ago = (ms) => new Date(now - ms).toISOString()
  it.each([
    [10 * 1000, 'Just now'],
    [5 * 60 * 1000, '5 min ago'],
    [3 * 60 * 60 * 1000, '3 h ago'],
    [30 * 60 * 60 * 1000, 'Yesterday'],
  ])('%s ms → "%s"', (ms, text) => {
    expect(timeAgo(ago(ms), now)).toBe(text)
  })
  it('shows a date for older items and for future ones', () => {
    expect(timeAgo(new Date(2026, 11, 4).toISOString(), now)).toBe('4 Dec')
    expect(timeAgo(new Date(2026, 11, 25).toISOString(), now)).toBe('25 Dec')
  })
})
