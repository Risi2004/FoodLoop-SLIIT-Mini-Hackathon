import { CalendarDays, MapPin } from 'lucide-react'
import { claimedShare, donationStatus, expiryLabel, remainingOf } from '../../utils/donations'
import './DonationRow.css'

/**
 * One donation as a row: name, status, how much is left and when it expires.
 * With `onWithdraw`, donations that still have food to call off get a Withdraw button.
 */
export default function DonationRow({ donation, now, compact = false, onWithdraw, busy = false }) {
  const status = donationStatus(donation, now)
  const remaining = remainingOf(donation)
  const share = claimedShare(donation)

  return (
    <li className={`donation-row${compact ? ' donation-row--compact' : ''}`}>
      <div className="donation-row__main">
        <div className="donation-row__title">
          <h3>{donation.foodName}</h3>
          <span className={`ui-badge ui-badge--${status.tone}`}>{status.label}</span>
        </div>
        {!compact && donation.description && <p className="ui-small">{donation.description}</p>}
        <div className="donation-row__meta">
          <span>
            <CalendarDays size={14} strokeWidth={1.7} aria-hidden="true" />
            {expiryLabel(donation.expiryDate, now)}
          </span>
          {!compact && donation.pickupAddress && (
            <span>
              <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
              {donation.pickupAddress}
            </span>
          )}
        </div>
      </div>

      <div className="donation-row__amount">
        <p>
          <strong>{remaining}</strong> of {donation.totalQuantity} {donation.unit} left
        </p>
        <div
          className="ui-progress"
          role="img"
          aria-label={`${Math.round(share * 100)}% claimed`}
        >
          <span style={{ width: `${share * 100}%` }} />
        </div>
        {onWithdraw && donation.canWithdraw && (
          <button
            type="button"
            className="ui-btn ui-btn--ghost ui-btn--sm donation-row__withdraw"
            onClick={() => onWithdraw(donation)}
            disabled={busy}
          >
            {busy ? 'Withdrawing…' : 'Withdraw'}
          </button>
        )}
      </div>
    </li>
  )
}
