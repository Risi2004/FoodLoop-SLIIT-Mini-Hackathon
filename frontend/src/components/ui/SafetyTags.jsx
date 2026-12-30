import { allergenText, hasAllergens } from '../../utils/foodSafety'
import './SafetyTags.css'

/**
 * "Keep cold" and the allergen line for a donation or delivery, so receivers
 * and drivers see them before they claim or accept.
 */
export default function SafetyTags({ item, className = '' }) {
  if (!item) return null
  const allergenTone = hasAllergens(item) ? 'amber' : 'muted'
  return (
    <ul className={`safety-tags ${className}`.trim()} aria-label="Food safety">
      {item.keepCold && <li className="ui-badge ui-badge--blue">Keep cold</li>}
      <li className={`ui-badge ui-badge--${allergenTone}`}>{allergenText(item)}</li>
    </ul>
  )
}
