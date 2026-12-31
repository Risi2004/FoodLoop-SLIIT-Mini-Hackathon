import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertCircle, MapPin, Navigation, Package, Phone, Truck } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import TrackingMap from '../components/tracking/TrackingMap'
import LiveJourney from '../components/tracking/LiveJourney'
import { getTracking } from '../api/pickups'
import { ageLabel, isPoint } from '../utils/geo'
import { formatKm, pickupStage } from '../utils/pickups'
import './Tracking.css'
import ReportProblem from '../components/delivery/ReportProblem'

const VEHICLES = { scooter: 'Scooter', motorcycle: 'Motorcycle', car: 'Car', truck: 'Truck' }
const POLL_MS = 10000
// A position older than this isn't shown as live
const LIVE_FOR_MS = 2 * 60 * 1000
const FINISHED = ['completed', 'expired', 'cancelled']

/** What's happening, in a sentence, for the receiver or donor watching. */
function headline(pickup, role) {
  const driver = pickup.driver?.name || 'The driver'
  const recipient = pickup.recipientLabel || 'the receiver'
  switch (pickup.status) {
    case 'assigned':
      return role === 'donor'
        ? `${driver} is on the way to collect it from you`
        : `${driver} is on the way to collect it from ${pickup.donorName}`
    case 'in_transit':
      return role === 'donor'
        ? `${driver} has collected it and is taking it to ${recipient}`
        : `${driver} has the food and is on the way to you`
    case 'completed':
      return `Delivered to ${recipient}`
    case 'expired':
    case 'cancelled':
      return pickup.closedReason || 'This delivery was closed'
    default:
      return 'Waiting for a driver to accept the job'
  }
}

/**
 * Read-only view of one delivery for the receiver waiting for it, or the donor
 * handing it over: where the driver is, roughly how long, and a number to call.
 */
export default function FollowDelivery() {
  const { trackingId } = useParams()
  const [state, setState] = useState({ pickup: null, loading: true, error: '', loadedAt: 0 })

  useEffect(() => {
    let alive = true
    let timer = null
    async function tick() {
      try {
        const data = await getTracking(trackingId)
        if (!alive) return
        setState({ pickup: data, loading: false, error: '', loadedAt: Date.now() })
        if (!FINISHED.includes(data.status)) timer = setTimeout(tick, POLL_MS)
      } catch (err) {
        if (!alive) return
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err.message || 'We couldn’t load this delivery. Try again in a moment.',
        }))
        timer = setTimeout(tick, POLL_MS * 3)
      }
    }
    tick()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [trackingId])

  const { pickup, loading, error, loadedAt } = state
  const role = pickup?.viewerRole
  const back =
    role === 'donor'
      ? { to: '/donor/donations', label: 'My donations' }
      : { to: '/receiver/claims', label: 'My claims' }

  const driverAt = pickup?.driverLocationAt ? new Date(pickup.driverLocationAt).getTime() : 0
  const live = isPoint(pickup?.driverLocation) && loadedAt - driverAt < LIVE_FOR_MS
  const moving = pickup && ['assigned', 'in_transit'].includes(pickup.status)
  const mapMode =
    pickup?.status === 'completed'
      ? 'done'
      : FINISHED.includes(pickup?.status)
        ? pickup.status
        : live
          ? 'following'
          : 'nosignal'
  const stage = pickupStage(pickup)
  const info = pickup?.driver || {}
  const vehicle = [VEHICLES[info.vehicleType] || info.vehicleType, info.vehicleNumber].filter(Boolean).join(' · ')
  const phone = pickup?.contacts?.driver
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
              : `Tracking ${trackingId}`
          }
          back={back}
          actions={<ReportProblem pickup={pickup} />}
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
              driver={moving && isPoint(pickup.driverLocation) ? pickup.driverLocation : null}
              mode={mapMode}
              viewer="follower"
            />

            <aside className="tracking-page__panel">
              <section className="app-panel tracking-status">
                <span className={`ui-badge ui-badge--${stage.tone}`}>{stage.label}</span>
                <p className="tracking-status__big">{headline(pickup, role)}</p>

                {moving && live && pickup.etaMinutes != null && (
                  <p className="ui-small">
                    About {pickup.etaMinutes} min
                    {pickup.distanceKm != null ? ` · ${formatKm(pickup.distanceKm)}` : ''} to{' '}
                    {pickup.status === 'assigned' ? pickup.donorName : pickup.recipientLabel || 'the receiver'}
                  </p>
                )}
                {moving && (
                  <p className="ui-hint">
                    {live
                      ? `Driver’s position updated ${ageLabel(driverAt, loadedAt)}.`
                      : driverAt
                        ? `No fresh position from the driver since ${ageLabel(driverAt, loadedAt)}. They may have location off.`
                        : 'The driver hasn’t shared their position yet.'}
                  </p>
                )}

                {moving && phone && (
                  <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="ui-btn ui-btn--outline ui-btn--block">
                    <Phone size={15} strokeWidth={1.8} />
                    Call {info.name || 'the driver'}
                  </a>
                )}

                {pickup.status === 'completed' && (
                  <Link to={`/receipt/${pickup.trackingId}`} className="ui-btn ui-btn--primary ui-btn--block">
                    View receipt
                  </Link>
                )}
              </section>

              <section className="app-panel">
                <h2 className="app-panel__title tracking-page__panel-title">Delivery</h2>
                <ul className="tracking-details">
                  <li>
                    <Package size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>{pickup.itemLabel}</span>
                  </li>
                  <li>
                    <MapPin size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>
                      From {pickup.donorName}
                      {pickup.pickupAddress ? `, ${pickup.pickupAddress}` : ''}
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
