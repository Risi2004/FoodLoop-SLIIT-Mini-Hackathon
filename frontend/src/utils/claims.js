/**
 * What to show for a claim. The server moves a claim to approved when a driver
 * accepts the job, picked_up when they collect the food, and delivered when
 * they hand it over. expired means the food passed its expiry first.
 */
export function claimStatus(claim) {
  if (claim?.collection === 'self') {
    if (claim.status === 'delivered') return { key: 'delivered', label: 'Collected', tone: 'green' }
    if (claim.status === 'pending') return { key: 'on_the_way', label: 'You’re collecting it', tone: 'amber' }
  }
  switch (claim?.status) {
    case 'delivered':
      return { key: 'delivered', label: 'Delivered', tone: 'green' }
    case 'picked_up':
      return { key: 'on_the_way', label: 'On the way to you', tone: 'amber' }
    case 'approved':
      return { key: 'on_the_way', label: 'Driver heading to the donor', tone: 'amber' }
    case 'expired':
      return { key: 'expired', label: 'Expired before delivery', tone: 'muted' }
    case 'cancelled':
      return { key: 'cancelled', label: 'Cancelled', tone: 'muted' }
    default:
      return { key: 'waiting', label: 'Waiting for a driver', tone: 'blue' }
  }
}

// How long before pickup closes a job with no driver counts as at risk
export const NO_DRIVER_WARN_MS = 60 * 60 * 1000

/**
 * True when a claim is waiting for a driver, nobody has accepted it, and the
 * donor's pickup window closes within the hour: time to collect it yourself.
 */
export function noDriverYet(claim, now = Date.now()) {
  if (!claim || claim.collection === 'self' || claim.status !== 'pending') return false
  if (claim.deliveryStatus && claim.deliveryStatus !== 'available') return false
  if (!claim.pickupUntil) return false
  const left = new Date(claim.pickupUntil).getTime() - now
  return left > 0 && left <= NO_DRIVER_WARN_MS
}
