import FoodLoopMap from '../map/FoodLoopMap'
import { isPoint } from '../../utils/geo'
import './TrackingMap.css'

const BADGES = {
  gps: { label: 'Live GPS', live: true },
  waiting: { label: 'Finding your location…', live: false },
  off: { label: 'Location off: route shown from the stop', live: false },
  done: { label: 'Delivered', live: false },
  expired: { label: 'Expired', live: false },
  cancelled: { label: 'Called off', live: false },
  // For the receiver or donor watching the driver
  following: { label: 'Driver’s live position', live: true },
  nosignal: { label: 'Waiting for the driver’s position', live: false },
}

/**
 * The map for one delivery, showing only the leg the driver is on:
 * heading to the donor (you -> pickup), then to the receiver (you -> drop-off).
 *
 * `driver` is the live position, or null when GPS is off. `routeFrom` is where
 * the current leg's route starts; it stays put while the driver moves, so the
 * road route is not fetched again on every GPS fix.
 */
export default function TrackingMap({
  pickup = null,
  driver = null,
  routeFrom = null,
  mode = 'waiting',
  viewer = 'driver',
}) {
  const toPickup = pickup?.status === 'assigned'
  const finished = ['completed', 'expired', 'cancelled'].includes(pickup?.status)
  const pickupPoint = isPoint(pickup?.pickupLocation) ? pickup.pickupLocation : null
  const dropoffPoint = isPoint(pickup?.dropoffLocation) ? pickup.dropoffLocation : null
  const target = toPickup ? pickupPoint : dropoffPoint

  const points = []
  if (toPickup) {
    if (pickupPoint) points.push({ ...pickupPoint, label: 'Pickup: collect here' })
  } else {
    // After collecting, the pickup stays on the map for context
    if (pickupPoint && finished) points.push({ ...pickupPoint, label: 'Pickup' })
    if (dropoffPoint) points.push({ ...dropoffPoint, label: 'Drop-off: deliver here' })
  }
  if (driver && !finished) points.push({ ...driver, label: viewer === 'driver' ? 'Driver (you)' : 'Driver' })

  // You -> next stop while driving; donor -> receiver once it's over, or when
  // GPS is off and the leg can only be drawn from the pickup.
  const start = !finished && isPoint(routeFrom) ? routeFrom : pickupPoint
  const routeStops = start && target && (finished || !toPickup || isPoint(routeFrom)) ? [start, target] : null
  const badge = BADGES[mode] || BADGES.waiting

  return (
    <section className="tracking-map" aria-label="Delivery map">
      <div className={`tracking-map__badge${badge.live ? ' is-live' : ''}`}>{badge.label}</div>
      <div className="tracking-map__canvas">
        <FoodLoopMap
          mapId={`tracking-${pickup?.trackingId || 'none'}-${pickup?.status || ''}`}
          center={driver || target || pickupPoint}
          points={points}
          routeStops={routeStops}
          showRoute={Boolean(routeStops)}
          followDriver={Boolean(driver) && !finished}
        />
      </div>
    </section>
  )
}
