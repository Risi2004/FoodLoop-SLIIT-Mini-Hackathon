import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, Camera, Eye, EyeOff } from 'lucide-react'
import AuthLayout from '../components/auth/AuthLayout'
import FileUploadField from '../components/auth/FileUploadField'
import authService from '../services/auth.service'
import donorImg from '../assets/images/donor.webp'
import receiverImg from '../assets/images/receiver.webp'
import driverImg from '../assets/images/role-driver.webp'
import './SignupPage.css'

const ROLES = {
  donor: {
    tab: 'Donor',
    title: 'Create a donor account',
    intro: 'For restaurants, bakeries, hotels and anyone with food to give away.',
    image: donorImg,
    imageAlt: 'Volunteers serving cooked food from trays at a street table',
    caption: 'Listing surplus food takes a few minutes.',
    nameField: 'businessName',
    nameLabel: 'Business name',
    typeField: 'donorType',
    typeLabel: 'Business type',
    types: ['Restaurant', 'Bakery', 'Hotel', 'Supermarket', 'Wedding Hall', 'Event Organizer', 'Individual'],
    files: [
      { key: 'businessReg', field: 'businessRegistrationDocument', label: 'Business registration' },
      { key: 'addressProof', field: 'addressProof', label: 'Proof of address' },
    ],
  },
  receiver: {
    tab: 'Receiver',
    title: 'Create a receiver account',
    intro: 'For NGOs, community kitchens and other groups that feed people.',
    image: receiverImg,
    imageAlt: 'Children and a volunteer at a community centre',
    imagePosition: 'center 85%',
    caption: 'Claim food for the people you serve.',
    nameField: 'receiverName',
    nameLabel: 'Organisation name',
    typeField: 'receiverType',
    typeLabel: 'Organisation type',
    types: ['NGO', 'Food Bank', 'Community Kitchen', 'Orphanage', 'Elder Home', 'Shelter', 'School Feeding Program'],
    files: [
      { key: 'businessReg', field: 'businessRegistrationDocument', label: 'Registration document' },
      { key: 'addressProof', field: 'addressProof', label: 'Proof of address' },
    ],
  },
  driver: {
    tab: 'Driver',
    title: 'Volunteer as a driver',
    intro: 'Collect claimed food and deliver it, using the route map in the app.',
    image: driverImg,
    imageAlt: 'A smiling driver in his van checking a parcel before a delivery',
    imagePosition: '30% center',
    caption: 'Collect claimed food and deliver it nearby.',
    nameField: 'driverName',
    nameLabel: 'Full name',
    files: [
      { key: 'nic', field: 'nicFrontBack', label: 'NIC, front and back' },
      { key: 'license', field: 'drivingLicenseFrontBack', label: 'Driving licence, front and back' },
    ],
  },
}

const VEHICLES = [
  { id: 'scooter', label: 'Scooter' },
  { id: 'motorcycle', label: 'Motorcycle' },
  { id: 'car', label: 'Car' },
  { id: 'truck', label: 'Van / truck' },
]

const EMPTY = {
  name: '',
  type: '',
  email: '',
  contactNo: '',
  address: '',
  vehicleType: 'scooter',
  vehicleNumber: '',
  password: '',
  confirm: '',
}

export default function SignupPage() {
  const { roleType } = useParams()
  const navigate = useNavigate()
  const role = ROLES[roleType] ? roleType : 'donor'
  const config = ROLES[role]

  const [form, setForm] = useState(EMPTY)
  const [files, setFiles] = useState({})
  const [photo, setPhoto] = useState(null) // { file, url }
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const photoInput = useRef(null)

  // Free the preview URL when the photo changes or the page closes
  useEffect(() => () => photo && URL.revokeObjectURL(photo.url), [photo])

  function choosePhoto(event) {
    const file = event.target.files?.[0]
    if (file) setPhoto({ file, url: URL.createObjectURL(file) })
  }

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))

  function switchRole(next) {
    if (next === role) return
    setError('')
    setFiles({})
    setForm((prev) => ({ ...prev, type: '' }))
    navigate(`/signup/${next}`, { replace: true })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (form.password.length < 6) {
      setError('Your password needs at least 6 characters.')
      return
    }
    if (form.password !== form.confirm) {
      setError('The two passwords don’t match.')
      return
    }

    const payload = new FormData()
    payload.append('role', role.toUpperCase())
    payload.append('email', form.email.trim())
    payload.append('password', form.password)
    payload.append('contactNo', form.contactNo.trim())
    payload.append('address', form.address.trim())
    payload.append(config.nameField, form.name.trim())
    if (config.typeField) payload.append(config.typeField, form.type || config.types[0])
    if (role === 'driver') {
      payload.append('vehicleType', form.vehicleType)
      payload.append('vehicleNumber', form.vehicleNumber.trim())
    }
    if (photo) payload.append('profilePhoto', photo.file)
    config.files.forEach(({ key, field }) => {
      if (files[key]) payload.append(field, files[key])
    })

    setLoading(true)
    try {
      await authService.register(payload)
      // Registering also signs the user in
      navigate(
        authService.isAuthenticated() ? authService.getDashboardPath(role.toUpperCase()) : '/login',
        { replace: true }
      )
    } catch (err) {
      setError(err.message || 'We couldn’t create your account. Check your details and try again.')
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      image={config.image}
      imageAlt={config.imageAlt}
      imagePosition={config.imagePosition}
      caption={config.caption}
      wide
    >
      <div className="signup-roles" role="tablist" aria-label="Account type">
        {Object.entries(ROLES).map(([id, item]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={role === id}
            className={role === id ? 'is-active' : ''}
            onClick={() => switchRole(id)}
          >
            {item.tab}
          </button>
        ))}
      </div>

      <h1 className="auth-title signup-title">{config.title}</h1>
      <p className="ui-body auth-sub">{config.intro}</p>

      <form className="auth-form" onSubmit={handleSubmit} key={role}>
        {error && (
          <div className="auth-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        <div className="signup-photo">
          <button
            type="button"
            className="signup-photo__circle"
            onClick={() => photoInput.current?.click()}
            aria-label="Choose a profile photo"
          >
            {photo ? <img src={photo.url} alt="" /> : <Camera size={20} strokeWidth={1.6} />}
          </button>
          <div>
            <button type="button" className="auth-link" onClick={() => photoInput.current?.click()}>
              {photo ? 'Change photo' : 'Add a profile photo'}
            </button>
            <p className="ui-small">Optional</p>
          </div>
          <input
            ref={photoInput}
            type="file"
            accept="image/*"
            hidden
            onChange={choosePhoto}
          />
        </div>

        <div className={config.typeField ? 'auth-row' : undefined}>
          <label className="ui-field">
            <span className="ui-label">{config.nameLabel}</span>
            <input
              className="ui-input"
              type="text"
              autoComplete={role === 'driver' ? 'name' : 'organization'}
              value={form.name}
              onChange={update('name')}
              required
              minLength={2}
            />
          </label>
          {config.typeField && (
            <label className="ui-field">
              <span className="ui-label">{config.typeLabel}</span>
              <select className="ui-input" value={form.type || config.types[0]} onChange={update('type')}>
                {config.types.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </label>
          )}
        </div>

        {role === 'driver' && (
          <>
            <fieldset className="signup-vehicles">
              <legend className="ui-label">Vehicle</legend>
              <div>
                {VEHICLES.map((vehicle) => (
                  <label key={vehicle.id} className={form.vehicleType === vehicle.id ? 'is-active' : ''}>
                    <input
                      type="radio"
                      name="vehicleType"
                      value={vehicle.id}
                      checked={form.vehicleType === vehicle.id}
                      onChange={update('vehicleType')}
                    />
                    {vehicle.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="ui-field">
              <span className="ui-label">Vehicle number</span>
              <input
                className="ui-input"
                type="text"
                placeholder="e.g. BCD-2418"
                value={form.vehicleNumber}
                onChange={update('vehicleNumber')}
                required
                minLength={2}
              />
            </label>
          </>
        )}

        <div className="auth-row">
          <label className="ui-field">
            <span className="ui-label">Email</span>
            <input
              className="ui-input"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={update('email')}
              required
            />
          </label>
          <label className="ui-field">
            <span className="ui-label">Phone number</span>
            <input
              className="ui-input"
              type="tel"
              autoComplete="tel"
              placeholder="e.g. 077 123 4567"
              value={form.contactNo}
              onChange={update('contactNo')}
              required
              minLength={5}
            />
          </label>
        </div>

        <label className="ui-field">
          <span className="ui-label">{role === 'driver' ? 'Home address' : 'Address'}</span>
          <input
            className="ui-input"
            type="text"
            autoComplete="street-address"
            value={form.address}
            onChange={update('address')}
            required
            minLength={2}
          />
        </label>

        <div className="auth-row">
          <label className="ui-field">
            <span className="ui-label">Password</span>
            <div className="auth-password">
              <input
                className="ui-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={update('password')}
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
              >
                {showPassword ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
              </button>
            </div>
          </label>
          <label className="ui-field">
            <span className="ui-label">Confirm password</span>
            <input
              className="ui-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.confirm}
              onChange={update('confirm')}
              required
            />
          </label>
        </div>
        <p className="ui-small signup-hint">At least 6 characters.</p>

        <div className="signup-docs">
          <p className="ui-label">Documents (optional)</p>
          <p className="ui-small">Add these now or skip them. They’re stored with your account.</p>
          <div className="signup-docs__list">
            {config.files.map(({ key, label }) => (
              <FileUploadField
                key={key}
                id={`${role}-${key}`}
                label={label}
                file={files[key] || null}
                onChange={(file) => setFiles((prev) => ({ ...prev, [key]: file }))}
              />
            ))}
          </div>
        </div>

        <button type="submit" className="ui-btn ui-btn--primary ui-btn--block auth-submit" disabled={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </button>
        <p className="ui-small signup-terms">
          By creating an account you agree to our <Link to="/terms">Terms</Link> and{' '}
          <Link to="/privacy">Privacy Policy</Link>.
        </p>
      </form>

      <p className="auth-alt">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  )
}
