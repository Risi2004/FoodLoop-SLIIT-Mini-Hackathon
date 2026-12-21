import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Truck } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import EmptyState from '../components/ui/EmptyState'
import PickupCard from '../components/delivery/PickupCard'
import DeliveryMap from '../components/delivery/DeliveryMap'
import { confirmPickup, getAvailablePickups } from '../api/pickups'
import { getMyDriver } from '../api/drivers'
import { minutesUntil } from '../utils/pickups'
import './Delivery.css'

function mapPickup(pickup, now) {
  return {
    id: pickup._id,
    donorName: pickup.donorName,
    itemLabel: pickup.itemLabel,
    weightKg: pickup.weightKg,
    distanceKm: pickup.distanceKm,
    locationLabel: pickup.locationLabel,
    recipientLabel: pickup.recipientLabel,
    expiresInMinutes: minutesUntil(pickup.expiresAt, now),
    pickupLocation: pickup.pickupLocation,
    dropoffLocation: pickup.dropoffLocation,
  }
}

export default function Delivery() {
  const [pickups, setPickups] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmingId, setConfirmingId] = useState(null)
  const [taken, setTaken] = useState(null)
  const [driverArea, setDriverArea] = useState('')
  const [driverLocation, setDriverLocation] = useState(null)

  useEffect(() => {
    let active = true
    getAvailablePickups()
      .then((data) => {
        if (!active) return
        const now = Date.now()
        const mapped = (data.pickups || []).map((p) => mapPickup(p, now))
        setPickups(mapped)
        setSelectedId(mapped[0]?.id ?? null)
      })
      .catch((err) => {
        if (active) setError(err.message || 'We couldn’t load pickups. Try again in a moment.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // The driver's own position for the map: profile address as a label, and the
  // browser's location for the marker when the driver allows it.
  useEffect(() => {
    let active = true

    getMyDriver()
      .then((driver) => {
        if (active) setDriverArea(driver?.address || '')
      })
      .catch(() => {
        /* the map still works without the label */
      })

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (active) setDriverLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        },
        () => {
          /* permission denied or unavailable: no driver marker */
        },
        { enableHighAccuracy: true, maximumAge: 60000, timeout: 8000 }
      )
    }

    return () => {
      active = false
    }
  }, [])

  const selected = pickups.find((p) => p.id === selectedId) ?? pickups[0]

  async function handleConfirm(pickup) {
    setConfirmingId(pickup.id)
    setError('')
    setTaken(null)
    try {
      const confirmed = await confirmPickup(pickup.id)
      const next = pickups.filter((item) => item.id !== pickup.id)
      setPickups(next)
      if (selectedId === pickup.id) setSelectedId(next[0]?.id ?? null)
      setTaken({ donorName: pickup.donorName, trackingId: confirmed?.trackingId })
    } catch (err) {
      setError(err.message || 'We couldn’t assign this pickup to you. Try again.')
    } finally {
      setConfirmingId(null)
    }
  }

  return (
    <div className="app-page delivery-page">
      <div className="ui-container">
        <AppHead
          title="Deliveries"
          subtitle={
            loading
              ? 'Food that receivers have claimed and that needs a driver.'
              : `${pickups.length} pickup${pickups.length === 1 ? '' : 's'} waiting for a driver.`
          }
        />

        {taken && (
          <div className="ui-alert ui-alert--success delivery-page__alert" role="status">
            <CheckCircle2 size={16} strokeWidth={1.8} />
            <span>
              The pickup from {taken.donorName} is yours.{' '}
              {taken.trackingId ? (
                <Link to={`/tracking/${taken.trackingId}`}>Open the route</Link>
              ) : (
                <Link to="/my-pickups">See my pickups</Link>
              )}
            </span>
          </div>
        )}

        {error && (
          <div className="ui-alert ui-alert--danger delivery-page__alert" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        <div className="delivery-page__layout">
          <section className="delivery-page__list" aria-label="Pickups waiting for a driver">
            {loading &&
              [0, 1, 2].map((n) => <div key={n} className="ui-skeleton delivery-page__skeleton" />)}

            {!loading && !error && pickups.length === 0 && (
              <EmptyState
                icon={Truck}
                title="No pickups waiting"
                text="When a receiver claims food, the pickup shows up here. Check back soon."
              />
            )}

            {pickups.map((pickup) => (
              <PickupCard
                key={pickup.id}
                pickup={pickup}
                selected={selected?.id === pickup.id}
                onSelect={setSelectedId}
                confirming={confirmingId === pickup.id}
                onConfirm={handleConfirm}
              />
            ))}
          </section>

          <aside className="delivery-page__map">
            <DeliveryMap pickup={selected} driverLocation={driverLocation} driverArea={driverArea} />
          </aside>
        </div>
      </div>
    </div>
  )
}
