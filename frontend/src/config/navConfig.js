/** Navigation for each signed-in role. About and Contact live in the account menu and footer. */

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

const INFO_LINKS = [
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
]

export const PUBLIC_FOOTER_LINKS = [{ to: '/', label: 'Home' }, ...INFO_LINKS]

function roleConfig(nav, extra) {
  return {
    ...extra,
    nav,
    footerLinks: [...nav.map(({ to, label }) => ({ to, label })), ...INFO_LINKS],
    infoLinks: INFO_LINKS,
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
}

export function getRoleConfig(role) {
  const key = (role || '').toUpperCase()
  return ROLE_CONFIG[key] || ROLE_CONFIG.DRIVER
}
