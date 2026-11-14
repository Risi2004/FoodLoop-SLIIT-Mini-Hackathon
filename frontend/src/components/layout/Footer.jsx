import { Link } from 'react-router-dom'
import Logo from '../Logo'
import { PUBLIC_FOOTER_LINKS, getRoleConfig } from '../../config/navConfig'
import './Footer.css'

const LEGAL_LINKS = [
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/terms', label: 'Terms & Conditions' },
]

const SOCIAL_LINKS = [
  {
    label: 'WhatsApp',
    icon: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  },
  {
    label: 'Facebook',
    icon: <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />,
  },
  {
    label: 'Instagram',
    icon: (
      <>
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </>
    ),
  },
  {
    label: 'X',
    icon: <path d="M4 4l16 16M20 4L4 20" />,
  },
]

export default function Footer({ role = null }) {
  const quickLinks = role
    ? getRoleConfig(role).footerLinks
    : PUBLIC_FOOTER_LINKS

  return (
    <footer className="fl-footer">
      <div className="fl-footer__inner">
        <div className="fl-footer__brand">
          <div className="fl-footer__logo">
            <Logo />
          </div>
          <p className="fl-footer__desc">
            A high-tech, real-time digital ecosystem powered by Artificial
            Intelligence that bridges the critical gap between food surplus and
            food scarcity to build a sustainable circular economy.
          </p>
          <div className="fl-footer__social">
            <span>follow us</span>
            <div className="fl-footer__social-icons" aria-label="Social links">
              {SOCIAL_LINKS.map(({ label, icon }) => (
                <a key={label} href="#" aria-label={label}>
                  <svg
                    viewBox="0 0 24 24"
                    width="16"
                    height="16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {icon}
                  </svg>
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="fl-footer__col">
          <h3>Quick Links</h3>
          <ul>
            {quickLinks.map(({ to, label }) => (
              <li key={`${to}-${label}`}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="fl-footer__col">
          <h3>Legal</h3>
          <ul>
            {LEGAL_LINKS.map(({ to, label }) => (
              <li key={to}>
                <Link to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="fl-footer__credit">
          <p>
            Designed &amp; Developed by <strong>SE_015</strong>
          </p>
        </div>
      </div>

      <div className="fl-footer__bottom">
        <p>© {new Date().getFullYear()} FoodLoop. All rights reserved.</p>
      </div>
    </footer>
  )
}
