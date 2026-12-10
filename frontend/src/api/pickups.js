import { apiRequest } from './client'

// The backend identifies the driver from the auth token, so no driver id is sent.

export function getAvailablePickups() {
  return apiRequest('/api/pickups/available')
}

export function confirmPickup(pickupId) {
  return apiRequest(`/api/pickups/${pickupId}/confirm`, {
    method: 'POST',
  })
}

export function updateDriverLocation(pickupId, { lat, lng }) {
  return apiRequest(`/api/pickups/${pickupId}/location`, {
    method: 'PATCH',
    body: JSON.stringify({ lat, lng }),
  })
}

export function completePickup(pickupId) {
  return apiRequest(`/api/pickups/${pickupId}/complete`, {
    method: 'POST',
  })
}

export function getMyPickups() {
  return apiRequest('/api/pickups/my')
}

export function getTracking(trackingId) {
  return apiRequest(`/api/pickups/tracking/${trackingId}`)
}
