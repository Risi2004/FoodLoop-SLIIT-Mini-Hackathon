import './LiveJourney.css'

/** The pickup's journey as a vertical timeline. Each step is done, active or pending. */
export default function LiveJourney({ steps }) {
  return (
    <section className="app-panel live-journey">
      <h2 className="app-panel__title">Journey</h2>
      <ol className="live-journey__list">
        {steps.map((step) => (
          <li key={step.id} className={`live-journey__step is-${step.status}`}>
            <span className="live-journey__dot" aria-hidden="true" />
            <div className="live-journey__content">
              <div className="live-journey__title-row">
                <strong>{step.title}</strong>
                {step.badge && <span className="ui-badge ui-badge--green">{step.badge}</span>}
              </div>
              {step.detail && <p>{step.detail}</p>}
              {step.time && <time>{step.time}</time>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
