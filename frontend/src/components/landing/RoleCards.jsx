import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import donorImg from '../../assets/images/donor.webp'
import receiverImg from '../../assets/images/receiver.webp'
import driverImg from '../../assets/images/driver-hero.webp'
import './RoleCards.css'

const ROLES = [
  {
    to: '/signup/donor',
    title: 'Food Donors',
    text: 'Restaurants, bakeries and hotels listing food they can’t sell.',
    image: donorImg,
    alt: 'Volunteers serving cooked food from trays at a street table',
  },
  {
    to: '/signup/receiver',
    title: 'Community Receivers',
    text: 'NGOs and kitchens claiming food for the people they serve.',
    image: receiverImg,
    alt: 'Children and a volunteer at a community centre',
    position: 'center 80%',
  },
  {
    to: '/signup/driver',
    title: 'Volunteer Drivers',
    text: 'Collecting claimed food and delivering it by route map.',
    image: driverImg,
    alt: 'A volunteer handing a food box to a woman at her door',
  },
]

export default function RoleCards() {
  return (
    <section id="roles" className="ui-section roles">
      <div className="ui-container">
        <header className="ui-section-head">
          <h2 className="ui-h2">
            One Platform for
            <br />
            <span className="ui-accent">Every Part of the Loop.</span>
          </h2>
          <p className="ui-body">
            Sign up as the role you play. Each one gets its own home, tools and history.
          </p>
        </header>

        <ul className="roles__grid">
          {ROLES.map((role) => (
            <li key={role.to}>
              <Link to={role.to} className="role-card">
                <img
                  src={role.image}
                  alt={role.alt}
                  loading="lazy"
                  style={role.position ? { objectPosition: role.position } : undefined}
                />
                <span className="role-card__arrow" aria-hidden="true">
                  <ArrowUpRight size={16} strokeWidth={1.8} />
                </span>
                <div className="role-card__caption">
                  <h3 className="role-card__title">{role.title}</h3>
                  <p className="role-card__text">{role.text}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
