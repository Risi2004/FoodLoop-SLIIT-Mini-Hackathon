import FoodLoopMap from '../map/FoodLoopMap'
import { DEMO_POINTS } from '../map/routing'
import './TrackingMap.css'

const BADGES = {
  gps: { label: 'Live GPS', live: true },
  simulating: { label: 'Preview: allow location for live position', live: false },
  done: { label: 'Delivered', live: false },
}

function buildRoutePoints(pickup, liveDriver = null) {
  if (!pickup && !liveDriver) {
    return [DEMO_POINTS.pickup, DEMO_POINTS.driver, DEMO_POINTS.dropoff]
  }

  const points = []
  const pickupLoc = pickup?.pickupLocation
  const dropoffLoc = pickup?.dropoffLocation
  const driverLoc = liveDriver || pickup?.driverLocation

  if (pickupLoc) points.push({ ...pickupLoc, label: 'Pickup' })
  if (driverLoc) points.push({ ...driverLoc, label: 'You' })
  if (dropoffLoc) points.push({ ...dropoffLoc, label: 'Drop-off' })

  return points.length ? points : [DEMO_POINTS.pickup, DEMO_POINTS.driver, DEMO_POINTS.dropoff]
}

export default function TrackingMap({ pickup = null, liveDriver = null, mode = 'simulating' }) {
  const points = buildRoutePoints(pickup, liveDriver)
  const center = liveDriver || pickup?.driverLocation || pickup?.pickupLocation || DEMO_POINTS.driver
  const badge = BADGES[mode] || BADGES.simulating

  return (
    <section className="tracking-map" aria-label="Delivery map">
      <div className={`tracking-map__badge${badge.live ? ' is-live' : ''}`}>{badge.label}</div>
      <div className="tracking-map__canvas">
        <FoodLoopMap
          mapId={`tracking-${pickup?.trackingId || 'demo'}`}
          center={center}
          points={points}
          showRoute
          followDriver={Boolean(liveDriver || pickup?.status === 'in_transit')}
        />
      </div>
    </section>
  )
}
