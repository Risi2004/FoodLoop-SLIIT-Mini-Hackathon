/** Shared helpers for showing driver pickups. */

/** Whole minutes from now until `value`, never below zero; null without a date. */
export function minutesUntil(value, now = Date.now()) {
  if (!value) return null
  return Math.max(0, Math.ceil((new Date(value).getTime() - now) / 60000))
}

/** 45 → "45 min", 135 → "2 h 15 min", 3000 → "2 d 2 h". */
export function formatDuration(minutes) {
  if (minutes == null) return ''
  if (minutes < 60) return `${minutes} min`
  if (minutes < 60 * 24) {
    const h = Math.floor(minutes / 60)
    const m = minutes % 60
    return m ? `${h} h ${m} min` : `${h} h`
  }
  const d = Math.floor(minutes / (60 * 24))
  const h = Math.floor((minutes % (60 * 24)) / 60)
  return h ? `${d} d ${h} h` : `${d} d`
}

export function formatKm(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return `${n.toFixed(n >= 10 ? 0 : 1)} km`
}
