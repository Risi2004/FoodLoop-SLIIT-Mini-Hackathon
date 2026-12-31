/** Navigation for each signed-in role. About sits last in the top nav; Contact lives in the account menu. */

export const DRIVER_NAV = [
  { to: '/driver', label: 'Home', end: true },
  { to: '/delivery', label: 'Deliveries' },
  { to: '/my-pickups', label: 'My pickups' },
]

export const DONOR_NAV = [
  { to: '/donor', label: 'Home', end: true },
  { to: '/donor/new', label: 'Donate food' },
  { to: '/donor/donations', label: 'My donations' },
]

export const RECEIVER_NAV = [
  { to: '/receiver', label: 'Home', end: true },
  { to: '/receiver/find', label: 'Find food' },
  { to: '/receiver/claims', label: 'My claims' },
]

export const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/users', label: 'Accounts' },
  { to: '/admin/reports', label: 'Reports' },
]

const ABOUT_LINK = { to: '/about', label: 'About' }
const CONTACT_LINK = { to: '/contact', label: 'Contact' }

export const PUBLIC_FOOTER_LINKS = [{ to: '/', label: 'Home' }, ABOUT_LINK, CONTACT_LINK]

function roleConfig(roleNav, extra) {
  // The role's own pages first, then About
  const nav = [...roleNav, ABOUT_LINK]
  return {
    ...extra,
    nav,
    footerLinks: [...nav.map(({ to, label }) => ({ to, label })), CONTACT_LINK],
    infoLinks: [CONTACT_LINK],
  }
}

export const ROLE_CONFIG = {
  DRIVER: roleConfig(DRIVER_NAV, {
    label: 'Driver',
    home: '/driver',
    profile: '/profile',
    notifications: '/notifications',
  }),
  DONOR: roleConfig(DONOR_NAV, {
    label: 'Donor',
    home: '/donor',
    profile: '/donor/profile',
    notifications: '/donor/notifications',
  }),
  RECEIVER: roleConfig(RECEIVER_NAV, {
    label: 'Receiver',
    home: '/receiver',
    profile: '/receiver/profile',
    notifications: '/receiver/notifications',
  }),
  // Admins have no profile page of their own
  ADMIN: roleConfig(ADMIN_NAV, {
    label: 'Admin',
    home: '/admin',
    profile: null,
    notifications: '/admin/notifications',
  }),
}

export function getRoleConfig(role) {
  const key = (role || '').toUpperCase()
  return ROLE_CONFIG[key] || ROLE_CONFIG.DRIVER
}
