/** The best name we have for a signed-in user, for any role. */
export function displayNameOf(user) {
  return (
    user?.businessName ||
    user?.receiverName ||
    user?.driverName ||
    user?.name ||
    user?.email?.split('@')[0] ||
    'Your account'
  )
}

/** Up to two initials for an avatar. */
export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'FL'
}

function baseProfile(user, name) {
  return {
    name,
    email: user?.email || '',
    contactNo: user?.contactNo || '',
    address: user?.address || '',
    joinedAt: user?.createdAt || null,
  }
}

/** A donor account's editable details, as the server stores them. */
export function donorProfileOf(user) {
  return baseProfile(user, user?.businessName || '')
}

/** A receiver account's editable details, as the server stores them. */
export function receiverProfileOf(user) {
  return baseProfile(user, user?.receiverName || '')
}
