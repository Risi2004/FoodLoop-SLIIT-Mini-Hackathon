import { Link } from 'react-router-dom'
import ProfileCard from '../../components/ui/ProfileCard'
import useMyDonations from '../../hooks/useMyDonations'
import { useAuth } from '../../context/AuthContext'
import useFreshProfile from '../../hooks/useFreshProfile'
import { displayNameOf, donorProfileOf } from '../../utils/profile'
import { donationStatus } from '../../utils/donations'
import './DonorProfile.css'

export default function DonorProfile() {
  const { user } = useAuth()
  const { donations, loading, error, loadedAt } = useMyDonations()
  useFreshProfile()
  const profile = donorProfileOf(user)

  const counts = { active: 0, fulfilled: 0, expired: 0 }
  donations.forEach((donation) => {
    counts[donationStatus(donation, loadedAt).key] += 1
  })
  const show = (n) => (loading || error ? '–' : n)

  return (
    <div className="app-page app-page--narrow donor-profile">
      <div className="ui-container">
        <ProfileCard
          name={profile.name || displayNameOf(user)}
          roleLabel="Food donor"
          editTo="/donor/profile/edit"
          details={[
            { label: 'Email', value: profile.email },
            { label: 'Phone', value: profile.contactNo },
            { label: 'Pickup address', value: profile.address },
          ]}
        />

        <section className="donor-profile__activity">
          <div className="app-panel__head">
            <h2 className="app-panel__title">Your donations</h2>
            <Link to="/donor/donations" className="app-panel__link">
              View all
            </Link>
          </div>
          <div className="app-stats">
            <div className="app-stat">
              <span className="app-stat__label">Posted</span>
              <strong className="app-stat__value">{show(donations.length)}</strong>
            </div>
            <div className="app-stat">
              <span className="app-stat__label">Open</span>
              <strong className="app-stat__value">{show(counts.active)}</strong>
            </div>
            <div className="app-stat">
              <span className="app-stat__label">Fully claimed</span>
              <strong className="app-stat__value">{show(counts.fulfilled)}</strong>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
