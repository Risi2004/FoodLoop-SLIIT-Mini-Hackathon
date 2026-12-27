import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { formatDate } from '../../utils/donations'
import { formatKm } from '../../utils/pickups'
import './PickupRow.css'

/** A driver's pickup as a list row: in progress (with a route link) or delivered. */
export default function PickupRow({ pickup }) {
  const delivered = pickup.status === 'completed'

  return (
    <li className="pickup-row">
      <div className="pickup-row__main">
        <div className="pickup-row__title">
          <h3>{pickup.donorName}</h3>
          <span className={`ui-badge ${delivered ? 'ui-badge--green' : 'ui-badge--amber'}`}>
            {delivered ? 'Delivered' : 'On the way'}
          </span>
        </div>
        <p className="ui-small">
          {pickup.itemLabel} · {pickup.weightKg} kg
          {pickup.recipientLabel && <> · to {pickup.recipientLabel}</>}
        </p>
      </div>

      <div className="pickup-row__side">
        {delivered ? (
          <>
            <span className="pickup-row__km">{formatKm(pickup.distanceKm)}</span>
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
