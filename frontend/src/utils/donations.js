/** Shared helpers for showing donations. */

const DAY = 24 * 60 * 60 * 1000

/** What to show for a donation's status, treating past-expiry listings as expired. */
export function donationStatus(donation, now = Date.now()) {
  const status = donation?.status || 'active'
  const expired = donation?.expiryDate && new Date(donation.expiryDate).getTime() < now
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

/** "Expires today", "Expires in 3 days", "Expired 2 days ago". */
export function expiryLabel(value, now = Date.now()) {
  if (!value) return 'No expiry set'
  const days = Math.round((startOfDay(value) - startOfDay(now)) / DAY)
  if (days === 0) return 'Expires today'
  if (days === 1) return 'Expires tomorrow'
  if (days > 1) return `Expires in ${days} days`
  if (days === -1) return 'Expired yesterday'
  return `Expired ${-days} days ago`
}

/** True when the server could geocode the pickup address, so the listing can be pinned. */
export function hasLocation(donation) {
  return typeof donation?.location?.lat === 'number' && typeof donation?.location?.lng === 'number'
}
