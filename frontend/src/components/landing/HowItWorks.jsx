import './HowItWorks.css'

const STEPS = [
  {
    title: 'List',
    text: 'A donor posts surplus with its quantity, expiry and pickup address.',
  },
  {
    title: 'Claim',
    text: 'A community receiver claims the amount it can use.',
  },
  {
    title: 'Deliver',
    text: 'A volunteer driver follows the route map to the drop-off.',
  },
  {
    title: 'Receipt',
    text: 'Each delivery ends with a digital receipt for everyone involved.',
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="how" aria-labelledby="how-title">
      <div className="ui-container">
        <h2 id="how-title" className="how__label">
          How it works
        </h2>
        <ol className="how__steps">
          {STEPS.map((step, index) => (
            <li key={step.title} className="how__step">
              <span className="how__num">{String(index + 1).padStart(2, '0')}</span>
              <h3 className="how__title">{step.title}</h3>
              <p className="ui-small">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
