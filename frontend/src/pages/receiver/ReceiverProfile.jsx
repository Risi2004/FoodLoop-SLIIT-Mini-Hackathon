import { Link } from 'react-router-dom'
import ProfileCard from '../../components/ui/ProfileCard'
import { useAuth } from '../../context/AuthContext'
import useMyClaims from '../../hooks/useMyClaims'
import { claimStatus } from '../../utils/claims'
import useFreshProfile from '../../hooks/useFreshProfile'
import { displayNameOf, receiverProfileOf } from '../../utils/profile'
import './ReceiverProfile.css'

export default function ReceiverProfile() {
  const { user } = useAuth()
  useFreshProfile()
  const profile = receiverProfileOf(user)
  const { claims, loading, error } = useMyClaims()
  const show = (n) => (loading || error ? '–' : n)
  const delivered = claims.filter((c) => claimStatus(c).key === 'delivered').length

  const joined = profile.joinedAt
    ? new Date(profile.joinedAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    : ''

  return (
    <div className="app-page app-page--narrow receiver-profile">
      <div className="ui-container">
        <ProfileCard
          name={profile.name || displayNameOf(user)}
          roleLabel={joined ? `Community receiver · Joined ${joined}` : 'Community receiver'}
          editTo="/receiver/profile/edit"
          details={[
            { label: 'Email', value: profile.email },
            { label: 'Phone', value: profile.contactNo },
            { label: 'Delivery address', value: profile.address },
          ]}
        />

        <section className="receiver-profile__activity">
          <div className="app-panel__head">
            <h2 className="app-panel__title">Your claims</h2>
            <Link to="/receiver/claims" className="app-panel__link">
              View all
            </Link>
          </div>
          <div className="app-stats">
            <div className="app-stat">
              <span className="app-stat__label">Claims made</span>
              <strong className="app-stat__value">{show(claims.length)}</strong>
            </div>
            <div className="app-stat">
              <span className="app-stat__label">Delivered</span>
              <strong className="app-stat__value">{show(delivered)}</strong>
            </div>
            <div className="app-stat">
              <span className="app-stat__label">Still to come</span>
              <strong className="app-stat__value">{show(claims.length - delivered)}</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
