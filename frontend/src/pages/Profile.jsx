import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, History } from 'lucide-react'
import ProfileCard from '../components/ui/ProfileCard'
import EmptyState from '../components/ui/EmptyState'
import PickupRow from '../components/pickups/PickupRow'
import { getMyDriver } from '../api/drivers'
import { getMyPickups } from '../api/pickups'
import { formatKm } from '../utils/pickups'
import './Profile.css'

const VEHICLES = { scooter: 'Scooter', motorcycle: 'Motorcycle', car: 'Car', truck: 'Truck' }

export default function Profile() {
  const [state, setState] = useState({ driver: null, recent: [], loading: true, error: '' })

  useEffect(() => {
    let active = true
    Promise.all([getMyDriver(), getMyPickups()])
      .then(([driver, pickups]) => {
        if (active) {
          setState({
            driver,
            recent: (pickups?.completed || []).slice(0, 3),
            loading: false,
            error: '',
          })
        }
      })
      .catch((err) => {
        if (active) {
          setState({
            driver: null,
            recent: [],
            loading: false,
            error: err.message || 'We couldn’t load your profile. Try again in a moment.',
          })
        }
      })
    return () => {
      active = false
    }
  }, [])

  const { driver, recent, loading, error } = state

  if (loading) {
    return (
      <div className="app-page app-page--narrow">
        <div className="ui-container">
          <div className="ui-skeleton driver-profile__skeleton" />
        </div>
      </div>
    )
  }

  if (error || !driver) {
    return (
      <div className="app-page app-page--narrow">
        <div className="ui-container">
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error || 'We couldn’t find your driver profile.'}</span>
          </div>
        </div>
      </div>
    )
  }

  const stats = driver.stats || {}
  const joined = driver.joinedAt
    ? new Date(driver.joinedAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : ''
  const vehicle = [VEHICLES[driver.vehicleType] || driver.vehicleType, driver.vehicleNumber]
    .filter(Boolean)
    .join(' · ')

  return (
    <div className="app-page app-page--narrow driver-profile">
      <div className="ui-container">
        <ProfileCard
          name={driver.name}
          roleLabel={joined ? `Volunteer driver · Joined ${joined}` : 'Volunteer driver'}
          editTo="/profile/edit"
          details={[
            { label: 'Email', value: driver.email },
            { label: 'Phone', value: driver.contactNo },
            { label: 'Area', value: driver.address },
            { label: 'Vehicle', value: vehicle },
          ]}
        />

        <section className="driver-profile__section">
          <h2 className="app-panel__title driver-profile__heading">Your deliveries</h2>
          <div className="app-stats">
            <div className="app-stat">
              <span className="app-stat__label">Deliveries done</span>
              <strong className="app-stat__value">{stats.deliveriesCompleted ?? 0}</strong>
            </div>
            <div className="app-stat">
              <span className="app-stat__label">Distance driven</span>
              <strong className="app-stat__value">{formatKm(stats.distanceKm ?? 0)}</strong>
            </div>
            <div className="app-stat">
              <span className="app-stat__label">Meals delivered</span>
              <strong className="app-stat__value">{stats.mealsSaved ?? 0}</strong>
              <span className="app-stat__note">From donors’ estimates</span>
            </div>
          </div>
        </section>

        <section className="app-panel driver-profile__section">
          <div className="app-panel__head">
            <h2 className="app-panel__title">Recent deliveries</h2>
            {recent.length > 0 && (
              <Link to="/my-pickups" className="app-panel__link">
                View all
              </Link>
            )}
          </div>
          {recent.length === 0 ? (
            <EmptyState icon={History} title="No deliveries yet" text="Finished deliveries show up here." />
          ) : (
            <ul className="pickup-list">
              {recent.map((pickup) => (
                <PickupRow key={pickup._id} pickup={pickup} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
