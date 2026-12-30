import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, Clock, MapPin, Package, Truck } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import EmptyState from '../components/ui/EmptyState'
import { getMyDriver } from '../api/drivers'
import { getAvailablePickups, getMyPickups } from '../api/pickups'
import { useAuth } from '../context/AuthContext'
import { displayNameOf } from '../utils/profile'
import { formatKm, pickupStage, loadLabel } from '../utils/pickups'
import './Home.css'

export default function Home() {
  const { user } = useAuth()
  const [state, setState] = useState({
    driver: null,
    available: [],
    inTransit: [],
    loading: true,
    error: '',
  })

  useEffect(() => {
    let active = true
    Promise.all([getMyDriver(), getAvailablePickups(), getMyPickups()])
      .then(([driver, available, mine]) => {
        if (!active) return
        setState({
          driver,
          available: available?.pickups || [],
          inTransit: mine?.inTransit || [],
          loading: false,
          error: '',
        })
      })
      .catch((err) => {
        if (!active) return
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err.message || 'We couldn’t load your pickups. Try again in a moment.',
        }))
      })
    return () => {
      active = false
    }
  }, [])

  const { driver, available, inTransit, loading, error } = state
  const name = driver?.name || displayNameOf(user)
  const stats = driver?.stats || {}
  const current = inTransit[0]
  const show = (value) => (loading || error ? '–' : value)

  return (
    <div className="app-page driver-home">
      <div className="ui-container">
        <AppHead
          title={`Hello, ${name}`}
          subtitle="Pick up claimed food and bring it to the people who asked for it."
          actions={
            <Link to="/delivery" className="ui-btn ui-btn--primary">
              <Truck size={16} strokeWidth={1.8} />
              Find pickups
            </Link>
          }
        />

        {error && (
          <div className="ui-alert ui-alert--danger driver-home__error" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        <div className="app-stats driver-home__stats">
          <div className="app-stat">
            <span className="app-stat__label">Waiting for a driver</span>
            <strong className="app-stat__value">{show(available.length)}</strong>
            <span className="app-stat__note">Pickups you can take</span>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Deliveries done</span>
            <strong className="app-stat__value">{show(stats.deliveriesCompleted ?? 0)}</strong>
            <span className="app-stat__note">All time</span>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Distance driven</span>
            <strong className="app-stat__value">{show(formatKm(stats.distanceKm ?? 0))}</strong>
            <span className="app-stat__note">Pickup to drop-off</span>
          </div>
        </div>

        <div className="driver-home__grid">
          <section className="app-panel">
            <div className="app-panel__head">
              <h2 className="app-panel__title">Current delivery</h2>
              {inTransit.length > 1 && (
                <Link to="/my-pickups" className="app-panel__link">
                  {inTransit.length} in progress
                </Link>
              )}
            </div>

            {loading && <div className="ui-skeleton driver-home__skeleton" />}

            {!loading && !error && !current && (
              <EmptyState
                icon={Package}
                title="Nothing on the way"
                text="Choose a pickup and it will show here until you mark it delivered."
              >
                <Link to="/delivery" className="ui-btn ui-btn--primary ui-btn--sm">
                  See available pickups
                  <ArrowRight size={15} strokeWidth={1.8} />
                </Link>
              </EmptyState>
            )}

            {!loading && current && (
              <div className="driver-current">
                <div className="driver-current__top">
                  <div>
                    <span className={`ui-badge ui-badge--${pickupStage(current).tone}`}>
                      {pickupStage(current).label}
                    </span>
                    <h3 className="driver-current__name">{current.donorName}</h3>
                    <p className="ui-small">
                      {[current.itemLabel, loadLabel(current)].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <span className="ui-small driver-current__id">{current.trackingId}</span>
                </div>
                <ul className="driver-current__meta">
                  <li>
                    <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
                    {current.status === 'assigned'
                      ? `Collect from ${current.pickupAddress || current.locationLabel || current.donorName}`
                      : `To ${current.recipientLabel || 'the receiver'}`}
                  </li>
                  {current.etaMinutes != null && current.driverLocationAt && (
                    <li>
                      <Clock size={14} strokeWidth={1.7} aria-hidden="true" />
                      About {current.etaMinutes} min to the{' '}
                      {current.status === 'assigned' ? 'pickup' : 'drop-off'}
                    </li>
                  )}
                </ul>
                <Link to={`/tracking/${current.trackingId}`} className="ui-btn ui-btn--primary ui-btn--sm">
                  {current.status === 'assigned' ? 'Open route to the pickup' : 'Open route and finish delivery'}
                  <ArrowRight size={15} strokeWidth={1.8} />
                </Link>
              </div>
            )}
          </section>

          <aside className="app-panel driver-home__how">
            <h2 className="app-panel__title">How a delivery works</h2>
            <ol>
              <li>
                <span className="driver-home__num">1</span>
                <span>
                  Pick a pickup from <Link to="/delivery">Deliveries</Link>.
                </span>
              </li>
              <li>
                <span className="driver-home__num">2</span>
                <span>Follow the route to the donor and tap “I’ve collected the food”.</span>
              </li>
              <li>
                <span className="driver-home__num">3</span>
                <span>Follow the route to the receiver and mark it delivered.</span>
              </li>
            </ol>
          </aside>
        </div>
      </div>
    </div>
  )
}
