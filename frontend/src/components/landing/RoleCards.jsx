import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import donorImg from '../../assets/images/donor-packing-salads.webp'
import receiverImg from '../../assets/images/volunteer-produce-box.webp'
import driverImg from '../../assets/images/role-driver.webp'
import './RoleCards.css'

const ROLES = [
  {
    to: '/signup/donor',
    title: 'Food donors',
    text: 'Restaurants, bakeries and hotels listing food they can’t sell.',
    image: donorImg,
    alt: 'A food worker in gloves packing fresh salads into takeaway containers',
    position: '27% center',
  },
  {
    to: '/signup/receiver',
    title: 'Community receivers',
    text: 'NGOs and kitchens claiming food for the people they serve.',
    image: receiverImg,
    alt: 'A smiling volunteer carrying a box of fresh vegetables, fruit and eggs at a food drive',
    position: '38% center',
  },
  {
    to: '/signup/driver',
    title: 'Volunteer drivers',
    text: 'Collecting claimed food and delivering it with a route map.',
    image: driverImg,
    alt: 'A smiling driver in his van checking a parcel before a delivery',
    position: '30% center',
  },
]

export default function RoleCards() {
  return (
    <section id="roles" className="ui-section roles">
      <div className="ui-container">
        <header className="ui-section-head">
          <h2 className="ui-h2">
            Three ways
            <br />
            <span className="ui-accent">to take part.</span>
          </h2>
          <p className="ui-body">
            Choose the role that fits you when you sign up. Each has its own pages and history.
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
