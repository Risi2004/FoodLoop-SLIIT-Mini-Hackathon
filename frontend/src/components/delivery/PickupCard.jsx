import { AlertTriangle, Clock, MapPin, Navigation, Package, Route } from 'lucide-react'
import { formatDuration, formatKm } from '../../utils/pickups'
import './PickupCard.css'
import SafetyTags from '../ui/SafetyTags'

/** One pickup waiting for a driver. Clicking the card selects it; the button takes it. */
export default function PickupCard({ pickup, selected, onSelect, onConfirm, confirming = false }) {
  const {
    donorName,
    itemLabel,
    load,
    distanceKm,
    distanceFromYouKm,
    locationLabel,
    recipientLabel,
    pickupApproximate,
    expiresInMinutes,
  } = pickup
  const urgent = expiresInMinutes != null && expiresInMinutes <= 120

  return (
    <article
      className={`pickup-card${selected ? ' is-selected' : ''}`}
      onClick={() => onSelect?.(pickup.id)}
    >
      <div className="pickup-card__top">
        <h3 className="pickup-card__title">
          <button type="button" onClick={() => onSelect?.(pickup.id)} aria-pressed={selected}>
            {donorName}
          </button>
        </h3>
        {distanceFromYouKm != null && !pickupApproximate ? (
          <span className="pickup-card__trip">{formatKm(distanceFromYouKm)} from you</span>
        ) : (
          <span className="pickup-card__trip">{formatKm(distanceKm)} trip</span>
        )}
      </div>

      <SafetyTags item={pickup} className="pickup-card__safety" />

      <ul className="pickup-card__meta">
        <li>
          <Package size={14} strokeWidth={1.7} aria-hidden="true" />
          {[itemLabel, load].filter(Boolean).join(' · ')}
        </li>
        {locationLabel && (
          <li>
            <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
            From {locationLabel}
          </li>
        )}
        {recipientLabel && (
          <li>
            <Navigation size={14} strokeWidth={1.7} aria-hidden="true" />
            To {recipientLabel}
          </li>
        )}
        {distanceFromYouKm != null && !pickupApproximate && (
          <li>
            <Route size={14} strokeWidth={1.7} aria-hidden="true" />
            Then {formatKm(distanceKm)} to the receiver
          </li>
        )}
        {pickupApproximate && (
          <li className="is-urgent">
            <AlertTriangle size={14} strokeWidth={1.7} aria-hidden="true" />
            Address not pinned exactly: check it before you go
          </li>
        )}
        {expiresInMinutes != null && (
          <li className={urgent ? 'is-urgent' : ''}>
            <Clock size={14} strokeWidth={1.7} aria-hidden="true" />
            {expiresInMinutes === 0 ? 'Expired' : `Expires in ${formatDuration(expiresInMinutes)}`}
          </li>
        )}
      </ul>

      <button
        type="button"
        className="ui-btn ui-btn--primary ui-btn--sm pickup-card__take"
        disabled={confirming}
        onClick={(event) => {
          event.stopPropagation()
          onConfirm?.(pickup)
        }}
      >
        {confirming ? 'Taking…' : 'Take this pickup'}
      </button>
    </article>
  )
}
