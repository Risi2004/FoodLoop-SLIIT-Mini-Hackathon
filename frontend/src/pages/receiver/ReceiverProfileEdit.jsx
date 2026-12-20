import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, Info } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import { useAuth } from '../../context/AuthContext'
import { mergeReceiverProfile, readStoredUser } from '../../utils/profile'

export default function ReceiverProfileEdit() {
  const navigate = useNavigate()
  const { user, login } = useAuth()
  const [error, setError] = useState('')
  const [form, setForm] = useState(() => {
    const profile = mergeReceiverProfile(user)
    return {
      name: profile.name || '',
      email: profile.email || '',
      contactNo: profile.contactNo || '',
      address: profile.address || '',
    }
  })

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  // There is no profile endpoint on the server yet, so changes are kept in this browser.
  function handleSubmit(event) {
    event.preventDefault()
    setError('')

    try {
      const stored = readStoredUser() || {}
      const updated = {
        ...stored,
        ...user,
        name: form.name.trim(),
        organizationName: form.name.trim(),
        email: form.email.trim() || stored.email || user?.email,
        phone: form.contactNo.trim(),
        contactPhone: form.contactNo.trim(),
        contactNo: form.contactNo.trim(),
        address: form.address.trim(),
        organizationAddress: form.address.trim(),
      }

      localStorage.setItem('foodloop_user', JSON.stringify(updated))
      localStorage.setItem('user', JSON.stringify(updated))

      const token = localStorage.getItem('foodloop_token') || localStorage.getItem('token') || ''
      if (token && login) {
        login(token, updated)
      }

      navigate('/receiver/profile')
    } catch {
      setError('We couldn’t save your changes. Try again.')
    }
  }

  return (
    <div className="app-page app-page--narrow">
      <div className="ui-container">
        <AppHead title="Edit profile" back={{ to: '/receiver/profile', label: 'Profile' }} />

        <form className="app-panel ui-form-grid" onSubmit={handleSubmit}>
          <label className="ui-field">
            <span className="ui-label">Organisation name</span>
            <input
              className="ui-input"
              name="name"
              value={form.name}
              onChange={handleChange}
              autoComplete="organization"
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
                placeholder="+94 …"
              />
            </label>
          </div>

          <label className="ui-field">
            <span className="ui-label">Delivery address</span>
            <textarea
              className="ui-input"
              name="address"
              rows={3}
              value={form.address}
              onChange={handleChange}
              autoComplete="street-address"
              placeholder="Where drivers should bring claimed food"
            />
          </label>

          <div className="ui-alert">
            <Info size={16} strokeWidth={1.8} />
            <span>These details are saved in this browser only.</span>
          </div>

          {error && (
            <div className="ui-alert ui-alert--danger" role="alert">
              <AlertCircle size={16} strokeWidth={1.8} />
              <span>{error}</span>
            </div>
          )}

          <div className="app-form-actions">
            <Link to="/receiver/profile" className="ui-btn ui-btn--outline">
              Cancel
            </Link>
            <button type="submit" className="ui-btn ui-btn--primary">
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
