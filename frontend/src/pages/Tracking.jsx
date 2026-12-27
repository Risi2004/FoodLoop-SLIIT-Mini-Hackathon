import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, CheckCircle2, LifeBuoy, MapPin, Navigation, Package, Truck } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import {
  completePickup,
  getTracking,
  updateDriverLocation,
} from '../api/pickups'
import { fetchOsrmRoute } from '../components/map/routing'
import TrackingMap from '../components/tracking/TrackingMap'
import LiveJourney from '../components/tracking/LiveJourney'
import './Tracking.css'

function interpolateRoute(route, progress) {
  if (!route?.length) return null
  if (progress <= 0) return { lat: route[0][0], lng: route[0][1] }
  if (progress >= 1) {
    const last = route[route.length - 1]
    return { lat: last[0], lng: last[1] }
  }

  const idx = progress * (route.length - 1)
  const i = Math.floor(idx)
  const t = idx - i
  const a = route[i]
  const b = route[Math.min(i + 1, route.length - 1)]
  return {
    lat: a[0] + (b[0] - a[0]) * t,
    lng: a[1] + (b[1] - a[1]) * t,
  }
}

function remainingKm(from, to) {
  if (!from || !to) return null
  const toRad = (d) => (d * Math.PI) / 180
  const R = 6371
  const dLat = toRad(to.lat - from.lat)
  const dLng = toRad(to.lng - from.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) *
      Math.cos(toRad(to.lat)) *
      Math.sin(dLng / 2) ** 2
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(2))
}

const VEHICLES = { scooter: 'Scooter', motorcycle: 'Motorcycle', car: 'Car', truck: 'Truck' }

export default function Tracking() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [pickup, setPickup] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [completing, setCompleting] = useState(false)
  const [liveDriver, setLiveDriver] = useState(null)
  const [liveMode, setLiveMode] = useState('simulating')
  const pickupIdRef = useRef(null)
  const liveModeRef = useRef('simulating')
  const postingRef = useRef(false)
  const progressRef = useRef(0)

  useEffect(() => {
    liveModeRef.current = liveMode
  }, [liveMode])

  useEffect(() => {
    let active = true

    async function load() {
      setLoading(true)
      setError('')
      try {
        const data = await getTracking(id)
        if (!active) return
        setPickup(data)
        pickupIdRef.current = data._id
        if (data?.driverLocation) setLiveDriver(data.driverLocation)
      } catch (err) {
        if (!active) return
        setError(err.message || 'Failed to load tracking')
      } finally {
        if (active) setLoading(false)
      }
    }

    load()
    const poll = setInterval(async () => {
      try {
        const data = await getTracking(id)
        if (!active) return
        setPickup(data)
        pickupIdRef.current = data._id
        if (data.status === 'completed') {
          setLiveDriver(data.driverLocation || data.dropoffLocation || null)
        }
      } catch {
        /* keep last good state */
      }
    }, 5000)

    return () => {
      active = false
      clearInterval(poll)
    }
  }, [id])

  useEffect(() => {
    if (!pickup || pickup.status !== 'in_transit') return undefined
    if (!pickup.pickupLocation || !pickup.dropoffLocation) return undefined

    let cancelled = false
    let tickId = null
    let watchId = null

    async function pushLocation(next) {
      const pickupId = pickupIdRef.current
      if (!pickupId || postingRef.current) return
      postingRef.current = true
      try {
        const updated = await updateDriverLocation(pickupId, next)
        if (cancelled) return
        setPickup((prev) => ({
          ...prev,
          ...updated,
          driver: updated.driver || prev?.driver,
        }))
      } catch {
        /* transient */
      } finally {
        postingRef.current = false
      }
    }

    async function boot() {
      const route =
        (await fetchOsrmRoute([pickup.pickupLocation, pickup.dropoffLocation])) ||
        [
          [pickup.pickupLocation.lat, pickup.pickupLocation.lng],
          [pickup.dropoffLocation.lat, pickup.dropoffLocation.lng],
        ]
      if (cancelled) return

      if (pickup.driverLocation) {
        let best = 0
        let bestDist = Infinity
        route.forEach(([lat, lng], index) => {
          const d =
            (lat - pickup.driverLocation.lat) ** 2 +
            (lng - pickup.driverLocation.lng) ** 2
          if (d < bestDist) {
            bestDist = d
            best = index
          }
        })
        progressRef.current = best / Math.max(1, route.length - 1)
      } else {
        progressRef.current = 0.08
      }

      if (navigator.geolocation) {
        watchId = navigator.geolocation.watchPosition(
          (pos) => {
            liveModeRef.current = 'gps'
            setLiveMode('gps')
            const next = {
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
            }
            setLiveDriver(next)
            pushLocation(next)
          },
          () => {
            liveModeRef.current = 'simulating'
            setLiveMode('simulating')
          },
          { enableHighAccuracy: true, maximumAge: 4000, timeout: 7000 }
        )
      }

      tickId = setInterval(() => {
        if (liveModeRef.current === 'gps') return
        progressRef.current = Math.min(0.97, progressRef.current + 0.04)
        const next = interpolateRoute(route, progressRef.current)
        if (!next) return
        // A preview only: simulated positions are never sent as the driver's location
        setLiveDriver(next)
      }, 2500)
    }

    boot()

    return () => {
      cancelled = true
      if (tickId) clearInterval(tickId)
      if (watchId != null) navigator.geolocation.clearWatch(watchId)
    }
    // Restart only for a new pickup or status. Every location update replaces
    // `pickup`, and restarting on each one would drop the GPS watch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickup?._id, pickup?.status])

  const driver = pickup?.driver || {}
  const delivered = pickup?.status === 'completed'
  const journey = (pickup?.journey || []).map((step, index) => ({
    id: `step-${index}`,
    title: step.title,
    detail: step.detail,
    time: step.timeLabel,
    status: step.status,
    badge: step.badge,
  }))

  const kmLeft = delivered
    ? 0
    : remainingKm(liveDriver || pickup?.driverLocation, pickup?.dropoffLocation) ??
      pickup?.distanceKm ??
      null
  const vehicle = [VEHICLES[driver.vehicleType] || driver.vehicleType, driver.vehicleNumber]
    .filter(Boolean)
    .join(' · ')

  async function handleComplete() {
    if (!pickup?._id || completing) return
    setCompleting(true)
    setError('')
    try {
      await completePickup(pickup._id)
      navigate(`/receipt/${pickup.trackingId}`, { replace: true })
    } catch (err) {
      setError(err.message || 'We couldn’t mark this as delivered. Try again.')
      setCompleting(false)
    }
  }

  return (
    <div className="app-page tracking-page">
      <div className="ui-container">
        <AppHead
          title={pickup ? pickup.itemLabel : 'Delivery'}
          subtitle={
            pickup
              ? `From ${pickup.donorName} to ${pickup.recipientLabel || 'the receiver'} · ${pickup.trackingId}`
              : `Tracking ${id}`
          }
          back={{ to: '/my-pickups', label: 'My pickups' }}
          actions={
            <Link to="/contact" className="ui-btn ui-btn--outline ui-btn--sm">
              <LifeBuoy size={15} strokeWidth={1.8} />
              Get help
            </Link>
          }
        />

        {error && (
          <div className="ui-alert ui-alert--danger tracking-page__alert" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        {loading && (
          <div className="tracking-page__body">
            <div className="ui-skeleton tracking-page__skeleton-map" />
            <div className="ui-skeleton tracking-page__skeleton-panel" />
          </div>
        )}

        {!loading && pickup && (
          <div className="tracking-page__body">
            <TrackingMap
              pickup={pickup}
              liveDriver={liveDriver}
              mode={delivered ? 'done' : liveMode}
            />

            <aside className="tracking-page__panel">
              <section className="app-panel tracking-status">
                {delivered ? (
                  <>
                    <span className="ui-badge ui-badge--green">Delivered</span>
                    <p className="tracking-status__big">
                      Arrived at {pickup.recipientLabel || 'the drop-off'}
                    </p>
                  </>
                ) : (
                  <>
                    <span className="ui-badge ui-badge--amber">On the way</span>
                    <p className="tracking-status__big">
                      {kmLeft != null ? `${kmLeft} km to go` : 'Heading to the drop-off'}
                    </p>
                    {pickup.etaMinutes ? (
                      <p className="ui-small">About {pickup.etaMinutes} min to {pickup.recipientLabel || 'the receiver'}</p>
                    ) : null}
                  </>
                )}

                {delivered ? (
                  <Link to={`/receipt/${pickup.trackingId}`} className="ui-btn ui-btn--primary ui-btn--block">
                    View receipt
                  </Link>
                ) : (
                  <>
                    <button
                      type="button"
                      className="ui-btn ui-btn--primary ui-btn--block"
                      onClick={handleComplete}
                      disabled={completing}
                    >
                      <CheckCircle2 size={16} strokeWidth={1.8} />
                      {completing ? 'Saving…' : 'Mark as delivered'}
                    </button>
                    <p className="ui-hint">Do this once the food has been handed over.</p>
                  </>
                )}
              </section>

              <section className="app-panel">
                <h2 className="app-panel__title tracking-page__panel-title">Delivery</h2>
                <ul className="tracking-details">
                  <li>
                    <Package size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      {pickup.itemLabel} · {pickup.weightKg} kg
                    </span>
                  </li>
                  <li>
                    <MapPin size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      From {pickup.donorName}
                      {pickup.locationLabel ? `, ${pickup.locationLabel}` : ''}
                    </span>
                  </li>
                  <li>
                    <Navigation size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>To {pickup.recipientLabel || 'the receiver'}</span>
                  </li>
                  {(driver.name || vehicle) && (
                    <li>
                      <Truck size={15} strokeWidth={1.7} aria-hidden="true" />
                      <span>{[driver.name, vehicle].filter(Boolean).join(' · ')}</span>
                    </li>
                  )}
                </ul>
              </section>

              {journey.length > 0 && <LiveJourney steps={journey} />}
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
