import AppHead from '../../components/ui/AppHead'
import ProfileEditForm from '../../components/profile/ProfileEditForm'
import { useAuth } from '../../context/AuthContext'
import { receiverProfileOf } from '../../utils/profile'

export default function ReceiverProfileEdit() {
  const { user } = useAuth()
  const profile = receiverProfileOf(user)

  return (
    <div className="app-page app-page--narrow">
      <div className="ui-container">
        <AppHead title="Edit profile" back={{ to: '/receiver/profile', label: 'Profile' }} />
        <ProfileEditForm
          initial={profile}
          backTo="/receiver/profile"
          nameLabel="Organisation name"
          addressLabel="Delivery address"
          addressPlaceholder="Where drivers should bring claimed food"
        />
      </div>
    </div>
  )
}
