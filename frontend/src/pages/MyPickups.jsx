import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, History, Truck } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import EmptyState from '../components/ui/EmptyState'
import PickupRow from '../components/pickups/PickupRow'
import { getMyDriver } from '../api/drivers'
import { getMyPickups } from '../api/pickups'
import { formatKm } from '../utils/pickups'
import './MyPickups.css'

export default function MyPickups() {
  const [state, setState] = useState({
    stats: null,
    inTransit: [],
    completed: [],
    loading: true,
    error: '',
  })

  useEffect(() => {
    let active = true
    Promise.all([getMyDriver(), getMyPickups()])
      .then(([driver, pickups]) => {
        if (!active) return
        setState({
          stats: driver?.stats || {},
          inTransit: pickups?.inTransit || [],
          completed: pickups?.completed || [],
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

  const { stats, inTransit, completed, loading, error } = state
  const show = (value) => (loading || error ? '–' : value)

  return (
    <div className="app-page my-pickups">
      <div className="ui-container">
        <AppHead
          title="My pickups"
          subtitle="Deliveries you’ve taken on, and the ones you’ve finished."
          actions={
            <Link to="/delivery" className="ui-btn ui-btn--outline">
              Find more pickups
            </Link>
          }
        />

        {error && (
          <div className="ui-alert ui-alert--danger my-pickups__error" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        <div className="app-stats my-pickups__stats">
          <div className="app-stat">
            <span className="app-stat__label">Deliveries done</span>
            <strong className="app-stat__value">{show(stats?.deliveriesCompleted ?? 0)}</strong>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Distance driven</span>
            <strong className="app-stat__value">{show(formatKm(stats?.distanceKm ?? 0))}</strong>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Meals delivered</span>
            <strong className="app-stat__value">{show(stats?.mealsSaved ?? 0)}</strong>
            <span className="app-stat__note">From donors’ estimates</span>
          </div>
        </div>

        <section className="app-panel my-pickups__section">
          <div className="app-panel__head">
            <h2 className="app-panel__title">In progress</h2>
          </div>
          {loading ? (
            <div className="ui-skeleton my-pickups__skeleton" />
          ) : inTransit.length === 0 ? (
            <EmptyState
              icon={Truck}
              title="Nothing in progress"
              text="Take a pickup from Deliveries and it will show here until it’s delivered."
            />
          ) : (
            <ul className="pickup-list">
              {inTransit.map((pickup) => (
                <PickupRow key={pickup._id} pickup={pickup} />
              ))}
            </ul>
          )}
        </section>

        <section className="app-panel my-pickups__section">
          <div className="app-panel__head">
            <h2 className="app-panel__title">Finished</h2>
            {!loading && completed.length > 0 && (
              <span className="ui-small">{completed.length} in total</span>
            )}
          </div>
          {loading ? (
            <div className="ui-skeleton my-pickups__skeleton" />
          ) : completed.length === 0 ? (
            <EmptyState icon={History} title="No deliveries yet" text="Finished deliveries are listed here." />
          ) : (
            <ul className="pickup-list">
              {completed.map((pickup) => (
                <PickupRow key={pickup._id} pickup={pickup} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
