import { apiRequest } from './client'

/** Up to 5 { label, lat, lng } matches for an address search box. */
export function searchAddresses(text) {
  return apiRequest(`/api/geo/search?q=${encodeURIComponent(text)}`)
}

/** { address } for a map point, or { address: null } when nothing is found. */
export function addressAt(point) {
  return apiRequest(`/api/geo/reverse?lat=${point.lat}&lng=${point.lng}`)
}
