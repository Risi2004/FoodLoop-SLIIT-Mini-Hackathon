import { useState } from 'react'
import { Link } from 'react-router-dom'
import donorHeroImg from '../../assets/images/donor-hero.webp'
import RoleContact from '../../components/home/RoleContact'
import '../../styles/roleHome.css'

const features = [
  {
        id: 'vision',
    title: 'Quick Listing',
    description:
      'Add the food name, quantity, expiry and pickup address in one short form and post it.',
  },
  {
        id: 'freshness',
    title: 'Safety Confirmation',
    description:
      'You confirm each donation is safe to share, and listings drop off once they pass their expiry.',
  },
  {
        id: 'categorize',
    title: 'Pinned on the Map',
    description:
      'Your pickup address is located on the map so drivers get a real route to your door.',
  },
]

export default function DonorHome() {
  const [feedback, setFeedback] = useState('')
  const [sent, setSent] = useState(false)

  function handleFeedbackSubmit(event) {
    event.preventDefault()
    // No backend inbox yet: hand the feedback to the user's email app.
    window.location.href = `mailto:foodloop@gmail.com?subject=${encodeURIComponent('[FoodLoop] Donor feedback')}&body=${encodeURIComponent(feedback)}`
    setFeedback('')
    setSent(true)
    window.setTimeout(() => setSent(false), 2500)
  }

  return (
    <div className="role-home">
      <section className="page role-home__hero">
        <div className="role-home__copy fl-hero-on-dark">
          <p className="role-home__kicker">Donor Hub</p>
          <h1>Turn Your Surplus into Social Impact.</h1>
          <p>
            Post leftover meals in minutes. Reduce waste, feed communities, and follow
            each donation from listing to delivery.
          </p>
          <div className="role-home__actions">
            <Link to="/donor/new" className="role-home__cta">
              Post a Donation
            </Link>
            <Link to="/donor/donations" className="role-home__cta-ghost">
              My Donations
            </Link>
          </div>
        </div>

        <div className="role-home__visual-card">
          <img
            src={donorHeroImg}
            alt="Smartphone scanning surplus bakery food for donation"
          />
          <div className="role-home__badge">FoodLoop</div>
        </div>
      </section>

      <section className="page">
        <div className="fl-section-head">
          <p className="role-home__eyebrow">How It Works</p>
          <h2>Post in Minutes</h2>
          <p>Simple listing so surplus reaches people faster</p>
        </div>
        <div className="role-home__feature-grid">
          {features.map((feature) => (
            <article key={feature.id} className="role-feature-card">
              <span className="role-feature-card__icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22">
                  <path
                    fill="currentColor"
                    d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5Zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10Z"
                  />
                </svg>
              </span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="page role-home__feedback">
        <h2>Tell us what you think about FoodLoop</h2>
        <form className="role-home__feedback-form" onSubmit={handleFeedbackSubmit}>
          <textarea
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            placeholder="Share your experience as a donor..."
            rows={5}
            required
          />
          <div className="role-home__feedback-actions">
            {sent && <span className="role-home__toast">Your email app should open with your feedback ready to send.</span>}
            <button type="submit">Send</button>
          </div>
        </form>
      </section>

      <RoleContact
        blurb="Questions about donations, partnerships, or volunteering? Reach out and we'll get back to you."
        subjects={['General Inquiry', 'Donation Support', 'Partnership']}
      />
    </div>
  )
}
