import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle } from 'lucide-react'
import authService from '../../services/auth.service'

/**
 * The donor and receiver "Edit profile" form. Saves name, phone and address
 * to the server; email is shown but can't be changed because it's the login.
 */
export default function ProfileEditForm({ initial, backTo, nameLabel, addressLabel, addressPlaceholder }) {
  const navigate = useNavigate()
  const [form, setForm] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      await authService.updateProfile({
        name: form.name.trim(),
        contactNo: form.contactNo.trim(),
        address: form.address.trim(),
      })
      navigate(backTo)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <form className="app-panel ui-form-grid" onSubmit={handleSubmit}>
      <label className="ui-field">
        <span className="ui-label">{nameLabel}</span>
        <input
          className="ui-input"
          name="name"
          value={form.name}
          onChange={handleChange}
          autoComplete="organization"
          maxLength={120}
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
            maxLength={30}
            pattern="[+0-9 ()\-]*"
            title="Digits, spaces, +, - and brackets only"
            placeholder="+94 …"
          />
        </label>
      </div>

      <label className="ui-field">
        <span className="ui-label">{addressLabel}</span>
        <textarea
          className="ui-input"
          name="address"
          rows={3}
          value={form.address}
          onChange={handleChange}
          autoComplete="street-address"
          maxLength={300}
          placeholder={addressPlaceholder}
        />
      </label>

      {error && (
        <div className="ui-alert ui-alert--danger" role="alert">
          <AlertCircle size={16} strokeWidth={1.8} />
          <span>{error}</span>
        </div>
      )}

      <div className="app-form-actions">
        <Link to={backTo} className="ui-btn ui-btn--outline">
          Cancel
        </Link>
        <button type="submit" className="ui-btn ui-btn--primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  )
}
