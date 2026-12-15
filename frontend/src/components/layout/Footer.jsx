import { Link } from 'react-router-dom'
import Logo from '../Logo'
import { PUBLIC_FOOTER_LINKS, getRoleConfig } from '../../config/navConfig'
import './Footer.css'

const JOIN_LINKS = [
  { to: '/signup/donor', label: 'Donate food' },
  { to: '/signup/receiver', label: 'Receive food' },
  { to: '/signup/driver', label: 'Volunteer as a driver' },
]

const LEGAL_LINKS = [
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms & Conditions' },
]

function FooterColumn({ title, links }) {
  return (
    <div className="site-footer__col">
      <h3>{title}</h3>
      <ul>
        {links.map(({ to, label }) => (
          <li key={`${to}-${label}`}>
            <Link to={to}>{label}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Footer({ role = null }) {
  const quickLinks = role ? getRoleConfig(role).footerLinks : PUBLIC_FOOTER_LINKS

  return (
    <footer className="site-footer">
      <div className="ui-container">
        <div className="site-footer__top">
          <div className="site-footer__brand">
            <Logo compact />
            <p>
              Connecting food donors, community receivers and volunteer drivers so surplus food
              reaches people instead of landfill.
            </p>
            <a href="mailto:foodloop@gmail.com" className="site-footer__email">
              foodloop@gmail.com
            </a>
          </div>

          <FooterColumn title="Explore" links={quickLinks} />
          {!role && <FooterColumn title="Join" links={JOIN_LINKS} />}
          <FooterColumn title="Legal" links={LEGAL_LINKS} />
        </div>

        <div className="site-footer__bottom">
          <p>© {new Date().getFullYear()} FoodLoop. All rights reserved.</p>
          <p>
            Designed &amp; developed by <strong>SE_015</strong>
          </p>
        </div>
      </div>
    </footer>
  )
}
