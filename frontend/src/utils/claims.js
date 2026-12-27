/**
 * What to show for a claim. The server moves a claim to approved when a driver
 * accepts the job, picked_up when they collect the food, and delivered when
 * they hand it over. expired means the food passed its expiry first.
 */
export function claimStatus(claim) {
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
