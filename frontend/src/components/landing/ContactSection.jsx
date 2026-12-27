import { useState } from 'react'
import { ArrowRight, Mail, MapPin } from 'lucide-react'
import teamImg from '../../assets/images/contact-volunteers.webp'
import './ContactSection.css'

const CONTACT_EMAIL = 'foodloop@gmail.com'
const EMPTY_FORM = { name: '', email: '', subject: 'General question', message: '' }

/** Contact form. `asPage` makes it the main heading of the Contact page. */
export default function ContactSection({ asPage = false }) {
  const Heading = asPage ? 'h1' : 'h2'
  const [form, setForm] = useState(EMPTY_FORM)
  const [opened, setOpened] = useState(false)

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }))

  function handleSubmit(event) {
    event.preventDefault()
    // No backend inbox yet: hand the message to the visitor's email app.
    const subject = `[FoodLoop] ${form.subject}`
    const body = `${form.message}\n\nFrom: ${form.name} <${form.email}>`
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    setOpened(true)
  }

  return (
    <section
      id="contact"
      className={`ui-section contact${asPage ? ' contact--page' : ' ui-section--band'}`}
    >
      <div className="ui-container contact__grid">
        <div className="contact__intro">
          <Heading className={asPage ? 'ui-display contact__title' : 'ui-h2'}>
            Questions or
            <br />
            <span className="ui-accent">partnerships?</span>
          </Heading>
          <p className="ui-body contact__text">
            Write to us about donating, volunteering or receiving food. The form opens your email
            app with your message filled in.
          </p>

          <ul className="contact__details">
            <li>
              <Mail size={18} strokeWidth={1.6} aria-hidden="true" />
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </li>
            <li>
              <MapPin size={18} strokeWidth={1.6} aria-hidden="true" />
              <span>Colombo, Sri Lanka</span>
            </li>
          </ul>

          {asPage && (
            <img
              src={teamImg}
              alt="A circle of smiling volunteers joining hands, seen from below against the sky"
              className="contact__photo"
              loading="lazy"
            />
          )}
        </div>

        <div className="ui-card contact__card">
          {opened ? (
            <div className="contact__done" role="status">
              <h3 className="ui-h3">Check your email app</h3>
              <p className="ui-body">
                Your message should be open and ready to send. If nothing opened, write to us at{' '}
                <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
              </p>
              <button
                type="button"
                className="ui-btn ui-btn--outline ui-btn--sm"
                onClick={() => {
                  setForm(EMPTY_FORM)
                  setOpened(false)
                }}
              >
                Write another message
              </button>
            </div>
          ) : (
            <form className="contact__form" onSubmit={handleSubmit}>
              <div className="contact__row">
                <label className="ui-field">
                  <span className="ui-label">Name</span>
                  <input
                    className="ui-input"
                    type="text"
                    autoComplete="name"
                    value={form.name}
                    onChange={update('name')}
                    required
                  />
                </label>
                <label className="ui-field">
                  <span className="ui-label">Email</span>
                  <input
                    className="ui-input"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={update('email')}
                    required
                  />
                </label>
              </div>

              <label className="ui-field">
                <span className="ui-label">I’m writing about</span>
                <select className="ui-input" value={form.subject} onChange={update('subject')}>
                  <option>General question</option>
                  <option>Donating food</option>
                  <option>Volunteering as a driver</option>
                  <option>Receiving food for an organisation</option>
                </select>
              </label>

              <label className="ui-field">
                <span className="ui-label">Message</span>
                <textarea
                  className="ui-input"
                  rows={5}
                  value={form.message}
                  onChange={update('message')}
                  required
                />
              </label>

              <button type="submit" className="ui-btn ui-btn--primary contact__submit">
                Write email
                <ArrowRight size={16} strokeWidth={1.8} />
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
