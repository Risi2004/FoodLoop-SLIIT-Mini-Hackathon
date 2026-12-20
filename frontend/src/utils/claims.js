/**
 * Claims a receiver has made. The server has no "my claims" endpoint yet,
 * so each successful claim is also kept in this browser.
 */
const CLAIMS_KEY = 'foodloop_claims'

export function readClaims() {
  try {
    const raw = localStorage.getItem(CLAIMS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function appendClaim(claim) {
  localStorage.setItem(CLAIMS_KEY, JSON.stringify([claim, ...readClaims()]))
}
