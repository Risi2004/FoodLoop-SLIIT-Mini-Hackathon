import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, FileText, UserCheck } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import { listAccounts, reviewAccount } from '../../api/admin'
import { displayNameOf } from '../../utils/profile'
import './Admin.css'

const STATUS_TABS = [
  { key: 'PENDING', label: 'Waiting' },
  { key: 'VERIFIED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: 'SUSPENDED', label: 'Suspended' },
]

const ROLE_FILTERS = [
  { key: '', label: 'All roles' },
  { key: 'DONOR', label: 'Donors' },
  { key: 'RECEIVER', label: 'Receivers' },
  { key: 'DRIVER', label: 'Drivers' },
]

const ROLE_LABEL = { DONOR: 'Donor', RECEIVER: 'Receiver', DRIVER: 'Driver' }

// What the admin can do from each status; `reason` ones ask for a note first
const ACTIONS_FOR = {
  PENDING: [
    { action: 'approve', label: 'Approve', primary: true },
    { action: 'reject', label: 'Reject', reason: true },
  ],
  VERIFIED: [{ action: 'suspend', label: 'Suspend', reason: true }],
  REJECTED: [{ action: 'approve', label: 'Approve', primary: true }],
  SUSPENDED: [{ action: 'reinstate', label: 'Reinstate', primary: true }],
}

const DONE = {
  approve: 'approved',
  reject: 'rejected',
  suspend: 'suspended',
  reinstate: 'reinstated',
}

const DOCUMENTS = [
  ['businessRegistrationDocument', 'Registration document'],
  ['addressProof', 'Proof of address'],
  ['nicFrontBack', 'NIC'],
  ['drivingLicenseFrontBack', 'Driving licence'],
  ['profilePhoto', 'Profile photo'],
]

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** "2 listings withdrawn, 1 delivery called off." — what suspending closed. */
function cleanupText(cleanup) {
  if (!cleanup) return ''
  const parts = []
  if (cleanup.withdrawnDonations) parts.push(`${plural(cleanup.withdrawnDonations, 'listing')} withdrawn`)
  if (cleanup.cancelledDeliveries) parts.push(`${plural(cleanup.cancelledDeliveries, 'delivery', 'deliveries')} called off`)
  if (cleanup.cancelledClaims) parts.push(`${plural(cleanup.cancelledClaims, 'claim')} cancelled`)
  if (cleanup.releasedJobs) parts.push(`${plural(cleanup.releasedJobs, 'job')} handed back to other drivers`)
  let text = parts.length ? `${parts.join(', ')}.` : 'They had nothing open.'
  if (cleanup.stillOnTheWay) {
    text += ` ${plural(cleanup.stillOnTheWay, 'delivery', 'deliveries')} already on the road will still finish.`
  }
  return text
}

function kindOf(account) {
  if (account.role === 'DRIVER') {
    return [account.vehicleType, account.vehicleNumber].filter(Boolean).join(' · ')
  }
  return account.donorType || account.receiverType || ''
}

function joinedOn(date) {
  return date ? new Date(date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''
}

export default function UserManagement() {
  const [status, setStatus] = useState('PENDING')
  const [role, setRole] = useState('')
  const [accounts, setAccounts] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let live = true
    listAccounts({ status, role })
      .then((list) => {
        if (!live) return
        setAccounts(list)
        setError('')
      })
      .catch((err) => live && setError(err.message || 'We couldn’t load the accounts.'))
    return () => {
      live = false
    }
  }, [status, role])

  function showTab(key) {
    if (key === status) return
    setAccounts(null)
    setNotice('')
    setStatus(key)
  }

  function showRole(key) {
    setAccounts(null)
    setRole(key)
  }

  // The account moves to another tab once it's reviewed
  function onReviewed(account, action, cleanup) {
    setAccounts((list) => list.filter((a) => a._id !== account._id))
    setNotice(`${displayNameOf(account)} was ${DONE[action]}. ${cleanupText(cleanup)}`.trim())
  }

  return (
    <div className="app-page admin-page">
      <div className="ui-container">
        <AppHead
          title="Accounts"
          subtitle="Check each new account before it can post, claim or deliver food."
          back={{ to: '/admin', label: 'Overview' }}
        />

        <div className="admin-filters">
          <div className="ui-tabs" role="group" aria-label="Filter by status">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={status === t.key ? 'is-active' : ''}
                aria-pressed={status === t.key}
                onClick={() => showTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <select
            className="ui-input admin-filters__role"
            aria-label="Filter by role"
            value={role}
            onChange={(e) => showRole(e.target.value)}
          >
            {ROLE_FILTERS.map((r) => (
              <option key={r.key} value={r.key}>{r.label}</option>
            ))}
          </select>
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

        {!accounts && !error && (
          <div className="app-panel" aria-label="Loading accounts">
            <div className="ui-skeleton admin-page__row-skeleton" />
            <div className="ui-skeleton admin-page__row-skeleton" />
          </div>
        )}

        {accounts && accounts.length === 0 && (
          <EmptyState
            icon={UserCheck}
            title={status === 'PENDING' ? 'No one is waiting' : 'No accounts here'}
            text={status === 'PENDING' ? 'New sign-ups show up here for you to check.' : 'Try another status or role.'}
          />
        )}

        {accounts && accounts.length > 0 && (
          <ul className="admin-accounts">
            {accounts.map((account) => (
              <AccountCard key={account._id} account={account} onReviewed={onReviewed} />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function AccountCard({ account, onReviewed }) {
  const [asking, setAsking] = useState(null) // the action waiting for a reason
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const status = account.status || 'VERIFIED'
  const documents = DOCUMENTS.filter(([field]) => account[field]?.url)

  async function run(action, note = '') {
    setBusy(true)
    setError('')
    try {
      const { cleanup } = await reviewAccount(account._id, action, note)
      onReviewed(account, action, cleanup)
    } catch (err) {
      setError(err.message || 'That didn’t work. Try again.')
      setBusy(false)
    }
  }

  function start({ action, reason: needsReason }) {
    if (needsReason) {
      setAsking(action)
      setReason('')
      setError('')
    } else {
      run(action)
    }
  }

  return (
    <li className="app-panel admin-account">
      <div className="admin-account__head">
        <div>
          <h2 className="admin-account__name">{displayNameOf(account)}</h2>
          <p className="ui-small admin-account__meta">
            <span className="ui-badge ui-badge--muted">{ROLE_LABEL[account.role] || account.role}</span>
            {kindOf(account) && <span>{kindOf(account)}</span>}
            <span>Joined {joinedOn(account.createdAt)}</span>
          </p>
        </div>
        {!asking && (
          <div className="admin-account__actions">
            {(ACTIONS_FOR[status] || []).map((a) => (
              <button
                key={a.action}
                type="button"
                className={`ui-btn ui-btn--sm ${a.primary ? 'ui-btn--primary' : 'ui-btn--outline'}`}
                disabled={busy}
                onClick={() => start(a)}
              >
                {a.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <dl className="admin-account__details">
        <div>
          <dt>Email</dt>
          <dd><a href={`mailto:${account.email}`}>{account.email}</a></dd>
        </div>
        {account.contactNo && (
          <div>
            <dt>Phone</dt>
            <dd><a href={`tel:${account.contactNo}`}>{account.contactNo}</a></dd>
          </div>
        )}
        {account.address && (
          <div>
            <dt>Address</dt>
            <dd>{account.address}</dd>
          </div>
        )}
      </dl>

      <div className="admin-account__docs">
        {documents.length === 0 ? (
          <span className="ui-small">No documents uploaded</span>
        ) : (
          documents.map(([field, label]) => (
            <a key={field} href={account[field].url} target="_blank" rel="noreferrer" className="admin-account__doc">
              <FileText size={15} strokeWidth={1.8} />
              {label}
            </a>
          ))
        )}
      </div>

      {account.reviewNote && (
        <p className="ui-small admin-account__note">Reason given: {account.reviewNote}</p>
      )}

      {asking && (
        <form
          className="admin-account__reason"
          onSubmit={(e) => {
            e.preventDefault()
            if (reason.trim()) run(asking, reason.trim())
          }}
        >
          <label className="ui-field">
            <span className="ui-label">
              Why {asking === 'reject' ? 'reject' : 'suspend'} this account? The owner will see this.
            </span>
            <textarea
              className="ui-input"
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              autoFocus
            />
          </label>
          <div className="admin-account__actions">
            <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" disabled={busy} onClick={() => setAsking(null)}>
              Cancel
            </button>
            <button type="submit" className="ui-btn ui-btn--primary ui-btn--sm" disabled={busy || !reason.trim()}>
              {asking === 'reject' ? 'Reject account' : 'Suspend account'}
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
