import { apiRequest } from './client'

export function getMyDriver() {
  return apiRequest('/api/drivers/me')
}

export function updateMyDriver(payload) {
  return apiRequest('/api/drivers/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}
