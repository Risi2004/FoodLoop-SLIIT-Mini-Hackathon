import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Minus, Plus, X } from 'lucide-react'
import './ClaimModal.css'

/**
 * Dialog for choosing how much of a donation to claim.
 * `onConfirm(id, quantity)` should return a promise; a rejection's message is shown in the dialog.
 */
export default function ClaimModal({ donation, onConfirm, onCancel }) {
  const [quantity, setQuantity] = useState(1)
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
    setSubmitting(true)
    setError('')
    try {
      await onConfirm(donation.id, quantity)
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
