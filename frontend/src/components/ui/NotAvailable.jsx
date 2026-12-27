import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import './NotAvailable.css'

/**
 * Page for a feature that has no backend yet. Says plainly what it will do
 * and sends people somewhere useful instead of showing sample data.
 * `links` is a list of { to, label }; the first is the primary action.
 */
export default function NotAvailable({ icon: Icon, eyebrow, title, text, points = [], links = [] }) {
  return (
    <div className="app-page not-available">
      <div className="ui-container">
        <section className="not-available__card">
          {Icon && (
            <span className="not-available__icon" aria-hidden="true">
              <Icon size={24} strokeWidth={1.6} />
            </span>
          )}
          {eyebrow && <p className="not-available__eyebrow">{eyebrow}</p>}
          <h1 className="not-available__title">{title}</h1>
          <p className="ui-body not-available__text">{text}</p>

          {points.length > 0 && (
            <ul className="not-available__points">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          )}

          {links.length > 0 && (
            <div className="not-available__actions">
              {links.map((link, i) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`ui-btn ${i === 0 ? 'ui-btn--primary' : 'ui-btn--outline'}`}
                >
                  {link.label}
                  {i === 0 && <ArrowRight size={16} strokeWidth={1.8} />}
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
