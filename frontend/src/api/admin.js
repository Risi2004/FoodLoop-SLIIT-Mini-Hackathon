import { apiRequest } from './client'

/** Headline numbers for the admin overview. */
export async function getAdminOverview() {
  const res = await apiRequest('/api/admin/overview')
  return res.data
}

/** Accounts for review, filtered by status (PENDING, VERIFIED, REJECTED, SUSPENDED) and role. */
export async function listAccounts({ status, role } = {}) {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (role) params.set('role', role)
  const query = params.toString()
  const res = await apiRequest(`/api/admin/accounts${query ? `?${query}` : ''}`)
  return res.data?.accounts || []
}

/**
 * approve | reject | suspend | reinstate. Reject and suspend need a reason.
 * Returns { user, cleanup }: cleanup says what suspending closed.
 */
export async function reviewAccount(id, action, reason = '') {
  const res = await apiRequest(`/api/admin/accounts/${id}/${action}`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
  return res.data || {}
}

/** Problem reports: status 'open' or 'resolved'. */
export async function listReports(status = 'open') {
  const res = await apiRequest(`/api/admin/reports?status=${status}`)
  return res.data?.reports || []
}

/** Close a report; the note is sent to the person who reported it. */
export async function resolveReport(id, note) {
  const res = await apiRequest(`/api/admin/reports/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ note }),
  })
  return res.data?.report
}
