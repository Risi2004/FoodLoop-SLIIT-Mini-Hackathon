import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Truck } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import { getAdminOverview } from '../../api/admin'
import './Admin.css'

const ROLES = [
  { key: 'DONOR', label: 'Donors' },
  { key: 'RECEIVER', label: 'Receivers' },
  { key: 'DRIVER', label: 'Drivers' },
]

const STATUSES = [
  { key: 'VERIFIED', label: 'Approved' },
  { key: 'PENDING', label: 'Waiting' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'SUSPENDED', label: 'Suspended' },
]

const DELIVERY_STATUS = { assigned: 'Driver on the way', in_transit: 'Food on board' }

export default function AdminDashboard() {
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    getAdminOverview()
      .then((data) => live && setOverview(data))
      .catch((err) => live && setError(err.message || 'We couldn’t load the overview.'))
    return () => {
      live = false
    }
  }, [])

  return (
    <div className="app-page admin-page">
      <div className="ui-container">
        <AppHead
          title="Overview"
          subtitle="Who’s waiting for approval, and what’s happening with food right now."
          actions={
            <Link to="/admin/users" className="ui-btn ui-btn--primary">
              Review accounts
            </Link>
          }
        />

        {error && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        {!overview && !error && (
          <div className="app-stats" aria-label="Loading overview">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="app-stat ui-skeleton admin-page__skeleton" />
            ))}
          </div>
        )}

        {overview && (
          <>
            <div className="app-stats">
              <Link to="/admin/users" className="app-stat admin-page__stat-link">
                <span className="app-stat__label">Waiting for approval</span>
                <strong className="app-stat__value">{overview.waitingForApproval}</strong>
                <span className="app-stat__note">New accounts to check</span>
              </Link>
              <Link to="/admin/reports" className="app-stat admin-page__stat-link">
                <span className="app-stat__label">Open reports</span>
                <strong className="app-stat__value">{overview.openReports ?? 0}</strong>
                <span className="app-stat__note">Problems to look into</span>
              </Link>
              <div className="app-stat">
                <span className="app-stat__label">Open donations</span>
                <strong className="app-stat__value">{overview.activeDonations}</strong>
                <span className="app-stat__note">Food still up for claiming</span>
              </div>
              <div className="app-stat">
                <span className="app-stat__label">Waiting for a driver</span>
                <strong className="app-stat__value">{overview.deliveries.waitingForDriver}</strong>
                <span className="app-stat__note">Claimed, not yet picked up by anyone</span>
              </div>
              <div className="app-stat">
                <span className="app-stat__label">Deliveries under way</span>
                <strong className="app-stat__value">{overview.deliveries.inProgress}</strong>
                <span className="app-stat__note">{overview.deliveries.completed} completed so far</span>
              </div>
            </div>

            <div className="admin-page__grid">
              <section className="app-panel">
                <div className="app-panel__head">
                  <h2 className="app-panel__title">Accounts</h2>
                  <Link to="/admin/users" className="app-panel__link">Manage</Link>
                </div>
                <div className="admin-table__wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Role</th>
                        {STATUSES.map((s) => (
                          <th key={s.key} scope="col">{s.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {ROLES.map((r) => (
                        <tr key={r.key}>
                          <th scope="row">{r.label}</th>
                          {STATUSES.map((s) => (
                            <td key={s.key}>{overview.accounts[r.key]?.[s.key] ?? 0}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="app-panel">
                <div className="app-panel__head">
                  <h2 className="app-panel__title">Deliveries under way</h2>
                </div>
                {overview.inProgress.length === 0 ? (
                  <EmptyState icon={Truck} title="Nothing on the road" text="Deliveries a driver has taken on show here until they’re done." />
                ) : (
                  <ul className="admin-list">
                    {overview.inProgress.map((p) => (
                      <li key={p.trackingId}>
                        <div>
                          <strong>{p.itemLabel}</strong>
                          <span className="ui-small">
                            {p.donorName} → {p.recipientLabel || 'receiver'}
                            {p.driverName ? ` · ${p.driverName}` : ''}
                          </span>
                        </div>
                        <span className="ui-badge ui-badge--blue">{DELIVERY_STATUS[p.status] || p.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
