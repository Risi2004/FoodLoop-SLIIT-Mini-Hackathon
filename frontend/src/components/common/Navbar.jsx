import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import Logo from '../Logo'
import './Navbar.css'

// Scroll so a section's content sits in the middle of the space under the
// navbar, or lines up with its top when the content is taller than that space.
function scrollToSection(id) {
  const section = document.getElementById(id)
  if (!section) return

  if (id === 'home') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } else {
    const nav = document.querySelector('.site-nav')
    const navHeight = nav ? nav.getBoundingClientRect().height : 0
    const content = section.firstElementChild || section
    const box = content.getBoundingClientRect()
    const space = window.innerHeight - navHeight
    const offset = box.height < space ? (space - box.height) / 2 : 16
    window.scrollTo({
      top: window.scrollY + box.top - navHeight - offset,
      behavior: 'smooth',
    })
  }
  window.history.replaceState(null, '', `#${id}`)
}

const LINKS = [
  { id: 'home', label: 'Home', to: '/' },
  { id: 'how-it-works', label: 'How it works', to: '/#how-it-works' },
  { id: 'demo', label: 'Demo', to: '/demo', page: true },
  { id: 'about', label: 'About', to: '/about' },
  { id: 'contact', label: 'Contact', to: '/contact' },
]

export default function Navbar() {
  const location = useLocation()
  const isHome = location.pathname === '/'
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState('home')

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8)
      if (!isHome) return
      // Highlight the section currently under the navbar
      let current = 'home'
      for (const { id } of LINKS) {
        const section = document.getElementById(id)
        if (section && section.getBoundingClientRect().top <= 120) current = id
      }
      setActiveSection(current)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [isHome])

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [menuOpen])

  const isActive = (link) =>
    isHome ? activeSection === link.id : location.pathname === link.to

  const closeMenu = () => setMenuOpen(false)

  function renderLink(link, className) {
    const active = isActive(link)
    const props = {
      className: `${className}${active ? ' is-active' : ''}`,
      'aria-current': active ? 'page' : undefined,
      onClick: closeMenu,
    }
    // On the landing page, links to its own sections scroll in place
    return isHome && !link.page ? (
      <a
        key={link.id}
        href={`#${link.id}`}
        {...props}
        onClick={(event) => {
          event.preventDefault()
          closeMenu()
          scrollToSection(link.id)
        }}
      >
        {link.label}
      </a>
    ) : (
      <Link key={link.id} to={link.to} {...props}>
        {link.label}
      </Link>
    )
  }

  return (
    <header
      className={`site-nav${scrolled || menuOpen ? ' is-scrolled' : ''}${menuOpen ? ' is-open' : ''}`}
    >
      <div className="ui-container site-nav__bar">
        <Link to="/" className="site-nav__brand" aria-label="FoodLoop home" onClick={closeMenu}>
          <Logo compact />
        </Link>

        <nav className="site-nav__links" aria-label="Main">
          {LINKS.map((link) => renderLink(link, 'site-nav__link'))}
        </nav>

        <div className="site-nav__actions">
          <Link to="/login" className="site-nav__login">
            Log in
          </Link>
          <Link to="/signup/donor" className="ui-btn ui-btn--outline ui-btn--sm">
            Get started
            <ArrowRight size={15} strokeWidth={1.8} />
          </Link>
        </div>

        <button
          type="button"
          className="site-nav__toggle"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X size={22} strokeWidth={1.8} /> : <Menu size={22} strokeWidth={1.8} />}
        </button>
      </div>

      {menuOpen && (
        <div className="site-nav__drawer">
          <nav className="ui-container" aria-label="Mobile">
            {LINKS.map((link) => renderLink(link, 'site-nav__drawer-link'))}
            <div className="site-nav__drawer-actions">
              <Link to="/login" className="ui-btn ui-btn--outline ui-btn--block" onClick={closeMenu}>
                Log in
              </Link>
              <Link to="/signup/donor" className="ui-btn ui-btn--primary ui-btn--block" onClick={closeMenu}>
                Get started
                <ArrowRight size={16} strokeWidth={1.8} />
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
