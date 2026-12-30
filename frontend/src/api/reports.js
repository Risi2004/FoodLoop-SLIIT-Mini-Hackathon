import { apiRequest } from './client'

/** { trackingId, about: 'donor' | 'receiver' | 'driver', reason, details } */
export function sendReport(report) {
  return apiRequest('/api/reports', { method: 'POST', body: JSON.stringify(report) })
}
