import { useState } from 'react'
import { Link } from 'react-router-dom'
import receiverHeroImg from '../../assets/images/receiver.webp'
import RoleContact from '../../components/home/RoleContact'
import '../../styles/roleHome.css'

const features = [
  {
    id: 'find',
    title: 'Nearby Surplus Discovery',
    description:
      'Browse active, unexpired listings and see how much of each is still available.',
  },
  {
    id: 'claim',
    title: 'One-Tap Claims',
    description:
      'Claim just the quantity your community needs, and a volunteer driver delivers it to you.',
  },
  {
    id: 'impact',
        title: 'Your Claims',
    description:
      'Keep a list on this device of what you have claimed and how much.',
  },
]

export default function ReceiverHome() {
  const [feedback, setFeedback] = useState('')
  const [sent, setSent] = useState(false)

  function handleFeedbackSubmit(event) {
    event.preventDefault()
    // No backend inbox yet: hand the feedback to the user's email app.
    window.location.href = `mailto:foodloop@gmail.com?subject=${encodeURIComponent('[FoodLoop] Receiver feedback')}&body=${encodeURIComponent(feedback)}`
    setFeedback('')
    setSent(true)
    window.setTimeout(() => setSent(false), 2500)
  }

  return (
    <div className="role-home">
      <section className="page role-home__hero">
        <div className="role-home__copy fl-hero-on-dark">
          <p className="role-home__kicker">Receiver Hub</p>
          <h1>Empowering Communities through Nutritious Surplus</h1>
          <p>
            Find active surplus listings nearby and claim what your community needs.
            Volunteer drivers bring it to you.
          </p>
          <div className="role-home__actions">
            <Link to="/receiver/find" className="role-home__cta">
              Claim Food
            </Link>
            <Link to="/receiver/claims" className="role-home__cta-ghost">
              My Claims
            </Link>
          </div>
        </div>

        <div className="role-home__visual-card">
          <img
            src={receiverHeroImg}
            alt="Community receiver reviewing available surplus listings"
          />
          <div className="role-home__badge">Ready to claim</div>
        </div>
      </section>

      <section className="page">
        <div className="fl-section-head">
          <p className="role-home__eyebrow">Receiver Tools</p>
          <h2>Find, Claim &amp; Measure</h2>
          <p>Everything your kitchen needs to turn surplus into meals</p>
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
            placeholder="What worked well on your last claim?"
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
        blurb="Questions about claims, partnerships, or volunteering? Reach out and we'll get back to you."
        subjects={['General Inquiry', 'Claim Support', 'Partnership']}
      />
    </div>
  )
}
