import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import heroImg from '../../assets/images/hero-kitchen-packing.webp'
import './HeroSection.css'

export default function HeroSection() {
  return (
    <section id="home" className="hero">
      <div className="ui-container hero__intro">
        <h1 className="ui-display hero__title">
          Surplus food, delivered
          <br />
          <span className="ui-accent">to people who need it.</span>
        </h1>
        <p className="ui-lead hero__lead">
          Restaurants, bakeries and hotels list food they can’t sell. Community kitchens claim
          it, and volunteer drivers deliver it.
        </p>
        <div className="hero__actions">
          <Link to="/signup/donor" className="ui-btn ui-btn--primary">
            Donate food
            <ArrowRight size={16} strokeWidth={1.8} />
          </Link>
          <Link to="/signup/receiver" className="ui-btn ui-btn--ghost">
            Find food for your organisation
          </Link>
        </div>
      </div>

      <div className="ui-container">
        <figure className="hero__media">
          <img
            src={heroImg}
            alt="Kitchen staff packing soup, noodles, salads and fried chicken into takeaway boxes and delivery bags"
            fetchPriority="high"
          />
        </figure>
      </div>
    </section>
  )
}
