import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import './SplitFeature.css'

/** Text beside a photo. `imageFirst` puts the photo on the left. */
export default function SplitFeature({
  id,
  title,
  accent,
  text,
  cta,
  image,
  imageAlt,
  imagePosition,
  imageFirst = false,
  band = false,
}) {
  return (
    <section
      id={id}
      className={`ui-section split${band ? ' ui-section--band' : ''}${imageFirst ? ' split--image-first' : ''}`}
    >
      <div className="ui-container split__grid">
        <div className="split__copy">
          <h2 className="ui-h2">
            {title}
            <br />
            <span className="ui-accent">{accent}</span>
          </h2>
          <p className="ui-body split__text">{text}</p>
          {cta && (
            <Link to={cta.to} className="ui-btn ui-btn--outline ui-btn--sm split__cta">
              {cta.label}
              <ArrowRight size={15} strokeWidth={1.8} />
            </Link>
          )}
        </div>
        <figure className="split__media">
          <img
            src={image}
            alt={imageAlt}
            loading="lazy"
            style={imagePosition ? { objectPosition: imagePosition } : undefined}
          />
        </figure>
      </div>
    </section>
  )
}
