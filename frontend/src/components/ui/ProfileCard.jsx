import { Link } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import { initialsOf } from '../../utils/profile'
import './ProfileCard.css'

/**
 * Account summary used on every role's profile page.
 * `details` is a list of { label, value }; empty values show a dash.
 */
export default function ProfileCard({ name, roleLabel, editTo, details }) {
  return (
    <section className="app-panel profile-card">
      <div className="profile-card__head">
        <span className="profile-card__avatar" aria-hidden="true">
          {initialsOf(name)}
        </span>
        <div className="profile-card__who">
          <h1 className="profile-card__name">{name}</h1>
          <p className="ui-small">{roleLabel}</p>
        </div>
        {editTo && (
          <Link to={editTo} className="ui-btn ui-btn--outline ui-btn--sm profile-card__edit">
            <Pencil size={14} strokeWidth={1.8} />
            Edit
          </Link>
        )}
      </div>

      <dl className="ui-dl profile-card__details">
        {details.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd className={item.value ? '' : 'profile-card__empty'}>{item.value || 'Not added'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
