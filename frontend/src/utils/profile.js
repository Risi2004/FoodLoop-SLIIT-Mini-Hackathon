export function readStoredUser() {
  try {
    const raw = localStorage.getItem('foodloop_user') || localStorage.getItem('user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function mergeReceiverProfile(user) {
  const stored = readStoredUser()
  const profile = { ...stored, ...user }
  return {
    name:
      profile?.organizationName ||
      profile?.receiverName ||
      profile?.name ||
      profile?.fullName ||
      profile?.email?.split('@')[0] ||
      'Community Receiver',
    email: profile?.email || '',
    contactNo: profile?.phone || profile?.contactPhone || profile?.contactNo || '',
    address: profile?.address || profile?.organizationAddress || '',
    role: profile?.role || 'RECEIVER',
    joinedAt: profile?.joinedAt || profile?.createdAt || null,
  }
}

/** The best name we have for a signed-in user, for any role. */
export function displayNameOf(user) {
  return (
    user?.businessName ||
    user?.organizationName ||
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
