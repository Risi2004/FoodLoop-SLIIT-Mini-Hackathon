import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Minus, Plus } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import { createDonation } from '../../api/donationApi'
import './NewDonation.css'

const UNITS = ['pieces', 'portions', 'kg', 'liters', 'boxes']

const NEXT_STEPS = [
  'Receivers can see it straight away and claim some or all of it.',
  'A volunteer driver collects each claim from your pickup address.',
  'You can follow how much is left under My donations.',
]

/** Today's date as YYYY-MM-DD in local time, for the date input's minimum. */
function todayLocal() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

export default function NewDonation() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    foodName: '',
    description: '',
    totalQuantity: 1,
    unit: 'pieces',
    pickupAddress: '',
    expiryDate: '',
  })
  const [confirmed, setConfirmed] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [posted, setPosted] = useState(false)

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function adjustQuantity(delta) {
    setForm((prev) => ({
      ...prev,
      totalQuantity: Math.max(1, Number(prev.totalQuantity || 1) + delta),
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!confirmed) {
      setError('Please confirm the food is safe to donate before posting.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      await createDonation({
        foodName: form.foodName.trim(),
        description: form.description.trim(),
        totalQuantity: Number(form.totalQuantity),
        unit: form.unit,
        pickupAddress: form.pickupAddress.trim(),
        expiryDate: form.expiryDate,
      })
      setPosted(true)
      setTimeout(() => navigate('/donor/donations'), 900)
    } catch (err) {
      setError(err.response?.data?.error || 'We couldn’t post your donation. Try again in a moment.')
      setSubmitting(false)
    }
  }

  return (
    <div className="app-page new-donation">
      <div className="ui-container">
        <AppHead
          title="Donate food"
          subtitle="Tell receivers what you have, how much, and where to collect it."
          back={{ to: '/donor/donations', label: 'My donations' }}
        />

        <div className="new-donation__layout">
          <form className="new-donation__form" onSubmit={handleSubmit}>
            <section className="app-panel ui-form-grid">
              <h2 className="app-panel__title">The food</h2>

              <label className="ui-field">
                <span className="ui-label">Name</span>
                <input
                  className="ui-input"
                  name="foodName"
                  value={form.foodName}
                  onChange={handleChange}
                  placeholder="e.g. Assorted pastries"
                  required
                />
              </label>

              <label className="ui-field">
                <span className="ui-label">Details (optional)</span>
                <textarea
                  className="ui-input new-donation__details"
                  name="description"
                  rows={3}
                  value={form.description}
                  onChange={handleChange}
                  placeholder="What it is, how it’s packed, whether it needs to be kept cold, any allergens"
                />
              </label>

              <div className="ui-form-row">
                <div className="ui-field">
                  <span className="ui-label" id="qty-label">
                    Quantity
                  </span>
                  <div className="new-donation__qty">
                    <button
                      type="button"
                      onClick={() => adjustQuantity(-1)}
                      aria-label="Decrease quantity"
                      disabled={Number(form.totalQuantity) <= 1}
                    >
                      <Minus size={16} strokeWidth={1.8} />
                    </button>
                    <input
                      className="ui-input"
                      name="totalQuantity"
                      type="number"
                      min="1"
                      inputMode="numeric"
                      aria-labelledby="qty-label"
                      value={form.totalQuantity}
                      onChange={handleChange}
                      required
                    />
                    <button type="button" onClick={() => adjustQuantity(1)} aria-label="Increase quantity">
                      <Plus size={16} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>

                <label className="ui-field">
                  <span className="ui-label">Unit</span>
                  <select className="ui-input" name="unit" value={form.unit} onChange={handleChange}>
                    {UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <section className="app-panel ui-form-grid">
              <h2 className="app-panel__title">Pickup</h2>

              <label className="ui-field">
                <span className="ui-label">Pickup address</span>
                <textarea
                  className="ui-input new-donation__address"
                  name="pickupAddress"
                  rows={2}
                  value={form.pickupAddress}
                  onChange={handleChange}
                  placeholder="Street, area and city"
                  required
                />
                <span className="ui-hint">Drivers use this to find you, so include the street and city.</span>
              </label>

              <label className="ui-field new-donation__date">
                <span className="ui-label">Good until</span>
                <input
                  className="ui-input"
                  type="date"
                  name="expiryDate"
                  min={todayLocal()}
                  value={form.expiryDate}
                  onChange={handleChange}
                  required
                />
                <span className="ui-hint">The last day it’s safe to eat.</span>
              </label>
            </section>

            <div className="new-donation__submit">
              <label className="ui-check">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
                <span>This food is safe to eat and the details above are accurate.</span>
              </label>

              {error && (
                <div className="ui-alert ui-alert--danger" role="alert">
                  <AlertCircle size={16} strokeWidth={1.8} />
                  <span>{error}</span>
                </div>
              )}
              {posted && (
                <div className="ui-alert ui-alert--success" role="status">
                  <CheckCircle2 size={16} strokeWidth={1.8} />
                  <span>Posted. Taking you to your donations…</span>
                </div>
              )}

              <button
                type="submit"
                className="ui-btn ui-btn--primary"
                disabled={submitting || posted}
              >
                {submitting || posted ? 'Posting…' : 'Post donation'}
              </button>
            </div>
          </form>

          <aside className="app-panel new-donation__aside">
            <h2 className="app-panel__title">After you post</h2>
            <ol>
              {NEXT_STEPS.map((step, i) => (
                <li key={step}>
                  <span className="new-donation__step">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </div>
    </div>
  )
}
