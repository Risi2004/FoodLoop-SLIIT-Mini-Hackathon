import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, LocateFixed, Truck } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import EmptyState from '../components/ui/EmptyState'
import PickupCard from '../components/delivery/PickupCard'
import DeliveryMap from '../components/delivery/DeliveryMap'
import { confirmPickup, getAvailablePickups } from '../api/pickups'
import { getMyDriver } from '../api/drivers'
import { currentPosition } from '../utils/geo'
import { minutesUntil, loadLabel } from '../utils/pickups'
import './Delivery.css'

// Jobs within this distance of the driver count as "near you"
const NEARBY_KM = 15

function mapPickup(pickup, now) {
  return {
    id: pickup._id,
    trackingId: pickup.trackingId,
    donorName: pickup.donorName,
    itemLabel: pickup.itemLabel,
    load: loadLabel(pickup),
    distanceKm: pickup.distanceKm,
    distanceFromYouKm: pickup.distanceFromYouKm ?? null,
    locationLabel: pickup.pickupAddress || pickup.locationLabel,
    recipientLabel: pickup.recipientLabel,
    pickupApproximate: Boolean(pickup.pickupApproximate),
    allergens: pickup.allergens,
    allergensDeclared: pickup.allergensDeclared,
    keepCold: Boolean(pickup.keepCold),
    expiresInMinutes: minutesUntil(pickup.expiresAt, now),
    pickupLocation: pickup.pickupLocation,
    dropoffLocation: pickup.dropoffLocation,
  }
}

export default function Delivery() {
  const navigate = useNavigate()
  const [pickups, setPickups] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmingId, setConfirmingId] = useState(null)
  const [driverArea, setDriverArea] = useState('')
  const [driverLocation, setDriverLocation] = useState(null)
  const [located, setLocated] = useState(null) // null = still asking
  const [showAll, setShowAll] = useState(false)

  // Find the driver first, so the board can list the jobs around them
  useEffect(() => {
    let active = true

    getMyDriver()
      .then((driver) => active && setDriverArea(driver?.address || ''))
      .catch(() => {
        /* the map still works without the label */
      })

    currentPosition()
      .then((here) => {
        if (!active) return null
        setDriverLocation(here)
        setLocated(Boolean(here))
        return getAvailablePickups(here)
      })
      .then((data) => {
        if (!active || !data) return
        const now = Date.now()
        const mapped = (data.pickups || []).map((p) => mapPickup(p, now))
        setPickups(mapped)
        setSelectedId(mapped[0]?.id ?? null)
      })
      .catch((err) => {
        if (active) setError(err.message || 'We couldn’t load pickups. Try again in a moment.')
      })
      .finally(() => active && setLoading(false))

    return () => {
      active = false
    }
  }, [])

  const nearby = pickups.filter(
    (p) => p.distanceFromYouKm != null && p.distanceFromYouKm <= NEARBY_KM
  )
  // Without a location there is no "near"; with one, fall back to all when nothing is close
  const filtering = located && !showAll && nearby.length > 0
  const shown = filtering ? nearby : pickups
  const selected = shown.find((p) => p.id === selectedId) ?? shown[0]

  async function handleConfirm(pickup) {
    setConfirmingId(pickup.id)
    setError('')
    try {
      const confirmed = await confirmPickup(pickup.id, driverLocation)
      // Straight to the route: the first leg is from here to the donor
      navigate(`/tracking/${confirmed?.trackingId || pickup.trackingId}`)
    } catch (err) {
      setError(err.message || 'We couldn’t assign this pickup to you. Try again.')
      // Someone else took it, or it expired: drop it from the board. A driver
      // who is busy with another job can still take this one later.
      if (err.status === 409 && err.details?.code !== 'BUSY') {
        setPickups((list) => list.filter((item) => item.id !== pickup.id))
      }
      setConfirmingId(null)
    }
  }

  let subtitle = 'Food that receivers have claimed and that needs a driver.'
  if (!loading) {
    subtitle = filtering
      ? `${nearby.length} pickup${nearby.length === 1 ? '' : 's'} within ${NEARBY_KM} km of you.`
      : `${pickups.length} pickup${pickups.length === 1 ? '' : 's'} waiting for a driver.`
  }

  return (
    <div className="app-page delivery-page">
      <div className="ui-container">
        <AppHead
          title="Deliveries"
          subtitle={subtitle}
          actions={
            located && nearby.length > 0 && nearby.length < pickups.length ? (
              <div className="ui-tabs" role="group" aria-label="Which pickups to show">
                <button
                  type="button"
                  className={`ui-tab${!showAll ? ' is-active' : ''}`}
                  aria-pressed={!showAll}
                  onClick={() => setShowAll(false)}
                >
                  Near you
                </button>
                <button
                  type="button"
                  className={`ui-tab${showAll ? ' is-active' : ''}`}
                  aria-pressed={showAll}
                  onClick={() => setShowAll(true)}
                >
                  All ({pickups.length})
                </button>
              </div>
            ) : null
          }
        />

        {error && (
          <div className="ui-alert ui-alert--danger delivery-page__alert" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        {located === false && !loading && (
          <div className="ui-alert delivery-page__alert" role="status">
            <LocateFixed size={16} strokeWidth={1.8} />
            <span>
              Turn on location to see the pickups nearest to you first. Until then, they’re sorted by
              which food expires soonest.
            </span>
          </div>
        )}

        {located && !loading && pickups.length > 0 && nearby.length === 0 && (
          <div className="ui-alert delivery-page__alert" role="status">
            <LocateFixed size={16} strokeWidth={1.8} />
            <span>Nothing within {NEARBY_KM} km of you right now, so here’s everything, nearest first.</span>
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

            {shown.map((pickup) => (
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
            <p className="ui-hint">
              Already on a job? <Link to="/my-pickups">See my pickups</Link>
            </p>
          </aside>
        </div>
      </div>
    </div>
  )
}
