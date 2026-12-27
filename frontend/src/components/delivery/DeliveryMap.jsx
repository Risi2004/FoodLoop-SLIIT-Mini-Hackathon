import { MapPin } from 'lucide-react'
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

export default function DeliveryMap({ pickup = null, driverLocation = null, driverArea = '' }) {
  const points = buildRoutePoints(pickup, driverLocation)
  const center = pickup?.pickupLocation || driverLocation || DEFAULT_CENTER

  return (
    <section className="delivery-map" aria-label="Delivery map">
      <div className="delivery-map__canvas">
        <FoodLoopMap center={center} points={points} showRoute />
      </div>
      <p className="delivery-map__caption">
        <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
        {pickup ? (
          <span>
            Route for <strong>{pickup.donorName}</strong>: pickup, you, then drop-off
          </span>
        ) : (
          <span>
            Your area: <strong>{driverArea || 'not set'}</strong>
          </span>
        )}
      </p>
    </section>
  )
}
