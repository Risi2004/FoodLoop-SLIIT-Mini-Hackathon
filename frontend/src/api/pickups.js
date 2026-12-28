import { apiRequest } from './client'

// The backend identifies the driver from the auth token, so no driver id is sent.
// `location` is the phone's { lat, lng, accuracy }, or null when GPS is off.

function locationBody(location, extra = {}) {
  return JSON.stringify({
    ...(location ? { lat: location.lat, lng: location.lng, accuracy: location.accuracy } : {}),
    ...extra,
  })
}

/** Jobs waiting for a driver, nearest first when the driver's location is known. */
export function getAvailablePickups(location = null) {
  const query = location ? `?lat=${location.lat}&lng=${location.lng}` : ''
  return apiRequest(`/api/pickups/available${query}`)
}

/** Accept a job: the driver now heads to the donor. */
export function confirmPickup(pickupId, location = null) {
  return apiRequest(`/api/pickups/${pickupId}/confirm`, {
    method: 'POST',
    body: locationBody(location),
  })
}

/** Hand a job back before collecting the food. */
export function releasePickup(pickupId) {
  return apiRequest(`/api/pickups/${pickupId}/release`, { method: 'POST' })
}

/** The driver has the food. `force` skips the "you're not at the donor" check. */
/** `options`: { force, code }, where code is the donor's 4-digit handover code. */
export function collectPickup(pickupId, location = null, { force = false, code = '' } = {}) {
  return apiRequest(`/api/pickups/${pickupId}/collect`, {
    method: 'POST',
    body: locationBody(location, { ...(force && { force: true }), ...(code && { code }) }),
  })
}

export function updateDriverLocation(pickupId, location) {
  return apiRequest(`/api/pickups/${pickupId}/location`, {
    method: 'PATCH',
    body: locationBody(location),
  })
}

/** Handed over. `force` skips the "you're not at the receiver" check. */
/** `options`: { force, code }, where code is the receiver's 4-digit handover code. */
export function completePickup(pickupId, location = null, { force = false, code = '' } = {}) {
  return apiRequest(`/api/pickups/${pickupId}/complete`, {
    method: 'POST',
    body: locationBody(location, { ...(force && { force: true }), ...(code && { code }) }),
  })
}

export function getMyPickups() {
  return apiRequest('/api/pickups/my')
}

export function getTracking(trackingId) {
  return apiRequest(`/api/pickups/tracking/${trackingId}`)
}
