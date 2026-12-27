import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import AuthLayout from '../components/auth/AuthLayout'
import authService from '../services/auth.service'
import loginImg from '../assets/images/volunteer-produce-box.webp'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const result = await authService.login(email, password)
      const role = result?.data?.user?.role || authService.getRole()
      const from = location.state?.from?.pathname
      navigate(from || authService.getDashboardPath(role), { replace: true })
    } catch (err) {
      setError(err.message || 'We couldn’t log you in. Check your email and password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthLayout
      image={loginImg}
      imageAlt="A smiling volunteer carrying a box of fresh vegetables, fruit and eggs at a food drive"
      imagePosition="42% center"
    >
      <h1 className="auth-title">Log in</h1>
      <p className="ui-body auth-sub">Welcome back. Log in to see your listings, claims or pickups.</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        {error && (
          <div className="auth-error" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        <label className="ui-field">
          <span className="ui-label">Email</span>
          <input
            className="ui-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>

        <div className="ui-field">
          <div className="auth-label-row">
            <label className="ui-label" htmlFor="login-password">
              Password
            </label>
            <Link to="/contact" className="auth-link">
              Forgot password?
            </Link>
          </div>
          <div className="auth-password">
            <input
              id="login-password"
              className="ui-input"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} strokeWidth={1.8} /> : <Eye size={17} strokeWidth={1.8} />}
            </button>
          </div>
        </div>

        <button type="submit" className="ui-btn ui-btn--primary ui-btn--block auth-submit" disabled={loading}>
          {loading ? 'Logging in…' : 'Log in'}
        </button>
      </form>

      <p className="auth-alt">
        New to FoodLoop? Sign up as a <Link to="/signup/donor">donor</Link>,{' '}
        <Link to="/signup/receiver">receiver</Link> or <Link to="/signup/driver">driver</Link>.
      </p>
    </AuthLayout>
  )
}
