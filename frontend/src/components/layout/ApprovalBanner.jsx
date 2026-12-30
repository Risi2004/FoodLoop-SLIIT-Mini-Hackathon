import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Clock, ShieldAlert } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import authService from '../../services/auth.service'
import './ApprovalBanner.css'

const WHAT_WAITS = {
  DONOR: 'post food',
  RECEIVER: 'claim food',
  DRIVER: 'take deliveries',
}

/**
 * Shown on every signed-in page while the account isn't approved yet, or was
 * rejected. Re-checks the account when the tab regains focus, so it goes away
 * on its own once an admin approves.
 */
export default function ApprovalBanner() {
  const { user } = useAuth()
  const status = user?.status
  const waiting = status === 'PENDING' || status === 'REJECTED'

  useEffect(() => {
    if (!waiting) return undefined
    authService.refreshProfile()
    const onFocus = () => authService.refreshProfile()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [waiting])

  if (!waiting) return null
  const action = WHAT_WAITS[user?.role] || 'use FoodLoop fully'

  if (status === 'REJECTED') {
    return (
      <div className="approval-banner approval-banner--rejected" role="status">
        <div className="ui-container approval-banner__inner">
          <ShieldAlert size={18} strokeWidth={1.8} aria-hidden="true" />
          <p>
            <strong>Your account wasn’t approved.</strong>{' '}
            {user.reviewNote ? <>Reason: {user.reviewNote}. </> : null}
            If you think this is a mistake, <Link to="/contact">contact us</Link>.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="approval-banner" role="status">
      <div className="ui-container approval-banner__inner">
        <Clock size={18} strokeWidth={1.8} aria-hidden="true" />
        <p>
          <strong>Your account is waiting for approval.</strong> A FoodLoop admin checks every new
          account. You can look around now, and you’ll be able to {action} once you’re approved.
        </p>
      </div>
    </div>
  )
}
