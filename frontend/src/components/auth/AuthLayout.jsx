import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Logo from '../Logo'
import './AuthLayout.css'

/** Split screen for login and sign-up: the form on the left, a photo on the right. */
export default function AuthLayout({ image, imageAlt, imagePosition, caption, wide = false, children }) {
  return (
    <div className="ui-page auth">
      <div className="auth__panel">
        <header className="auth__top">
          <Link to="/" className="auth__brand" aria-label="FoodLoop home">
            <Logo compact />
          </Link>
          <Link to="/" className="auth__back">
            <ArrowLeft size={15} strokeWidth={1.8} />
            Back to site
          </Link>
        </header>

        <main className="auth__main">
          <div className={`auth__content${wide ? ' auth__content--wide' : ''}`}>{children}</div>
        </main>
      </div>

      <aside className="auth__media" aria-hidden={!imageAlt}>
        <figure>
          <img
            src={image}
            alt={imageAlt || ''}
            style={imagePosition ? { objectPosition: imagePosition } : undefined}
          />
          {caption && <figcaption>{caption}</figcaption>}
        </figure>
      </aside>
    </div>
  )
}
