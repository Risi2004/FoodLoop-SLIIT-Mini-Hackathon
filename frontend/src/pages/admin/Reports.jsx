import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import { listReports, resolveReport, reviewAccount } from '../../api/admin'
import { timeAgo } from '../../utils/notifications'
import './Admin.css'

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'resolved', label: 'Closed' },
]

const ROLE = { donor: 'Donor', receiver: 'Receiver', driver: 'Driver' }
const STATUS = { VERIFIED: 'Approved', PENDING: 'Waiting', REJECTED: 'Rejected', SUSPENDED: 'Suspended' }

export default function Reports() {
  const [tab, setTab] = useState('open')
  const [reports, setReports] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [now] = useState(() => Date.now())

  useEffect(() => {
    let live = true
    listReports(tab)
      .then((list) => {
        if (!live) return
        setReports(list)
        setError('')
      })
      .catch((err) => live && setError(err.message || 'We couldn’t load the reports.'))
    return () => {
      live = false
    }
  }, [tab])

  function showTab(key) {
    if (key === tab) return
    setReports(null)
    setNotice('')
    setTab(key)
  }

  // Suspending changes the person's status on every report about them
  function onSuspended(userId) {
    setReports((list) =>
      list.map((r) => (r.about?._id === userId ? { ...r, about: { ...r.about, status: 'SUSPENDED' } } : r))
    )
  }

  function onResolved(report, message) {
    setReports((list) => list.filter((r) => r._id !== report._id))
    setNotice(message)
  }

  return (
    <div className="app-page admin-page">
      <div className="ui-container">
        <AppHead
          title="Reports"
          subtitle="Problems people reported on their deliveries. Look into each one, then close it with a note."
          back={{ to: '/admin', label: 'Overview' }}
        />

        <div className="admin-filters">
          <div className="ui-tabs" role="group" aria-label="Filter reports">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={tab === t.key ? 'is-active' : ''}
                aria-pressed={tab === t.key}
                onClick={() => showTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {notice && (
          <div className="ui-alert ui-alert--success" role="status">
            <CheckCircle2 size={16} strokeWidth={1.8} />
            <span>{notice}</span>
          </div>
        )}

        {error && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        {!reports && !error && (
          <div className="app-panel" aria-label="Loading reports">
            <div className="ui-skeleton admin-page__row-skeleton" />
            <div className="ui-skeleton admin-page__row-skeleton" />
          </div>
        )}

        {reports && reports.length === 0 && (
          <EmptyState
            icon={ShieldCheck}
            title={tab === 'open' ? 'No open reports' : 'No closed reports yet'}
            text={tab === 'open' ? 'When someone reports a problem on a delivery, it shows up here.' : 'Reports you close are kept here.'}
          />
        )}

        {reports && reports.length > 0 && (
          <ul className="admin-accounts">
            {reports.map((report) => (
              <ReportCard key={report._id} report={report} now={now} onSuspended={onSuspended} onResolved={onResolved} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function Person({ label, person, role }) {
  if (!person) return null
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong>{person.name}</strong> · {ROLE[role] || role}
        {person.status !== 'VERIFIED' && (
          <span className={`ui-badge ui-badge--${person.status === 'SUSPENDED' ? 'danger' : 'muted'} admin-report__status`}>
            {STATUS[person.status] || person.status}
          </span>
        )}
        <br />
        <a href={`mailto:${person.email}`}>{person.email}</a>
        {person.contactNo && (
          <>
            {' · '}
            <a href={`tel:${person.contactNo}`}>{person.contactNo}</a>
          </>
        )}
      </dd>
    </div>
  )
}

function ReportCard({ report, now, onSuspended, onResolved }) {
  const [mode, setMode] = useState(null) // 'suspend' | 'close'
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const open = report.status === 'open'
  const canSuspend = open && report.about && report.about.status === 'VERIFIED'

  function start(next) {
    setMode(next)
    setError('')
    setText(next === 'suspend' ? `${report.reasonLabel} (${report.itemLabel}, ${report.trackingId})` : '')
  }

  async function submit(event) {
    event.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'suspend') {
        await reviewAccount(report.about._id, 'suspend', text.trim())
        onSuspended(report.about._id)
        setMode(null)
      } else {
        await resolveReport(report._id, text.trim())
        onResolved(report, `Report closed. ${report.reporter?.name || 'The reporter'} has been told.`)
      }
    } catch (err) {
      setError(err.message || 'That didn’t work. Try again.')
    }
    setBusy(false)
  }

  return (
    <li className="app-panel admin-account">
      <div className="admin-account__head">
        <div>
          <h2 className="admin-account__name">{report.reasonLabel}</h2>
          <p className="ui-small admin-account__meta">
            <Link to={`/receipt/${report.trackingId}`}>
              {report.itemLabel} · {report.trackingId}
            </Link>
            <span>{timeAgo(report.createdAt, now)}</span>
          </p>
        </div>
        {open && !mode && (
          <div className="admin-account__actions">
            {canSuspend && (
              <button type="button" className="ui-btn ui-btn--outline ui-btn--sm" onClick={() => start('suspend')}>
                Suspend {report.about.name}
              </button>
            )}
            <button type="button" className="ui-btn ui-btn--primary ui-btn--sm" onClick={() => start('close')}>
              Close report
            </button>
          </div>
        )}
      </div>

      <dl className="admin-account__details">
        <Person label="Reported by" person={report.reporter} role={report.reporterRole} />
        <Person label="About" person={report.about} role={report.aboutRole} />
      </dl>

      {report.details && <p className="admin-report__details">“{report.details}”</p>}
      {report.resolution && <p className="ui-small admin-account__note">Closed with: {report.resolution}</p>}

      {mode && (
        <form className="admin-account__reason" onSubmit={submit}>
          <label className="ui-field">
            <span className="ui-label">
              {mode === 'suspend'
                ? `Why suspend ${report.about.name}? They’ll see this, and their open listings, claims or jobs will close.`
                : `What did you do? ${report.reporter?.name || 'The reporter'} will see this.`}
            </span>
            <textarea className="ui-input" rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          </label>
          <div className="admin-account__actions">
            <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" disabled={busy} onClick={() => setMode(null)}>
              Cancel
            </button>
            <button type="submit" className="ui-btn ui-btn--primary ui-btn--sm" disabled={busy || !text.trim()}>
              {mode === 'suspend' ? 'Suspend account' : 'Close report'}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="ui-alert ui-alert--danger" role="alert">
          <AlertCircle size={16} strokeWidth={1.8} />
          <span>{error}</span>
        </div>
      )}
    </li>
  )
}
