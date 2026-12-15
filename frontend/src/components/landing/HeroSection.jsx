import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import heroImg from '../../assets/hero-kitchen.webp'
import './HeroSection.css'

export default function HeroSection() {
  return (
    <section id="home" className="hero">
      <div className="ui-container hero__intro">
        <h1 className="ui-display hero__title">
          Turning Surplus Into
          <br />
          <span className="ui-accent">Shared</span> Meals.
        </h1>
        <p className="ui-lead hero__lead">
          FoodLoop connects food donors, community receivers and volunteer drivers, so
          good food reaches a table instead of a bin.
        </p>
        <div className="hero__actions">
          <Link to="/signup/donor" className="ui-btn ui-btn--primary">
            Donate surplus food
            <ArrowRight size={16} strokeWidth={1.8} />
          </Link>
          <Link to="/signup/receiver" className="ui-btn ui-btn--ghost">
            I need food for my community
          </Link>
        </div>
      </div>

      <div className="ui-container">
        <figure className="hero__media">
          <img
            src={heroImg}
            alt="Kitchen staff packing fresh produce into crates for donation"
            fetchPriority="high"
          />
        </figure>
      </div>
    </section>
  )
}
