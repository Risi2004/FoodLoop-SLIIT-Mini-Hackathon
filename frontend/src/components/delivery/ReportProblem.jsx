import { useState } from 'react'
import { AlertCircle, CheckCircle2, Flag, X } from 'lucide-react'
import { sendReport } from '../../api/reports'
import '../receiver/ClaimModal.css'
import './ReportProblem.css'

// Same keys as the server's list
const REASONS = [
  ['no_show', 'Didn’t turn up'],
  ['late', 'Much later than agreed'],
  ['food_quality', 'Food was spoiled or unsafe'],
  ['wrong_food', 'Less or different food than promised'],
  ['behaviour', 'Rude or unsafe behaviour'],
  ['other', 'Something else'],
]

/** The other people on this delivery that the viewer could report. */
function othersOn(pickup) {
  const people = [
    ['donor', pickup.donorName || 'The donor'],
    ['receiver', pickup.recipientLabel || 'The receiver'],
    ...(pickup.driver ? [['driver', pickup.driver.name || 'The driver']] : []),
  ]
  return people.filter(([role]) => role !== pickup.viewerRole)
}

/**
 * "Report a problem" for someone on this delivery: a button that opens a
 * short form. Shown only to the donor, receiver and driver on it.
 */
export default function ReportProblem({ pickup, className = '' }) {
  const [open, setOpen] = useState(false)
  const [about, setAbout] = useState('')
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  if (!pickup?.viewerRole) return null
  const others = othersOn(pickup)
  if (others.length === 0) return null

  function start() {
    setAbout(others.length === 1 ? others[0][0] : '')
    setReason('')
    setDetails('')
    setError('')
    setOpen(true)
  }

  async function submit(event) {
    event.preventDefault()
    if (!about || !reason) {
      setError('Choose who it was with and what went wrong.')
      return
    }
    if (reason === 'other' && details.trim().length < 5) {
      setError('Tell us what happened.')
      return
    }
    setSending(true)
    setError('')
    try {
      await sendReport({ trackingId: pickup.trackingId, about, reason, details: details.trim() })
      setOpen(false)
      setSent(true)
    } catch (err) {
      setError(err.message || 'We couldn’t send that. Try again.')
    }
    setSending(false)
  }

  if (sent) {
    return (
      <p className={`report-problem__sent ui-small ${className}`.trim()} role="status">
        <CheckCircle2 size={15} strokeWidth={1.8} aria-hidden="true" />
        Thanks. An admin will look into it and let you know.
      </p>
    )
  }

  return (
    <>
      <button type="button" className={`ui-btn ui-btn--ghost ui-btn--sm report-problem__open ${className}`.trim()} onClick={start}>
        <Flag size={15} strokeWidth={1.8} />
        Report a problem
      </button>

      {open && (
        <div className="claim-modal" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
          <form className="claim-modal__dialog" role="dialog" aria-modal="true" aria-labelledby="report-title" onSubmit={submit}>
            <div className="claim-modal__head">
              <div>
                <p className="ui-small">{pickup.itemLabel}</p>
                <h2 id="report-title" className="claim-modal__title">Report a problem</h2>
              </div>
              <button type="button" className="claim-modal__close" onClick={() => setOpen(false)} aria-label="Close">
                <X size={18} strokeWidth={1.8} />
              </button>
            </div>

            <fieldset className="ui-field report-problem__who">
              <legend className="ui-label">Who was it with?</legend>
              {others.map(([role, name]) => (
                <label key={role} className={`report-problem__choice${about === role ? ' is-on' : ''}`}>
                  <input type="radio" name="about" value={role} checked={about === role} onChange={() => setAbout(role)} />
                  <span>
                    <strong>{name}</strong>
                    <span className="ui-small">{role === 'donor' ? 'Donor' : role === 'receiver' ? 'Receiver' : 'Driver'}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <label className="ui-field">
              <span className="ui-label">What went wrong?</span>
              <select className="ui-input" value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="" disabled>
                  Choose one
                </option>
                {REASONS.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-field">
              <span className="ui-label">What happened? {reason === 'other' ? '' : '(optional)'}</span>
              <textarea
                className="ui-input report-problem__details"
                rows={3}
                maxLength={1000}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Anything that helps an admin understand it"
              />
              <span className="ui-hint">Only FoodLoop admins see this. The other person isn’t told who reported it.</span>
            </label>

            {error && (
              <div className="ui-alert ui-alert--danger" role="alert">
                <AlertCircle size={16} strokeWidth={1.8} />
                <span>{error}</span>
              </div>
            )}

            <div className="claim-modal__actions">
              <button type="button" className="ui-btn ui-btn--ghost" onClick={() => setOpen(false)} disabled={sending}>
                Cancel
              </button>
              <button type="submit" className="ui-btn ui-btn--primary" disabled={sending}>
                {sending ? 'Sending…' : 'Send report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  )
}
