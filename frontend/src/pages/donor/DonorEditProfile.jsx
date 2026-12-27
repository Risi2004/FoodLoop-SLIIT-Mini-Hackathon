import AppHead from '../../components/ui/AppHead'
import ProfileEditForm from '../../components/profile/ProfileEditForm'
import { useAuth } from '../../context/AuthContext'
import { donorProfileOf } from '../../utils/profile'

export default function DonorEditProfile() {
  const { user } = useAuth()
  const profile = donorProfileOf(user)

  return (
    <div className="app-page app-page--narrow">
      <div className="ui-container">
        <AppHead title="Edit profile" back={{ to: '/donor/profile', label: 'Profile' }} />
        <ProfileEditForm
          initial={profile}
          backTo="/donor/profile"
          nameLabel="Business or contact name"
          addressLabel="Pickup address"
          addressPlaceholder="Street, area and city"
        />
      </div>
    </div>
  )
}
