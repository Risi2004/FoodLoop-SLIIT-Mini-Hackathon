import { apiRequest } from './client'

// Fired after the list changes here, so the bell's count follows straight away
export const NOTIFICATIONS_CHANGED = 'foodloop:notifications-changed'

function changed(unread) {
  window.dispatchEvent(new CustomEvent(NOTIFICATIONS_CHANGED, { detail: { unread } }))
}

/** { items, unread } — the newest first. limit=0 gives only the count. */
export async function getNotifications({ limit } = {}) {
  const res = await apiRequest(`/api/notifications${limit != null ? `?limit=${limit}` : ''}`)
  return res.data || { items: [], unread: 0 }
}

/** Mark some notifications read, or all of them when no ids are given. */
export async function markNotificationsRead(ids) {
  const res = await apiRequest('/api/notifications/read', {
    method: 'POST',
    body: JSON.stringify(ids ? { ids } : {}),
  })
  changed(res.data?.unread ?? 0)
  return res.data
}

export async function dismissNotifications(ids) {
  const res = await apiRequest('/api/notifications/dismiss', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  })
  changed(res.data?.unread ?? 0)
  return res.data
}

export async function getNotificationPrefs() {
  const res = await apiRequest('/api/notifications/prefs')
  return res.data
}

/** { alerts?: { kind: boolean }, nearbyKm?: number | null } */
export async function saveNotificationPrefs(changes) {
  const res = await apiRequest('/api/notifications/prefs', {
    method: 'PATCH',
    body: JSON.stringify(changes),
  })
  return res.data
}

export async function getPushKey() {
  const res = await apiRequest('/api/notifications/push-key')
  return res.data?.publicKey
}

export function savePushSubscription(subscription) {
  return apiRequest('/api/notifications/push-subscriptions', {
    method: 'POST',
    body: JSON.stringify({ subscription }),
  })
}

export function deletePushSubscription(endpoint) {
  return apiRequest('/api/notifications/push-subscriptions', {
    method: 'DELETE',
    body: JSON.stringify({ endpoint }),
  })
}
