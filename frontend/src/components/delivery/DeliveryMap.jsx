import { MapPin } from 'lucide-react'
import FoodLoopMap from '../map/FoodLoopMap'
import { isPoint } from '../../utils/geo'
import './DeliveryMap.css'

// Where the map opens before anything is known about the driver or a pickup
const DEFAULT_CENTER = { lat: 6.9271, lng: 79.8612 }

/** Stops in driving order: you, then the donor, then the receiver. */
function buildRoutePoints(pickup, driverLocation) {
  const points = []
  if (isPoint(driverLocation)) points.push({ ...driverLocation, label: 'Driver (you)' })
  if (isPoint(pickup?.pickupLocation)) points.push({ ...pickup.pickupLocation, label: 'Pickup' })
  if (isPoint(pickup?.dropoffLocation)) points.push({ ...pickup.dropoffLocation, label: 'Drop-off' })
  return points
}

export default function DeliveryMap({ pickup = null, driverLocation = null, driverArea = '' }) {
  const points = buildRoutePoints(pickup, driverLocation)
  const center = pickup?.pickupLocation || driverLocation || DEFAULT_CENTER
  // The whole job: you -> donor -> receiver (or donor -> receiver without GPS)
  const routeStops = pickup ? points.map(({ lat, lng }) => ({ lat, lng })) : null

  return (
    <section className="delivery-map" aria-label="Delivery map">
      <div className="delivery-map__canvas">
        <FoodLoopMap center={center} points={points} routeStops={routeStops} showRoute={Boolean(pickup)} />
      </div>
      <p className="delivery-map__caption">
        <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
        {pickup ? (
          <span>
            {isPoint(driverLocation) ? 'You, then ' : ''}
            <strong>{pickup.donorName}</strong>, then {pickup.recipientLabel || 'the receiver'}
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
