import FoodLoopMap from '../map/FoodLoopMap'
import './DeliveryMap.css'

// Where the map opens before anything is known about the driver or a pickup
const DEFAULT_CENTER = { lat: 6.9271, lng: 79.8612 }

function buildRoutePoints(pickup, driverLocation) {
  const points = []
  if (pickup?.pickupLocation) {
    points.push({ ...pickup.pickupLocation, label: 'Pickup' })
  }
  if (driverLocation) {
    points.push({ ...driverLocation, label: 'Driver (you)' })
  }
  if (pickup?.dropoffLocation) {
    points.push({ ...pickup.dropoffLocation, label: 'Drop-off' })
  }
  return points
}

export default function DeliveryMap({
  pickup = null,
  driverLocation = null,
  driverArea = '',
}) {
  const points = buildRoutePoints(pickup, driverLocation)
  const center = pickup?.pickupLocation || driverLocation || DEFAULT_CENTER

  return (
    <section className="delivery-map" aria-label="Delivery map">
      <div className="delivery-map__location">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 14.5 9 2.5 2.5 0 0 1 12 11.5Z"
          />
        </svg>
        {pickup ? (
          <span>
            Pickup at: <strong>{pickup.locationLabel || 'Location not provided'}</strong>
          </span>
        ) : (
          <span>
            Your area: <strong>{driverArea || 'Not set'}</strong>
          </span>
        )}
      </div>

      <div className="delivery-map__canvas">
        <FoodLoopMap center={center} points={points} showRoute />
      </div>
    </section>
  )
}
