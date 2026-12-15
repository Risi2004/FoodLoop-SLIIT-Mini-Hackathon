import { Leaf, Route, Users, ReceiptText } from 'lucide-react'
import './Values.css'

const VALUES = [
  {
    icon: Leaf,
    title: 'Less waste',
    text: 'Listing food takes a few minutes, so less of it is thrown away.',
  },
  {
    icon: Route,
    title: 'Clear routes',
    text: 'Drivers get a mapped route for every pickup.',
  },
  {
    icon: Users,
    title: 'Community first',
    text: 'Food goes to kitchens and NGOs that feed people every day.',
  },
  {
    icon: ReceiptText,
    title: 'A record of each delivery',
    text: 'Every completed delivery has a digital receipt.',
  },
]

export default function Values() {
  return (
    <section className="ui-section values">
      <div className="ui-container">
        <header className="ui-section-head">
          <h2 className="ui-h2">
            What we
            <br />
            <span className="ui-accent">care about.</span>
          </h2>
          <p className="ui-body">
            FoodLoop is deliberately simple. These are the things we try to get right.
          </p>
        </header>

        <ul className="values__grid">
          {VALUES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="value-card">
              <Icon size={22} strokeWidth={1.5} className="value-card__icon" aria-hidden="true" />
              <div>
                <h3 className="value-card__title">{title}</h3>
                <p className="ui-small">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
