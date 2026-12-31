import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  LifeBuoy,
  MapPin,
  Navigation,
  Package,
  Phone,
  Truck,
  Undo2,
} from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import {
  collectPickup,
  completePickup,
  getTracking,
  releasePickup,
  updateDriverLocation,
} from '../api/pickups'
import TrackingMap from '../components/tracking/TrackingMap'
import LiveJourney from '../components/tracking/LiveJourney'
import { ageLabel, directionsUrl, distanceKm, fromPosition, isPoint } from '../utils/geo'
import { formatKm, pickupStage, loadLabel } from '../utils/pickups'
import './Tracking.css'
import SafetyTags from '../components/ui/SafetyTags'
import ReportProblem from '../components/delivery/ReportProblem'

const VEHICLES = { scooter: 'Scooter', motorcycle: 'Motorcycle', car: 'Car', truck: 'Truck' }
// Fixes rougher than this are wi-fi or cell-tower guesses, not GPS
const MAX_ACCURACY_M = 150
// Send at most one position to the server this often
const SEND_EVERY_MS = 8000
// Re-plan the road route if the driver ends up this far from where it started
const REROUTE_KM = 1.5
const POLL_MS = 10000

export default function Tracking() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [pickup, setPickup] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [driver, setDriver] = useState(null)
  const [driverAt, setDriverAt] = useState(null)
  // Where the current leg's route starts, remembered per stage: { stage, point }
  const [routeStart, setRouteStart] = useState(null)
  const [gpsState, setGps] = useState('waiting')
  // The handover code typed for one stage; a new stage starts with an empty box
  const [typed, setTyped] = useState({ stage: null, value: '' })
  const lastSentRef = useRef(0)
  const driverRef = useRef(null)
  const stageRef = useRef(null)

  const status = pickup?.status
  const active = status === 'assigned' || status === 'in_transit'
  const hasGps = typeof navigator !== 'undefined' && Boolean(navigator.geolocation)
  const gps = hasGps ? gpsState : 'off'
  // Each leg plans its route afresh from wherever the driver is
  const routeFrom = routeStart && status && routeStart.stage === status ? routeStart.point : null
  useEffect(() => {
    stageRef.current = status
  }, [status])

  const load = useCallback(async () => {
    const data = await getTracking(id)
    setPickup(data)
    return data
  }, [id])

  // Load, then keep in step with the server (another tab, or expiry)
  useEffect(() => {
    let alive = true
    getTracking(id)
      .then((data) => {
        if (!alive) return
        setPickup(data)
        if (isPoint(data?.driverLocation)) {
          setDriver(data.driverLocation)
          setDriverAt(data.driverLocationAt || null)
        }
      })
      .catch((err) => alive && setError(err.message || 'We couldn’t load this delivery.'))
      .finally(() => alive && setLoading(false))

    const poll = setInterval(() => {
      getTracking(id)
        .then((data) => alive && setPickup(data))
        .catch(() => {
          /* keep the last good state */
        })
    }, POLL_MS)
    return () => {
      alive = false
      clearInterval(poll)
    }
  }, [id])

  // Live GPS while the delivery is under way. Only real fixes are shown or sent.
  useEffect(() => {
    if (!active || !hasGps) return undefined

    const pickupId = pickup?._id
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const fix = fromPosition(pos)
        if (fix.accuracy > MAX_ACCURACY_M) return
        setGps('gps')
        driverRef.current = fix
        setDriver({ lat: fix.lat, lng: fix.lng })
        setDriverAt(new Date().toISOString())
        setRouteStart((prev) => {
          const stage = stageRef.current
          const keep = prev?.stage === stage && distanceKm(prev.point, fix) <= REROUTE_KM
          return keep ? prev : { stage, point: { lat: fix.lat, lng: fix.lng } }
        })

        const now = Date.now()
        if (pickupId && now - lastSentRef.current >= SEND_EVERY_MS) {
          lastSentRef.current = now
          updateDriverLocation(pickupId, fix).catch(() => {
            /* a missed update is fine; the next fix tries again */
          })
        }
      },
      (err) => {
        // 1 = permission denied; anything else may recover on its own
        if (err.code === 1 || !driverRef.current) setGps('off')
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    )
    return () => navigator.geolocation.clearWatch(watchId)
  }, [pickup?._id, active, hasGps])

  /** Run a step; when the server says "you're not there", ask before forcing it. */
  async function runStep(kind, action) {
    if (!pickup?._id || busy) return
    setBusy(kind)
    setError('')
    setNotice('')
    try {
      const here = driverRef.current
      try {
        return await action(here, false)
      } catch (err) {
        if (err.details?.code !== 'TOO_FAR') throw err
        const place = kind === 'collect' ? 'the donor' : 'the receiver'
        const ok = window.confirm(
          `${err.message} You don’t seem to be at ${place} yet.\n\nContinue anyway?`
        )
        if (!ok) return null
        return await action(here, true)
      }
    } catch (err) {
      setError(err.message || 'That didn’t work. Try again.')
      if (err.details?.code === 'WRONG_CODE') setTyped((prev) => ({ ...prev, value: '' }))
      if (err.details?.code === 'EXPIRED') await load().catch(() => {})
      return null
    } finally {
      setBusy('')
    }
  }

  async function handleCollect() {
    const updated = await runStep('collect', (here, force) =>
      collectPickup(pickup._id, here, { force, code })
    )
    if (updated) {
      setPickup(updated)
      setNotice('Food collected. The route now goes to the receiver.')
    }
  }

  async function handleDeliver() {
    const done = await runStep('deliver', (here, force) =>
      completePickup(pickup._id, here, { force, code })
    )
    if (done) navigate(`/receipt/${pickup.trackingId}`, { replace: true })
  }

  async function handleRelease() {
    const ok = window.confirm(
      'Give this job back? It goes back on the Deliveries board for another driver.'
    )
    if (!ok) return
    const released = await runStep('release', () => releasePickup(pickup._id))
    if (released) navigate('/delivery', { replace: true })
  }

  const code = status && typed.stage === status ? typed.value : ''
  const stage = pickupStage(pickup)
  const toPickup = status === 'assigned'
  const target = toPickup ? pickup?.pickupLocation : pickup?.dropoffLocation
  const targetApprox = toPickup ? pickup?.pickupApproximate : pickup?.dropoffApproximate
  const targetAddress = toPickup ? pickup?.pickupAddress || pickup?.locationLabel : pickup?.dropoffAddress
  const targetName = toPickup ? pickup?.donorName : pickup?.recipientLabel || 'the receiver'
  const directions = active ? directionsUrl(target, targetAddress, targetApprox) : null
  const targetPhone = active ? (toPickup ? pickup?.contacts?.donor : pickup?.contacts?.receiver) : null

  // Only a real position gives a real distance; on the way to the donor the
  // server's figure is the donor-to-receiver trip until the driver is located
  const kmLeft = !active || targetApprox
    ? null
    : driver
      ? distanceKm(driver, target)
      : toPickup
        ? null
        : pickup?.distanceKm ?? null
  const mapMode =
    status === 'completed' ? 'done' : status === 'expired' || status === 'cancelled' ? status : gps
  const info = pickup?.driver || {}
  const vehicle = [VEHICLES[info.vehicleType] || info.vehicleType, info.vehicleNumber]
    .filter(Boolean)
    .join(' · ')
  const journey = (pickup?.journey || []).map((step, index) => ({
    id: `step-${index}`,
    title: step.title,
    detail: step.detail,
    time: step.timeLabel,
    status: step.status,
    badge: step.badge,
  }))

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
            <>
              <ReportProblem pickup={pickup} />
              <Link to="/contact" className="ui-btn ui-btn--outline ui-btn--sm">
                <LifeBuoy size={15} strokeWidth={1.8} />
                Get help
              </Link>
            </>
          }
        />

        {error && (
          <div className="ui-alert ui-alert--danger tracking-page__alert" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}
        {notice && (
          <div className="ui-alert ui-alert--success tracking-page__alert" role="status">
            <CheckCircle2 size={16} strokeWidth={1.8} />
            <span>{notice}</span>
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
            <TrackingMap pickup={pickup} driver={active ? driver : null} routeFrom={routeFrom} mode={mapMode} />

            <aside className="tracking-page__panel">
              <section className="app-panel tracking-status">
                <span className={`ui-badge ui-badge--${stage.tone}`}>{stage.label}</span>

                {active && (
                  <>
                    <p className="tracking-status__big">
                      {kmLeft != null ? `${formatKm(kmLeft)} to ${targetName}` : `Head to ${targetName}`}
                    </p>
                    {targetAddress && <p className="ui-small">{targetAddress}</p>}

                    {targetApprox && (
                      <p className="ui-hint tracking-status__warn">
                        <AlertTriangle size={14} strokeWidth={1.8} aria-hidden="true" />
                        We couldn’t pin this address exactly. Go by the address, not the map pin.
                      </p>
                    )}

                    {directions && (
                      <a
                        href={directions}
                        target="_blank"
                        rel="noreferrer"
                        className="ui-btn ui-btn--outline ui-btn--block"
                      >
                        <ExternalLink size={15} strokeWidth={1.8} />
                        Directions in Google Maps
                      </a>
                    )}

                    {targetPhone && (
                      <a
                        href={`tel:${targetPhone.replace(/[^\d+]/g, '')}`}
                        className="ui-btn ui-btn--outline ui-btn--block"
                      >
                        <Phone size={15} strokeWidth={1.8} />
                        Call {targetName}
                      </a>
                    )}

                    <label className="ui-field tracking-status__code">
                      <span className="ui-label">
                        {toPickup ? 'Donor’s handover code' : 'Receiver’s handover code'}
                      </span>
                      <input
                        className="ui-input"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={4}
                        placeholder="4 digits"
                        value={code}
                        onChange={(e) =>
                          setTyped({ stage: status, value: e.target.value.replace(/\D/g, '').slice(0, 4) })
                        }
                      />
                      <span className="ui-hint">
                        Ask {targetName} for it when you {toPickup ? 'collect' : 'hand over'} the food. It
                        confirms you were there.
                      </span>
                    </label>

                    {toPickup ? (
                      <button
                        type="button"
                        className="ui-btn ui-btn--primary ui-btn--block"
                        onClick={handleCollect}
                        disabled={Boolean(busy)}
                      >
                        <Package size={16} strokeWidth={1.8} />
                        {busy === 'collect' ? 'Saving…' : 'I’ve collected the food'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="ui-btn ui-btn--primary ui-btn--block"
                        onClick={handleDeliver}
                        disabled={Boolean(busy)}
                      >
                        <CheckCircle2 size={16} strokeWidth={1.8} />
                        {busy === 'deliver' ? 'Saving…' : 'Mark as delivered'}
                      </button>
                    )}

                    <p className="ui-hint">
                      {gps === 'gps'
                        ? `Sharing your location · updated ${ageLabel(driverAt)}. Keep this page open while you drive.`
                        : gps === 'off'
                          ? 'Location is off, so we can’t check you’re at the stop. Turn it on in your browser to share your position.'
                          : 'Finding your location…'}
                    </p>

                    {toPickup && (
                      <button
                        type="button"
                        className="ui-btn ui-btn--ghost ui-btn--sm tracking-status__release"
                        onClick={handleRelease}
                        disabled={Boolean(busy)}
                      >
                        <Undo2 size={14} strokeWidth={1.8} />
                        Give this job back
                      </button>
                    )}
                  </>
                )}

                {status === 'completed' && (
                  <>
                    <p className="tracking-status__big">
                      Delivered to {pickup.recipientLabel || 'the receiver'}
                    </p>
                    <Link to={`/receipt/${pickup.trackingId}`} className="ui-btn ui-btn--primary ui-btn--block">
                      View receipt
                    </Link>
                  </>
                )}

                {status === 'cancelled' && (
                  <p className="tracking-status__big">
                    {pickup.closedReason || 'This delivery was called off'}. You don’t need to go. Find
                    another job on the Deliveries board.
                  </p>
                )}

                {status === 'expired' && (
                  <p className="tracking-status__big">
                    This food passed its expiry before it was delivered, so the job was closed. Don’t
                    hand it over.
                  </p>
                )}
              </section>

              <section className="app-panel">
                <h2 className="app-panel__title tracking-page__panel-title">Delivery</h2>
                <SafetyTags item={pickup} className="tracking-page__safety" />
                <ul className="tracking-details">
                  <li>
                    <Package size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      {[pickup.itemLabel, loadLabel(pickup)].filter(Boolean).join(' · ')}
                    </span>
                  </li>
                  <li>
                    <MapPin size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      From {pickup.donorName}
                      {pickup.pickupAddress || pickup.locationLabel
                        ? `, ${pickup.pickupAddress || pickup.locationLabel}`
                        : ''}
                    </span>
                  </li>
                  <li>
                    <Navigation size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      To {pickup.recipientLabel || 'the receiver'}
                      {pickup.dropoffAddress ? `, ${pickup.dropoffAddress}` : ''}
                    </span>
                  </li>
                  {(info.name || vehicle) && (
                    <li>
                      <Truck size={15} strokeWidth={1.7} aria-hidden="true" />
                      <span>{[info.name, vehicle].filter(Boolean).join(' · ')}</span>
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
