import { Leaf, Route, Users, ReceiptText } from 'lucide-react'
import './Values.css'

const VALUES = [
  {
    icon: Leaf,
    title: 'Less Waste',
    text: 'Make surplus easy to list before it’s thrown away.',
  },
  {
    icon: Route,
    title: 'Smarter Routes',
    text: 'Every claim becomes a pickup with a mapped route.',
  },
  {
    icon: Users,
    title: 'Stronger Communities',
    text: 'Food stays local and reaches the people who need it.',
  },
  {
    icon: ReceiptText,
    title: 'Clear Records',
    text: 'Each delivery ends with a digital receipt.',
  },
]

export default function Values() {
  return (
    <section className="ui-section values">
      <div className="ui-container">
        <header className="ui-section-head">
          <h2 className="ui-h2">
            A Simple Loop,
            <br />
            <span className="ui-accent">Built on Trust.</span>
          </h2>
          <p className="ui-body">
            We keep it practical: list, claim, deliver and record, with nothing in between that
            slows good food down.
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
