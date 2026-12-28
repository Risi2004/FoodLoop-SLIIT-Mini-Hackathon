/** Location helpers for the driver screens. */

/** Straight-line distance in km between two { lat, lng } points, or null. */
export function distanceKm(a, b) {
  if (!isPoint(a) || !isPoint(b)) return null
  const toRad = (deg) => (deg * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return Number((2 * 6371 * Math.asin(Math.sqrt(h))).toFixed(2))
}

export function isPoint(value) {
  return Number.isFinite(value?.lat) && Number.isFinite(value?.lng)
}

/**
 * The phone's position once, as { lat, lng, accuracy }, or null when the
 * browser has no GPS, the driver said no, or it took too long.
 */
/**
 * The device's position as { lat, lng, accuracy }, or null if it can't be had.
 * The browser's own timeout doesn't start until location is allowed, so an
 * unanswered permission prompt would wait forever; `giveUpAfter` stops that.
 * Pass a longer one when the user has just asked for their location and may
 * still be reading the prompt.
 */
export function currentPosition({ timeout = 8000, maximumAge = 30000, giveUpAfter = timeout + 2000 } = {}) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null)
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), giveUpAfter)
    const finish = (value) => {
      clearTimeout(timer)
      resolve(value)
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => finish(fromPosition(pos)),
      () => finish(null),
      { enableHighAccuracy: true, timeout, maximumAge }
    )
  })
}

export function fromPosition(pos) {
  return {
    lat: pos.coords.latitude,
    lng: pos.coords.longitude,
    accuracy: Math.round(pos.coords.accuracy),
  }
}

/**
 * Google Maps directions to a stop. Uses the map point when it is real and
 * the typed address when the point is only a guess, so the driver is never
 * sent to an invented spot.
 */
export function directionsUrl(point, address, approximate = false) {
  const destination =
    !approximate && isPoint(point) ? `${point.lat},${point.lng}` : String(address || '').trim()
  if (!destination) return null
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`
}

/** "just now", "4 min ago", "2 h ago" for when a position was last reported. */
export function ageLabel(value, now = Date.now()) {
  if (!value) return ''
  const minutes = Math.floor((now - new Date(value).getTime()) / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  return `${Math.floor(minutes / 60)} h ago`
}
