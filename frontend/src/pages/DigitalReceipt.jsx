import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Check, Printer, Share2 } from 'lucide-react'
import EmptyState from '../components/ui/EmptyState'
import { getTracking } from '../api/pickups'
import authService from '../services/auth.service'
import { formatKm, loadLabel } from '../utils/pickups'
import './DigitalReceipt.css'
import ReportProblem from '../components/delivery/ReportProblem'

const VEHICLES = { scooter: 'Scooter', motorcycle: 'Motorcycle', car: 'Car', truck: 'Truck' }

function toReceipt(pickup) {
  const vehicle = [VEHICLES[pickup.driver?.vehicleType] || pickup.driver?.vehicleType, pickup.driver?.vehicleNumber]
    .filter(Boolean)
    .join(' · ')
  return {
    id: pickup.trackingId,
    delivered: pickup.status === 'completed',
    issuedAt: pickup.updatedAt,
    donor: pickup.donorName,
    receiver: pickup.recipientLabel || 'Community receiver',
    // Collected in person by the receiver: no driver and no trip to show
    selfCollected: pickup.mode === 'self',
    driver: pickup.driver?.name || 'Volunteer driver',
    item: [pickup.itemLabel, loadLabel(pickup)].filter(Boolean).join(' · '),
    pickupAddress: pickup.locationLabel,
    vehicle,
    distanceKm: pickup.mode === 'self' ? null : pickup.distanceKm,
    // The donor's own figure; older deliveries and raw food don't have one
    meals: pickup.servings || null,
  }
}

export default function DigitalReceipt() {
  const { id } = useParams()
  const [state, setState] = useState({ receipt: null, pickup: null, loading: Boolean(id), error: '' })
  const [copied, setCopied] = useState(false)
  const isDriver = authService.getUser()?.role === 'DRIVER'

  useEffect(() => {
    if (!id) return undefined
    let active = true
    getTracking(id)
      .then((pickup) => {
        if (active) setState({ receipt: toReceipt(pickup), pickup, loading: false, error: '' })
      })
      .catch((err) => {
        if (active) {
          setState({ receipt: null, pickup: null, loading: false, error: err.message || 'We couldn’t find this receipt.' })
        }
      })
    return () => {
      active = false
    }
  }, [id])

  const { receipt, pickup, loading, error } = state

  function handleShare() {
    if (!receipt) return
    const text = `FoodLoop delivery ${receipt.id}: ${receipt.item} from ${receipt.donor} to ${receipt.receiver}.`
    const url = window.location.href
    if (navigator.share) {
      navigator.share({ title: 'FoodLoop delivery receipt', text, url }).catch(() => {})
    } else if (navigator.clipboard) {
      navigator.clipboard
        .writeText(`${text} ${url}`)
        .then(() => {
          setCopied(true)
          window.setTimeout(() => setCopied(false), 2000)
        })
        .catch(() => {})
    }
  }

  return (
    <div className="app-page receipt-page">
      <div className="ui-container">
        <div className="receipt-page__bar no-print">
          {isDriver ? (
            <Link to="/my-pickups" className="app-head__back">
              <ArrowLeft size={15} strokeWidth={1.8} />
              My pickups
            </Link>
          ) : (
            <span />
          )}
          {receipt && (
            <div className="receipt-page__actions">
              <ReportProblem pickup={pickup} />
              <button type="button" className="ui-btn ui-btn--outline ui-btn--sm" onClick={() => window.print()}>
                <Printer size={15} strokeWidth={1.8} />
                Print or save as PDF
              </button>
              <button type="button" className="ui-btn ui-btn--primary ui-btn--sm" onClick={handleShare}>
                <Share2 size={15} strokeWidth={1.8} />
                {copied ? 'Link copied' : 'Share'}
              </button>
            </div>
          )}
        </div>

        {loading && <div className="ui-skeleton receipt-page__skeleton" />}

        {!loading && error && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        {!loading && !id && (
          <EmptyState
            title="No receipt selected"
            text="Open a receipt from a finished delivery in My pickups."
          />
        )}

        {!loading && receipt && (
          <article className="receipt">
            <header className="receipt__head">
              <span className={`receipt__mark${receipt.delivered ? '' : ' is-pending'}`} aria-hidden="true">
                <Check size={22} strokeWidth={2.2} />
              </span>
              <p className="receipt__brand">FoodLoop delivery receipt</p>
              <h1 className="receipt__title">
                {receipt.delivered ? (receipt.selfCollected ? 'Collected' : 'Delivered') : 'Not delivered yet'}
              </h1>
              <p className="ui-small">
                {receipt.id}
                {receipt.delivered && receipt.issuedAt && (
                  <>
                    {' · '}
                    {new Date(receipt.issuedAt).toLocaleString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </>
                )}
              </p>
            </header>

            <dl className="receipt__grid">
              <div>
                <dt>Food</dt>
                <dd>{receipt.item}</dd>
              </div>
              <div>
                <dt>Donor</dt>
                <dd>{receipt.donor}</dd>
              </div>
              <div>
                <dt>{receipt.selfCollected ? 'Collected for' : 'Delivered to'}</dt>
                <dd>{receipt.receiver}</dd>
              </div>
              <div>
                <dt>{receipt.selfCollected ? 'Collected by' : 'Driver'}</dt>
                <dd>{receipt.selfCollected ? `${receipt.receiver}, in person` : receipt.driver}</dd>
              </div>
              {receipt.pickupAddress && (
                <div>
                  <dt>Picked up from</dt>
                  <dd>{receipt.pickupAddress}</dd>
                </div>
              )}
              {receipt.vehicle && (
                <div>
                  <dt>Vehicle</dt>
                  <dd>{receipt.vehicle}</dd>
                </div>
              )}
            </dl>

            <div className="receipt__numbers">
              <div>
                <span>Distance</span>
                <strong>{receipt.distanceKm ? formatKm(receipt.distanceKm) : '—'}</strong>
              </div>
              <div>
                <span>Feeds about</span>
                <strong>{receipt.meals ? `${receipt.meals} people` : '—'}</strong>
              </div>
            </div>

            <p className="receipt__note">
              Amounts and servings are the donor’s own estimates. Thank you for keeping good food
              out of landfill.
            </p>
          </article>
        )}
      </div>
    </div>
  )
}
