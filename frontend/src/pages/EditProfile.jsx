import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import { getMyDriver, updateMyDriver } from '../api/drivers'
import authService from '../services/auth.service'

const VEHICLES = [
  { value: 'scooter', label: 'Scooter' },
  { value: 'motorcycle', label: 'Motorcycle' },
  { value: 'car', label: 'Car' },
  { value: 'truck', label: 'Truck' },
]

export default function EditProfile() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    email: '',
    contactNo: '',
    address: '',
    vehicleType: 'scooter',
    vehicleNumber: '',
  })

  useEffect(() => {
    let active = true
    getMyDriver()
      .then((driver) => {
        if (!active) return
        setForm({
          name: driver.name || '',
          email: driver.email || '',
          contactNo: driver.contactNo || '',
          address: driver.address || '',
          vehicleType: driver.vehicleType || 'scooter',
          vehicleNumber: driver.vehicleNumber || '',
        })
      })
      .catch((err) => {
        if (active) setError(err.message || 'We couldn’t load your profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      const updates = {
        name: form.name.trim(),
        contactNo: form.contactNo.trim(),
        address: form.address.trim(),
        vehicleType: form.vehicleType,
        vehicleNumber: form.vehicleNumber.trim(),
      }
      await updateMyDriver(updates)
      // Keep the stored session user in step so the header shows the new name
      const stored = authService.getUser()
      if (stored) {
        authService.setAuth({
          user: { ...stored, driverName: updates.name, contactNo: updates.contactNo, address: updates.address },
        })
      }
      navigate('/profile')
    } catch (err) {
      setError(err.message || 'We couldn’t save your changes. Try again.')
      setSaving(false)
    }
  }

  return (
    <div className="app-page app-page--narrow">
      <div className="ui-container">
        <AppHead title="Edit profile" back={{ to: '/profile', label: 'Profile' }} />

        <form className="app-panel ui-form-grid" onSubmit={handleSubmit} aria-busy={loading}>
          <label className="ui-field">
            <span className="ui-label">Full name</span>
            <input
              className="ui-input"
              name="name"
              value={form.name}
              onChange={handleChange}
              autoComplete="name"
              disabled={loading}
              required
            />
          </label>

          <div className="ui-form-row">
            <label className="ui-field">
              <span className="ui-label">Email</span>
              <input className="ui-input" type="email" name="email" value={form.email} readOnly />
              <span className="ui-hint">Used to sign in, so it can’t be changed here.</span>
            </label>

            <label className="ui-field">
              <span className="ui-label">Phone</span>
              <input
                className="ui-input"
                type="tel"
                name="contactNo"
                value={form.contactNo}
                onChange={handleChange}
                autoComplete="tel"
                disabled={loading}
                required
              />
            </label>
          </div>

          <label className="ui-field">
            <span className="ui-label">Area you drive in</span>
            <input
              className="ui-input"
              name="address"
              value={form.address}
              onChange={handleChange}
              placeholder="e.g. Gampaha"
              disabled={loading}
              required
            />
          </label>

          <div className="ui-form-row">
            <label className="ui-field">
              <span className="ui-label">Vehicle</span>
              <select
                className="ui-input"
                name="vehicleType"
                value={form.vehicleType}
                onChange={handleChange}
                disabled={loading}
              >
                {VEHICLES.map((v) => (
                  <option key={v.value} value={v.value}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="ui-field">
              <span className="ui-label">Registration number (optional)</span>
              <input
                className="ui-input"
                name="vehicleNumber"
                value={form.vehicleNumber}
                onChange={handleChange}
                placeholder="e.g. WP BAB-1234"
                disabled={loading}
              />
            </label>
          </div>

          {error && (
            <div className="ui-alert ui-alert--danger" role="alert">
              <AlertCircle size={16} strokeWidth={1.8} />
              <span>{error}</span>
            </div>
          )}

          <div className="app-form-actions">
            <Link to="/profile" className="ui-btn ui-btn--outline">
              Cancel
            </Link>
            <button type="submit" className="ui-btn ui-btn--primary" disabled={loading || saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
