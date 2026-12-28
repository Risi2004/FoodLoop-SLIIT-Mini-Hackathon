import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CalendarDays, ClipboardList, MapPin, Search, Store } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import HandoverCode from '../../components/ui/HandoverCode'
import useMyClaims from '../../hooks/useMyClaims'
import { claimStatus } from '../../utils/claims'
import { formatDate } from '../../utils/donations'
import './MyClaims.css'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'waiting', label: 'Waiting for a driver' },
  { key: 'on_the_way', label: 'On the way' },
  { key: 'delivered', label: 'Delivered' },
]

export default function MyClaims() {
  const { claims, loading, error } = useMyClaims()
  const [filter, setFilter] = useState('all')

  const withStatus = claims.map((claim) => ({ claim, status: claimStatus(claim) }))
  const countOf = (key) =>
    key === 'all' ? withStatus.length : withStatus.filter((c) => c.status.key === key).length
  const shown = withStatus.filter((c) => filter === 'all' || c.status.key === filter)

  return (
    <div className="app-page my-claims">
      <div className="ui-container">
        <AppHead
          title="My claims"
          subtitle="Food you’ve claimed, and where each delivery is up to."
          actions={
            <Link to="/receiver/find" className="ui-btn ui-btn--primary">
              <Search size={16} strokeWidth={1.8} />
              Find food
            </Link>
          }
        />

        {loading && (
          <div className="app-panel my-claims__loading">
            {[0, 1, 2].map((n) => (
              <div key={n} className="ui-skeleton" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        {!loading && !error && claims.length === 0 && (
          <EmptyState
            icon={ClipboardList}
            title="No claims yet"
            text="When you claim food on Find food, it shows up here with its delivery status."
          >
            <Link to="/receiver/find" className="ui-btn ui-btn--primary ui-btn--sm">
              Find food
            </Link>
          </EmptyState>
        )}

        {!loading && claims.length > 0 && (
          <>
            <div className="ui-tabs my-claims__filters" role="group" aria-label="Filter by status">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={filter === f.key ? 'is-active' : ''}
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                  <span className="ui-tabs__count">{countOf(f.key)}</span>
                </button>
              ))}
            </div>

            <section className="app-panel">
              {shown.length === 0 ? (
                <p className="ui-body my-claims__none">No claims with this status.</p>
              ) : (
                <ul className="claim-list">
                  {shown.map(({ claim, status }) => (
                    <li key={claim._id} className="claim-row">
                      <div className="claim-row__main">
                        <div className="claim-row__title">
                          <h3>{claim.foodName}</h3>
                          <span className={`ui-badge ui-badge--${status.tone}`}>{status.label}</span>
                        </div>
                        <ul className="claim-row__meta">
                          {claim.donorName && (
                            <li>
                              <Store size={14} strokeWidth={1.7} aria-hidden="true" />
                              {claim.donorName}
                            </li>
                          )}
                          {claim.pickupAddress && (
                            <li>
                              <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
                              {claim.pickupAddress}
                            </li>
                          )}
                          <li>
                            <CalendarDays size={14} strokeWidth={1.7} aria-hidden="true" />
                            Claimed {formatDate(claim.claimedAt)}
                          </li>
                        </ul>
                        <HandoverCode code={claim.handoverCode}>
                          Give this to the driver when they hand the food over. It confirms the delivery reached you.
                        </HandoverCode>
                      </div>
                      <div className="claim-row__side">
                        <p className="claim-row__qty">
                          <strong>{claim.quantity}</strong> {claim.unit}
                        </p>
                        {claim.trackingId && status.key === 'delivered' && (
                          <Link to={`/receipt/${claim.trackingId}`} className="app-panel__link">
                            View receipt
                          </Link>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
