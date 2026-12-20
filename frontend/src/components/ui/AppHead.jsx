import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

/** Title row for signed-in pages: optional back link, title, subtitle and actions. */
export default function AppHead({ title, subtitle, back, actions }) {
  return (
    <header className="app-head">
      <div>
        {back && (
          <Link to={back.to} className="app-head__back">
            <ArrowLeft size={15} strokeWidth={1.8} />
            {back.label}
          </Link>
        )}
        <h1 className="app-head__title">{title}</h1>
        {subtitle && <p className="ui-body app-head__sub">{subtitle}</p>}
      </div>
      {actions && <div className="app-head__actions">{actions}</div>}
    </header>
  )
}
