import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { confirmCollection, getClaimsOnMyDonations } from '../../api/donationApi'
import { noDriverYet } from '../../utils/claims'
import { clockTime } from '../../utils/donations'
import HandoverCode from '../ui/HandoverCode'
import './HandoverList.css'

const isWaiting = (claim) =>
  claim.handoverCode || (claim.collection === 'self' && claim.deliveryStatus === 'available')

/** A receiver collecting it themselves: the donor types the code they show. */
function SelfCollectRow({ claim, onDone }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await confirmCollection(claim._id, code)
      onDone(claim)
    } catch (err) {
      setError(err.response?.data?.error || 'That didn’t work. Try again.')
      if (err.response?.data?.details?.code === 'WRONG_CODE') setCode('')
      setBusy(false)
    }
  }

  return (
    <form className="handover-list__collect" onSubmit={handleSubmit}>
      <p className="ui-small">
        {claim.receiverName} is collecting it themselves. When they arrive, ask for their handover code.
      </p>
      <div className="handover-list__code-row">
        <input
          className="ui-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          placeholder="4 digits"
          aria-label={`Handover code from ${claim.receiverName}`}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
        />
        <button type="submit" className="ui-btn ui-btn--primary ui-btn--sm" disabled={busy || code.length !== 4}>
          {busy ? 'Saving…' : 'Hand it over'}
        </button>
      </div>
      {error && (
        <p className="handover-list__error" role="alert">
          <AlertCircle size={14} strokeWidth={1.8} aria-hidden="true" />
          {error}
        </p>
      )}
    </form>
  )
}

/**
 * Claims still waiting to leave this donor: each driver pickup with the code
 * the donor reads out, and each self-collection with a box for the receiver's
 * code. Shows nothing when there are none.
 */
export default function HandoverList({ refreshKey = 0 }) {
  const [claims, setClaims] = useState([])
  const [done, setDone] = useState('')
  const [openedAt] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    getClaimsOnMyDonations()
      .then((res) => {
        if (active) setClaims((Array.isArray(res.data) ? res.data : []).filter(isWaiting))
      })
      .catch(() => {
        /* the donation list still shows; this panel just stays hidden */
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  function handleCollected(claim) {
    setClaims((list) => list.filter((c) => c._id !== claim._id))
    setDone(`${claim.quantity} ${claim.unit} of ${claim.foodName} handed over to ${claim.receiverName}.`)
  }

  if (!claims.length && !done) return null

  return (
    <section className="app-panel handover-list" aria-labelledby="handover-title">
      <h2 id="handover-title" className="app-panel__title">
        Waiting to be collected
      </h2>
      {done && (
        <p className="handover-list__done" role="status">
          <CheckCircle2 size={15} strokeWidth={1.8} aria-hidden="true" />
          {done}
        </p>
      )}
      <ul>
        {claims.map((claim) => {
          const self = claim.collection === 'self'
          const badge = self
            ? { tone: 'amber', label: 'Receiver collecting' }
            : claim.deliveryStatus === 'assigned'
              ? { tone: 'amber', label: 'Driver on the way' }
              : { tone: 'blue', label: 'Waiting for a driver' }
          return (
            <li key={claim._id} className="handover-list__row">
              <div className="handover-list__head">
                <strong>
                  {claim.quantity} {claim.unit} of {claim.foodName}
                </strong>
                <span className={`ui-badge ui-badge--${badge.tone}`}>{badge.label}</span>
              </div>
              <p className="ui-small">
                For {claim.receiverName}
                {claim.deliveryStatus === 'assigned' && claim.trackingId && (
                  <>
                    {' · '}
                    <Link to={`/follow/${claim.trackingId}`}>Follow the driver</Link>
                  </>
                )}
              </p>
              {noDriverYet(claim, openedAt) && (
                <p className="handover-list__warn">
                  <AlertTriangle size={14} strokeWidth={1.8} aria-hidden="true" />
                  No driver has taken this yet, and your pickup window closes at {clockTime(claim.pickupUntil)}.
                  The receiver can choose to collect it themselves.
                </p>
              )}
              {self ? (
                <SelfCollectRow claim={claim} onDone={handleCollected} />
              ) : (
                <HandoverCode code={claim.handoverCode}>
                  Read this to the driver when you hand over the food. They enter it to confirm the pickup.
                </HandoverCode>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
