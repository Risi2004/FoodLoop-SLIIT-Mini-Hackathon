import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import SplitFeature from '../components/ui/SplitFeature'
import HowItWorks from '../components/landing/HowItWorks'
import envImg from '../assets/images/about-env.webp'
import econImg from '../assets/images/about-econ.webp'
import socialImg from '../assets/images/about-social.webp'
import './About.css'

export default function About() {
  return (
    <div className="about">
      <PageHeader
        eyebrow="About FoodLoop"
        title="A simple way"
        accent="to pass good food on."
        lead="FoodLoop connects three groups: businesses with food left over, organisations that feed people, and volunteers who can drive. It keeps every donation, claim and delivery in one place."
      />

      <HowItWorks />

      <SplitFeature
        band
        title="Less food"
        accent="in landfill."
        text="Food that’s thrown away rots and gives off methane. Every donation that gets eaten is food that never reaches the bin."
        image={envImg}
        imageAlt="A woman emptying food scraps into a compost bin in a garden"
      />

      <SplitFeature
        imageFirst
        title="Less for donors"
        accent="to throw away."
        text="Restaurants, bakeries and shops already deal with food they can’t sell. Listing it takes a few minutes, and a volunteer driver collects it."
        image={econImg}
        imageAlt="Staff sorting packed food in a storage warehouse"
      />

      <SplitFeature
        band
        title="More for people"
        accent="who need it."
        text="Community kitchens, shelters and NGOs claim what they can use, so the food reaches the people they already serve."
        image={socialImg}
        imageAlt="Volunteers handing boxes of vegetables to neighbours"
      />

      <section className="ui-section about-cta">
        <div className="ui-container about-cta__inner">
          <h2 className="ui-h2">
            Ready to
            <span className="ui-accent"> take part?</span>
          </h2>
          <div className="about-cta__actions">
            <Link to="/signup/donor" className="ui-btn ui-btn--primary">
              Donate food
              <ArrowRight size={16} strokeWidth={1.8} />
            </Link>
            <Link to="/signup/receiver" className="ui-btn ui-btn--outline">
              Receive food
            </Link>
            <Link to="/signup/driver" className="ui-btn ui-btn--outline">
              Volunteer to drive
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
