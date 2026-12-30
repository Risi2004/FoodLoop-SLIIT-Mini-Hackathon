import { KeyRound } from 'lucide-react'
import './HandoverCode.css'

/** A 4-digit handover code, big enough to read out to the driver. */
export default function HandoverCode({ code, children }) {
  if (!code) return null
  return (
    <div className="handover-code">
      <KeyRound size={16} strokeWidth={1.8} aria-hidden="true" />
      <div>
        <span className="handover-code__label">Handover code</span>
        <strong className="handover-code__digits" aria-label={`Handover code ${code.split('').join(' ')}`}>
          {code}
        </strong>
      </div>
      <p className="handover-code__text">{children}</p>
    </div>
  )
}
