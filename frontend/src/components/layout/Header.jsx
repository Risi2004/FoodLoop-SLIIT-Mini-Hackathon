import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Bell, ChevronDown, LogOut, Menu, User, X } from 'lucide-react'
import Logo from '../Logo'
import authService from '../../services/auth.service'
import { useAuth } from '../../context/AuthContext'
import { getRoleConfig } from '../../config/navConfig'
import { displayNameOf, initialsOf } from '../../utils/profile'
import useUnreadCount from '../../hooks/useUnreadCount'
import { InstallMenuItem } from '../pwa/InstallApp'
import './Header.css'

/** Top bar for signed-in pages: role navigation and an account menu. */
export default function Header({ role = 'DRIVER' }) {
  const navigate = useNavigate()
  const location = useLocation()
  const config = getRoleConfig(role)
  // From the auth context, so a profile save renames the header straight away
  const { user } = useAuth()
  const name = displayNameOf(user)
  const unread = useUnreadCount(Boolean(config.notifications))

  const [menuOpen, setMenuOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const menuRef = useRef(null)

  // Close both menus whenever the page changes
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMenuOpen(false)
    setDrawerOpen(false)
  }

  useEffect(() => {
    if (!menuOpen) return undefined
    const onPointer = (event) => {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const onKey = (event) => event.key === 'Escape' && setMenuOpen(false)
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  async function handleLogout() {
    await authService.logout()
    navigate('/login', { replace: true })
  }

  const linkClass = (base) => ({ isActive }) => `${base}${isActive ? ' is-active' : ''}`

  return (
    <header className="app-header">
      <div className="ui-container app-header__bar">
        <Link to={config.home} className="app-header__brand" aria-label="FoodLoop home">
          <Logo compact />
        </Link>

        <nav className="app-header__nav" aria-label="Main">
          {config.nav.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} className={linkClass('app-header__link')}>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="app-header__actions">
          {config.notifications && (
            <NavLink
              to={config.notifications}
              className={linkClass('app-header__icon')}
              aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
            >
              <Bell size={18} strokeWidth={1.7} />
              {unread > 0 && (
                <span className="app-header__badge" aria-hidden="true">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </NavLink>
          )}

          <div className="app-header__account" ref={menuRef}>
            <button
              type="button"
              className="app-header__account-btn"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              <span className="app-header__avatar" aria-hidden="true">
                {initialsOf(name)}
              </span>
              <span className="app-header__name">{name}</span>
              <ChevronDown size={15} strokeWidth={1.8} aria-hidden="true" />
            </button>

            {menuOpen && (
              <div className="app-header__menu" role="menu">
                <div className="app-header__menu-head">
                  <strong>{name}</strong>
                  <span>{config.label} account</span>
                </div>
                {config.profile && (
                  <Link to={config.profile} role="menuitem">
                    <User size={16} strokeWidth={1.7} />
                    Profile
                  </Link>
                )}
                {config.infoLinks.map(({ to, label }) => (
                  <Link key={to} to={to} role="menuitem">
                    {label}
                  </Link>
                ))}
                <InstallMenuItem className="app-header__menu-install" onDone={() => setMenuOpen(false)} />
                <button type="button" role="menuitem" onClick={handleLogout}>
                  <LogOut size={16} strokeWidth={1.7} />
                  Log out
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="app-header__toggle"
            onClick={() => setDrawerOpen((open) => !open)}
            aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={drawerOpen}
          >
            {drawerOpen ? <X size={22} strokeWidth={1.8} /> : <Menu size={22} strokeWidth={1.8} />}
          </button>
        </div>
      </div>

      {drawerOpen && (
        <div className="app-header__drawer">
          <nav className="ui-container" aria-label="Mobile">
            {config.nav.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass('app-header__drawer-link')}>
                {label}
              </NavLink>
            ))}
            {config.profile && (
              <NavLink to={config.profile} className={linkClass('app-header__drawer-link')}>
                Profile
              </NavLink>
            )}
            {config.infoLinks.map(({ to, label }) => (
              <NavLink key={to} to={to} className={linkClass('app-header__drawer-link')}>
                {label}
              </NavLink>
            ))}
            <InstallMenuItem className="app-header__drawer-link app-header__drawer-install" onDone={() => setDrawerOpen(false)} />
            <button type="button" className="ui-btn ui-btn--outline ui-btn--block" onClick={handleLogout}>
              Log out
            </button>
          </nav>
        </div>
      )}
    </header>
  )
}
