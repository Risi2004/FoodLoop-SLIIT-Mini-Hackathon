import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { formatDate } from '../../utils/donations'
import { formatKm, pickupStage, loadLabel } from '../../utils/pickups'
import './PickupRow.css'

/** A driver's pickup as a list row: in progress (with a route link) or delivered. */
export default function PickupRow({ pickup }) {
  const stage = pickupStage(pickup)
  const finished = ['completed', 'expired', 'cancelled'].includes(pickup.status)

  return (
    <li className="pickup-row">
      <div className="pickup-row__main">
        <div className="pickup-row__title">
          <h3>{pickup.donorName}</h3>
          <span className={`ui-badge ui-badge--${stage.tone}`}>{stage.label}</span>
        </div>
        <p className="ui-small">
          {[pickup.itemLabel, loadLabel(pickup)].filter(Boolean).join(' · ')}
          {pickup.recipientLabel && <> · to {pickup.recipientLabel}</>}
        </p>
      </div>

      <div className="pickup-row__side">
        {finished ? (
          <>
            <span className="pickup-row__km">
              {pickup.status === 'completed' ? formatKm(pickup.distanceKm) : '—'}
            </span>
            <span className="ui-small">{formatDate(pickup.updatedAt)}</span>
          </>
        ) : (
          <Link to={`/tracking/${pickup.trackingId}`} className="ui-btn ui-btn--primary ui-btn--sm">
            Open route
            <ArrowRight size={15} strokeWidth={1.8} />
          </Link>
        )}
      </div>
    </li>
  )
}
