/** Shared helpers for showing a receiver's claims. */

/**
 * What to show for a claim. The server moves a claim to picked_up when a driver
 * takes the pickup and to delivered when the driver marks it delivered.
 */
export function claimStatus(claim) {
  switch (claim?.status) {
    case 'delivered':
      return { key: 'delivered', label: 'Delivered', tone: 'green' }
    case 'picked_up':
      return { key: 'on_the_way', label: 'On the way', tone: 'amber' }
    case 'approved':
      return { key: 'on_the_way', label: 'Driver assigned', tone: 'amber' }
    case 'cancelled':
      return { key: 'cancelled', label: 'Cancelled', tone: 'muted' }
    default:
      return { key: 'waiting', label: 'Waiting for a driver', tone: 'blue' }
  }
}
