import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, CalendarDays, Search, Store, UtensilsCrossed } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import { getActiveDonations } from '../../api/donationApi'
import { useAuth } from '../../context/AuthContext'
import useMyClaims from '../../hooks/useMyClaims'
import { claimStatus } from '../../utils/claims'
import { expiryLabel, formatDate } from '../../utils/donations'
import { displayNameOf, readStoredUser } from '../../utils/profile'
import './ReceiverHome.css'

const DAY = 24 * 60 * 60 * 1000

export default function ReceiverHome() {
  const { user } = useAuth()
  const name = displayNameOf({ ...readStoredUser(), ...user })
  const { claims, loading: claimsLoading } = useMyClaims()
  const [state, setState] = useState({ donations: [], loading: true, error: '', loadedAt: 0 })

  useEffect(() => {
    let active = true
    getActiveDonations()
      .then((res) => {
        if (active) {
          setState({
            donations: Array.isArray(res.data) ? res.data : [],
            loading: false,
            error: '',
            loadedAt: Date.now(),
          })
        }
      })
      .catch((err) => {
        if (active) {
          setState({
            donations: [],
            loading: false,
            error: err.response?.data?.error || 'We couldn’t load available food. Try again in a moment.',
            loadedAt: Date.now(),
          })
        }
      })
    return () => {
      active = false
    }
  }, [])

  const { donations, loading, error, loadedAt } = state
  const soon = donations.filter(
    (d) => d.expiryDate && new Date(d.expiryDate).getTime() - loadedAt <= 2 * DAY
  ).length
  const show = (n) => (loading || error ? '–' : n)

  return (
    <div className="app-page receiver-home">
      <div className="ui-container">
        <AppHead
          title={`Hello, ${name}`}
          subtitle="Here’s what’s available to claim today."
          actions={
            <Link to="/receiver/find" className="ui-btn ui-btn--primary">
              <Search size={16} strokeWidth={1.8} />
              Find food
            </Link>
          }
        />

        <div className="app-stats receiver-home__stats">
          <div className="app-stat">
            <span className="app-stat__label">Available now</span>
            <strong className="app-stat__value">{show(donations.length)}</strong>
            <span className="app-stat__note">Open listings</span>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Expiring soon</span>
            <strong className="app-stat__value">{show(soon)}</strong>
            <span className="app-stat__note">Within two days</span>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Your claims</span>
            <strong className="app-stat__value">{claimsLoading ? '–' : claims.length}</strong>
            <span className="app-stat__note">
              {claims.filter((c) => claimStatus(c).key === 'delivered').length} delivered so far
            </span>
          </div>
        </div>

        <div className="receiver-home__grid">
          <section className="app-panel">
            <div className="app-panel__head">
              <h2 className="app-panel__title">Newest listings</h2>
              {donations.length > 0 && (
                <Link to="/receiver/find" className="app-panel__link">
                  See all
                </Link>
              )}
            </div>

            {loading && (
              <div className="receiver-home__loading">
                <div className="ui-skeleton" />
                <div className="ui-skeleton" />
                <div className="ui-skeleton" />
              </div>
            )}

            {!loading && error && (
              <div className="ui-alert ui-alert--danger" role="alert">
                <AlertCircle size={16} strokeWidth={1.8} />
                <span>{error}</span>
              </div>
            )}

            {!loading && !error && donations.length === 0 && (
              <EmptyState
                icon={UtensilsCrossed}
                title="No food available right now"
                text="Donors post surplus through the day. Check back a little later."
              />
            )}

            {!loading && donations.length > 0 && (
              <ul className="receiver-home__list">
                {donations.slice(0, 5).map((donation) => (
                  <li key={donation._id}>
                    <div>
                      <h3>{donation.foodName}</h3>
                      <p>
                        <span>
                          <Store size={13} strokeWidth={1.7} aria-hidden="true" />
                          {donation.donorId?.businessName || 'Community donor'}
                        </span>
                        <span>
                          <CalendarDays size={13} strokeWidth={1.7} aria-hidden="true" />
                          {expiryLabel(donation.expiryDate, loadedAt)}
                        </span>
                      </p>
                    </div>
                    <span className="receiver-home__qty">
                      <strong>{donation.remainingQuantity}</strong> {donation.unit}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <aside className="app-panel">
            <div className="app-panel__head">
              <h2 className="app-panel__title">Your recent claims</h2>
              {claims.length > 0 && (
                <Link to="/receiver/claims" className="app-panel__link">
                  View all
                </Link>
              )}
            </div>
            {claimsLoading ? (
              <div className="ui-skeleton receiver-home__claims-skeleton" />
            ) : claims.length === 0 ? (
              <div className="receiver-home__no-claims">
                <p className="ui-body">You haven’t claimed anything yet.</p>
                <Link to="/receiver/find" className="ui-btn ui-btn--outline ui-btn--sm">
                  Browse food
                  <ArrowRight size={15} strokeWidth={1.8} />
                </Link>
              </div>
            ) : (
              <ul className="receiver-home__claims">
                {claims.slice(0, 4).map((claim) => {
                  const status = claimStatus(claim)
                  return (
                    <li key={claim._id}>
                      <span className="receiver-home__claim-name">{claim.foodName}</span>
                      <span className="ui-small">
                        {claim.quantity} {claim.unit} · {formatDate(claim.claimedAt)}
                      </span>
                      <span className={`ui-badge ui-badge--${status.tone}`}>{status.label}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </aside>
        </div>
      </div>
    </div>
  )
}
