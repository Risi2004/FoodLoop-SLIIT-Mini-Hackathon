import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Minus, Plus } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import { createDonation } from '../../api/donationApi'
import LocationPicker from '../../components/location/LocationPicker'
import { ALLERGENS } from '../../utils/foodSafety'
import { isPoint } from '../../utils/geo'
import './NewDonation.css'

const UNITS = ['pieces', 'portions', 'kg', 'liters', 'boxes']

const NEXT_STEPS = [
  'Receivers can see it straight away and claim some or all of it.',
  'A volunteer driver collects each claim from your pickup address.',
  'You can follow how much is left under My donations.',
]

// The server refuses food that won't stay safe this long: there'd be no time to deliver it
const MIN_SHELF_MINUTES = 45

/** A time as YYYY-MM-DDTHH:mm in local time, for datetime-local inputs. */
function localInput(date) {
  const d = new Date(date)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

/** A datetime-local value as an ISO instant, or '' when empty. */
function toInstant(value) {
  return value ? new Date(value).toISOString() : ''
}

/** What's wrong with the times, if anything, in the donor's words. */
function timeProblem({ expiryDate, pickupFrom, pickupUntil }) {
  const now = Date.now()
  const expiry = new Date(expiryDate).getTime()
  if (!expiryDate || Number.isNaN(expiry)) return 'Say until when the food is safe to eat.'
  if (expiry < now + MIN_SHELF_MINUTES * 60000) {
    return `The food needs to stay safe for at least ${MIN_SHELF_MINUTES} minutes from now, or there's no time to deliver it.`
  }
  const until = pickupUntil ? new Date(pickupUntil).getTime() : expiry
  const from = pickupFrom ? new Date(pickupFrom).getTime() : now
  if (until > expiry) return 'The pickup window has to close before the food stops being safe.'
  if (until <= now) return 'The pickup window has to close in the future.'
  if (from >= until) return 'The pickup window has to open before it closes.'
  return ''
}

export default function NewDonation() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    foodName: '',
    description: '',
    totalQuantity: 1,
    unit: 'pieces',
    weightKg: '',
    servings: '',
    pickupAddress: '',
    expiryDate: '',
    pickupFrom: '',
    pickupUntil: '',
  })
  const [location, setLocation] = useState(null)
  // null until the donor answers; [] means "none of these"
  const [allergens, setAllergens] = useState(null)
  const [keepCold, setKeepCold] = useState(false)
  // Earliest time the pickers offer; the server re-checks the real minimum on submit
  const [openedAt] = useState(() => localInput(Date.now()))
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

  function toggleAllergen(key) {
    setAllergens((prev) => {
      const list = prev || []
      return list.includes(key) ? list.filter((k) => k !== key) : [...list, key]
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!confirmed) {
      setError('Please confirm the food is safe to donate before posting.')
      return
    }
    if (!isPoint(location)) {
      setError('Drop a pin on the pickup spot so drivers can find you.')
      return
    }
    // Sold by the kilo, the quantity is the weight
    const weight = form.unit === 'kg' ? Number(form.totalQuantity) : Number(form.weightKg)
    if (!(weight > 0)) {
      setError('Give the approximate total weight in kg. Drivers need it to know if it fits their vehicle.')
      return
    }
    if (allergens === null) {
      setError('Say whether it contains any of the common allergens, or choose “None of these”.')
      return
    }
    const problem = timeProblem(form)
    if (problem) {
      setError(problem)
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
        weightKg: weight,
        ...(form.servings && { servings: Number(form.servings) }),
        allergens,
        keepCold,
        pickupAddress: form.pickupAddress.trim(),
        location,
        expiryDate: toInstant(form.expiryDate),
        ...(form.pickupFrom && { pickupFrom: toInstant(form.pickupFrom) }),
        ...(form.pickupUntil && { pickupUntil: toInstant(form.pickupUntil) }),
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
                  placeholder="What it is, how it’s packed, anything a receiver should know"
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

              <div className="ui-form-row">
                {form.unit !== 'kg' && (
                  <label className="ui-field">
                    <span className="ui-label">Total weight (kg)</span>
                    <input
                      className="ui-input"
                      name="weightKg"
                      type="number"
                      min="0.1"
                      step="0.1"
                      inputMode="decimal"
                      value={form.weightKg}
                      onChange={handleChange}
                      placeholder="e.g. 3"
                      required
                    />
                    <span className="ui-hint">A rough guess is fine. Drivers use it to know if it fits.</span>
                  </label>
                )}
                <label className="ui-field">
                  <span className="ui-label">Feeds about (optional)</span>
                  <input
                    className="ui-input"
                    name="servings"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={form.servings}
                    onChange={handleChange}
                    placeholder="Number of people"
                  />
                  <span className="ui-hint">For ready meals. Leave empty for raw food or groceries.</span>
                </label>
              </div>
            </section>

            <section className="app-panel ui-form-grid">
              <h2 className="app-panel__title">Food safety</h2>

              <fieldset className="ui-field new-donation__allergens">
                <legend className="ui-label">Does it contain any of these?</legend>
                <div className="new-donation__chips">
                  {ALLERGENS.map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`new-donation__chip${allergens?.includes(key) ? ' is-on' : ''}`}
                      aria-pressed={Boolean(allergens?.includes(key))}
                      onClick={() => toggleAllergen(key)}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`new-donation__chip new-donation__chip--none${allergens?.length === 0 ? ' is-on' : ''}`}
                    aria-pressed={allergens?.length === 0}
                    onClick={() => setAllergens([])}
                  >
                    None of these
                  </button>
                </div>
                <span className="ui-hint">Receivers feed children and older people, so they need to know.</span>
              </fieldset>

              <label className="new-donation__cold">
                <input type="checkbox" checked={keepCold} onChange={(e) => setKeepCold(e.target.checked)} />
                <span>
                  <strong>Needs to stay cold</strong>
                  <span className="ui-hint">It must go in a fridge or cool box. Drivers will see this before accepting.</span>
                </span>
              </label>
            </section>

            <section className="app-panel ui-form-grid">
              <h2 className="app-panel__title">Pickup</h2>

              <LocationPicker
                label="Pickup spot"
                value={location}
                onChange={setLocation}
                onAddress={(address) => setForm((prev) => ({ ...prev, pickupAddress: address }))}
              />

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
                <span className="ui-hint">
                  Filled in from the pin. Add a shop name, floor or gate so the driver knows where to go.
                </span>
              </label>

              <label className="ui-field">
                <span className="ui-label">Safe to eat until</span>
                <input
                  className="ui-input"
                  type="datetime-local"
                  name="expiryDate"
                  min={openedAt}
                  value={form.expiryDate}
                  onChange={handleChange}
                  required
                />
                <span className="ui-hint">
                  The date and time it stops being safe. Nobody can claim it once there isn’t time to deliver it.
                </span>
              </label>

              <div className="ui-form-row">
                <label className="ui-field">
                  <span className="ui-label">Ready from (optional)</span>
                  <input
                    className="ui-input"
                    type="datetime-local"
                    name="pickupFrom"
                    value={form.pickupFrom}
                    onChange={handleChange}
                  />
                  <span className="ui-hint">Leave empty if it’s ready now.</span>
                </label>
                <label className="ui-field">
                  <span className="ui-label">Collect by (optional)</span>
                  <input
                    className="ui-input"
                    type="datetime-local"
                    name="pickupUntil"
                    max={form.expiryDate || undefined}
                    value={form.pickupUntil}
                    onChange={handleChange}
                  />
                  <span className="ui-hint">When you close, for example. Defaults to the safe-until time.</span>
                </label>
              </div>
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
