import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getClaimsOnMyDonations } from '../../api/donationApi'
import HandoverCode from '../ui/HandoverCode'
import './HandoverList.css'

/**
 * Claims a driver still has to collect from this donor, each with the code the
 * donor reads out at collection. Shows nothing when there are none.
 */
export default function HandoverList({ refreshKey = 0 }) {
  const [claims, setClaims] = useState([])

  useEffect(() => {
    let active = true
    getClaimsOnMyDonations()
      .then((res) => {
        if (active) setClaims((Array.isArray(res.data) ? res.data : []).filter((c) => c.handoverCode))
      })
      .catch(() => {
        /* the donation list still shows; this panel just stays hidden */
      })
    return () => {
      active = false
    }
  }, [refreshKey])

  if (!claims.length) return null

  return (
    <section className="app-panel handover-list" aria-labelledby="handover-title">
      <h2 id="handover-title" className="app-panel__title">
        Waiting to be collected
      </h2>
      <ul>
        {claims.map((claim) => (
          <li key={claim._id} className="handover-list__row">
            <div className="handover-list__head">
              <strong>
                {claim.quantity} {claim.unit} of {claim.foodName}
              </strong>
              <span className={`ui-badge ui-badge--${claim.deliveryStatus === 'assigned' ? 'amber' : 'blue'}`}>
                {claim.deliveryStatus === 'assigned' ? 'Driver on the way' : 'Waiting for a driver'}
              </span>
            </div>
            <p className="ui-small">
              For {claim.receiverName}
              {claim.deliveryStatus === 'assigned' && claim.trackingId && (
                <>
                  {' · '}
                  <Link to={`/follow/${claim.trackingId}`}>Follow the driver</Link>
                </>
              )}
            </p>
            <HandoverCode code={claim.handoverCode}>
              Give the food only to a driver who tells you this code.
            </HandoverCode>
          </li>
        ))}
      </ul>
    </section>
  )
}
