import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Minus, Plus, X } from 'lucide-react'
import LocationPicker from '../location/LocationPicker'
import { isPoint } from '../../utils/geo'
import './ClaimModal.css'
import SafetyTags from '../ui/SafetyTags'

/** A datetime-local value as an ISO instant. */
const toInstant = (value) => new Date(value).toISOString()

/**
 * Dialog for choosing how much of a donation to claim and where it goes.
 * `saved` is the receiver's usual drop-off ({ address, location }), if any.
 * `onConfirm(id, quantity, extra)` should return a promise; a rejection's
 * message is shown in the dialog (the server explains claims that can't arrive in time).
 */
export default function ClaimModal({ donation, saved, onConfirm, onCancel }) {
  const hasSaved = isPoint(saved?.location)
  const [quantity, setQuantity] = useState(1)
  const [where, setWhere] = useState(hasSaved ? 'saved' : 'pin')
  const [pin, setPin] = useState(null)
  const [address, setAddress] = useState(saved?.address || '')
  const [remember, setRemember] = useState(!hasSaved)
  const [receiveUntil, setReceiveUntil] = useState('')
  const [collector, setCollector] = useState('driver')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    function onKey(event) {
      if (event.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
    }
  }, [onCancel])

  const valid = Number.isInteger(quantity) && quantity >= 1 && quantity <= donation.max

  async function handleSubmit(event) {
    event.preventDefault()
    if (!valid) {
      setError(`Enter a whole number from 1 to ${donation.max}.`)
      return
    }
    const extra = { collection: collector }
    if (where === 'pin') {
      if (!isPoint(pin)) {
        setError('Drop a pin where the driver should bring the food.')
        return
      }
      extra.dropoff = { lat: pin.lat, lng: pin.lng, address: address.trim() }
      extra.saveDropoff = remember
    }
    if (receiveUntil) {
      if (new Date(receiveUntil).getTime() <= Date.now()) {
        setError('The “someone can receive it until” time has already passed.')
        return
      }
      extra.receiveUntil = toInstant(receiveUntil)
    }
    setSubmitting(true)
    setError('')
    try {
      await onConfirm(donation.id, quantity, extra)
    } catch (err) {
      setError(err.message || 'We couldn’t claim this. Try again.')
      setSubmitting(false)
    }
  }

  const clamp = (n) => Math.min(donation.max, Math.max(1, n))

  return (
    <div className="claim-modal" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form
        className="claim-modal__dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="claim-title"
        onSubmit={handleSubmit}
      >
        <div className="claim-modal__head">
          <div>
            <p className="ui-small">Claim</p>
            <h2 id="claim-title" className="claim-modal__title">
              {donation.name}
            </h2>
            <SafetyTags item={donation} className="claim-modal__safety" />
          </div>
          <button type="button" className="claim-modal__close" onClick={onCancel} aria-label="Close">
            <X size={18} strokeWidth={1.8} />
          </button>
        </div>

        <div className="ui-field">
          <label className="ui-label" htmlFor="claim-qty">
            How much do you need?
          </label>
          <div className="claim-modal__qty">
            <button
              type="button"
              onClick={() => setQuantity((q) => clamp(q - 1))}
              disabled={quantity <= 1}
              aria-label="Decrease"
            >
              <Minus size={16} strokeWidth={1.8} />
            </button>
            <input
              ref={inputRef}
              id="claim-qty"
              className="ui-input"
              type="number"
              inputMode="numeric"
              min="1"
              max={donation.max}
              value={Number.isNaN(quantity) ? '' : quantity}
              onChange={(e) => setQuantity(e.target.valueAsNumber)}
            />
            <button
              type="button"
              onClick={() => setQuantity((q) => clamp(q + 1))}
              disabled={quantity >= donation.max}
              aria-label="Increase"
            >
              <Plus size={16} strokeWidth={1.8} />
            </button>
          </div>
          <span className="ui-hint">
            {donation.max} {donation.unit} available
            {donation.max > 1 && (
              <>
                {' · '}
                <button type="button" className="claim-modal__all" onClick={() => setQuantity(donation.max)}>
                  Claim all
                </button>
              </>
            )}
          </span>
        </div>

        <div className="ui-field claim-modal__choice">
          <span className="ui-label">Who collects it?</span>
          <label className={`claim-modal__option${collector === 'driver' ? ' is-active' : ''}`}>
            <input type="radio" name="collector" checked={collector === 'driver'} onChange={() => setCollector('driver')} />
            <span>
              A volunteer driver
              <small>A driver collects it from the donor and brings it to you.</small>
            </span>
          </label>
          <label className={`claim-modal__option${collector === 'self' ? ' is-active' : ''}`}>
            <input type="radio" name="collector" checked={collector === 'self'} onChange={() => setCollector('self')} />
            <span>
              We’ll collect it ourselves
              <small>Someone from your organisation fetches it from the donor. No driver needed.</small>
            </span>
          </label>
        </div>

        <div className="ui-field claim-modal__choice">
          <span className="ui-label">
            {collector === 'self' ? 'Where are you taking it?' : 'Where should the driver bring it?'}
          </span>
          {hasSaved && (
            <label className={`claim-modal__option${where === 'saved' ? ' is-active' : ''}`}>
              <input type="radio" name="where" checked={where === 'saved'} onChange={() => setWhere('saved')} />
              <span>
                Our usual drop-off
                <small>{saved.address || 'Saved pin'}</small>
              </span>
            </label>
          )}
          <label className={`claim-modal__option${where === 'pin' ? ' is-active' : ''}`}>
            <input type="radio" name="where" checked={where === 'pin'} onChange={() => setWhere('pin')} />
            <span>
              {hasSaved ? 'Somewhere else' : 'Pick the drop-off spot'}
              <small>Use your location, search, or drop a pin on the map.</small>
            </span>
          </label>
        </div>

        {where === 'pin' && (
          <div className="claim-modal__picker">
            <LocationPicker label="Drop-off spot" value={pin} onChange={setPin} onAddress={setAddress} />
            <label className="ui-field">
              <span className="ui-label">Drop-off address</span>
              <input
                className="ui-input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street, building, gate"
              />
            </label>
            <label className="ui-check">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span>Save this as our usual drop-off</span>
            </label>
          </div>
        )}

        <label className="ui-field">
          <span className="ui-label">Someone can receive it until (optional)</span>
          <input
            className="ui-input"
            type="datetime-local"
            value={receiveUntil}
            onChange={(e) => setReceiveUntil(e.target.value)}
          />
          <span className="ui-hint">
            If you close at a set time, say so. We won’t send a driver who can’t make it.
          </span>
        </label>

        {error && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        <div className="claim-modal__actions">
          <button type="button" className="ui-btn ui-btn--outline" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="ui-btn ui-btn--primary" disabled={submitting}>
            {submitting ? 'Claiming…' : 'Confirm claim'}
          </button>
        </div>
      </form>
    </div>
  )
}
