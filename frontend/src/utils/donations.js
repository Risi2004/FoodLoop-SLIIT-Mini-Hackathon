/** Shared helpers for showing donations. */

const DAY = 24 * 60 * 60 * 1000

/** What to show for a donation's status, treating past-expiry listings as expired. */
export function donationStatus(donation, now = Date.now()) {
  const status = donation?.status || 'active'
  const expired = donation?.expiryDate && new Date(donation.expiryDate).getTime() < now
  if (status === 'withdrawn') return { key: 'withdrawn', label: 'Withdrawn', tone: 'muted' }
  if (status === 'fulfilled') return { key: 'fulfilled', label: 'Fully claimed', tone: 'blue' }
  if (status === 'expired' || expired) return { key: 'expired', label: 'Expired', tone: 'muted' }
  return { key: 'active', label: 'Open', tone: 'green' }
}

export function remainingOf(donation) {
  return donation?.remainingQuantity ?? donation?.totalQuantity ?? 0
}

export function claimedShare(donation) {
  const total = Number(donation?.totalQuantity) || 0
  if (!total) return 0
  return Math.min(1, Math.max(0, (total - remainingOf(donation)) / total))
}

export function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function startOfDay(value) {
  const d = new Date(value)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** "4:30 pm" in the viewer's clock. */
export function clockTime(value) {
  return new Date(value).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
}

/** "today, 4:30 pm", "tomorrow, 9:00 am" or "28 Dec, 9:00 am". */
export function dayTime(value, now = Date.now()) {
  const days = Math.round((startOfDay(value) - startOfDay(now)) / DAY)
  const day =
    days === 0
      ? 'today'
      : days === 1
        ? 'tomorrow'
        : new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  return `${day}, ${clockTime(value)}`
}

/** "Expires today, 4:30 pm", "Expires in 3 days", "Expired 2 days ago". */
export function expiryLabel(value, now = Date.now()) {
  if (!value) return 'No expiry set'
  const days = Math.round((startOfDay(value) - startOfDay(now)) / DAY)
  if (days === 0) {
    return new Date(value).getTime() < now ? `Expired at ${clockTime(value)}` : `Expires today, ${clockTime(value)}`
  }
  if (days === 1) return `Expires tomorrow, ${clockTime(value)}`
  if (days > 1) return `Expires in ${days} days`
  if (days === -1) return 'Expired yesterday'
  return `Expired ${-days} days ago`
}

/**
 * When the donor wants it collected, or null when the window is just "until it
 * expires" (the expiry label already says that).
 */
export function pickupWindowLabel(donation, now = Date.now()) {
  const from = donation?.pickupFrom ? new Date(donation.pickupFrom).getTime() : null
  const until = donation?.pickupUntil ? new Date(donation.pickupUntil).getTime() : null
  const expiry = donation?.expiryDate ? new Date(donation.expiryDate).getTime() : null
  if (from && from > now) {
    return `Pickup ${dayTime(from, now)} to ${until ? dayTime(until, now) : 'expiry'}`
  }
  if (until && (!expiry || Math.abs(expiry - until) > 60000)) return `Collect by ${dayTime(until, now)}`
  return null
}

/** "800 m away", "3.4 km away". */
export function distanceLabel(km) {
  if (typeof km !== 'number' || !Number.isFinite(km)) return null
  return km < 1 ? `${Math.max(50, Math.round((km * 1000) / 50) * 50)} m away` : `${km.toFixed(1)} km away`
}

/** True when the server could geocode the pickup address, so the listing can be pinned. */
export function hasLocation(donation) {
  return typeof donation?.location?.lat === 'number' && typeof donation?.location?.lng === 'number'
}
