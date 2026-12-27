import { Link } from 'react-router-dom'
import { AlertCircle, ArrowRight, CheckCircle2, PackageOpen, Plus } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import DonationRow from '../../components/donor/DonationRow'
import useMyDonations from '../../hooks/useMyDonations'
import { useAuth } from '../../context/AuthContext'
import { donationStatus } from '../../utils/donations'
import tipsImg from '../../assets/images/food-box-packing.webp'
import './DonorHome.css'

const TIPS = [
  'Only list food that is still safe to eat.',
  'Set the expiry to the last day it can be eaten, not the day you post it.',
  'Give a full pickup address so drivers can find you.',
]

export default function DonorHome() {
  const { user } = useAuth()
  const { donations, loading, error, loadedAt } = useMyDonations()
  const name = user?.businessName || user?.name || 'there'

  const counts = { active: 0, fulfilled: 0, expired: 0 }
  donations.forEach((donation) => {
    counts[donationStatus(donation, loadedAt).key] += 1
  })
  const recent = donations.slice(0, 5)

  return (
    <div className="app-page donor-home">
      <div className="ui-container">
        <AppHead
          title={`Hello, ${name}`}
          subtitle="Here’s how your donations are doing."
          actions={
            <Link to="/donor/new" className="ui-btn ui-btn--primary">
              <Plus size={16} strokeWidth={1.8} />
              Donate food
            </Link>
          }
        />

        <div className="app-stats donor-home__stats">
          <div className="app-stat">
            <span className="app-stat__label">Open listings</span>
            <strong className="app-stat__value">{loading || error ? '–' : counts.active}</strong>
            <span className="app-stat__note">Available to claim</span>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Fully claimed</span>
            <strong className="app-stat__value">{loading || error ? '–' : counts.fulfilled}</strong>
            <span className="app-stat__note">Every portion taken</span>
          </div>
          <div className="app-stat">
            <span className="app-stat__label">Posted</span>
            <strong className="app-stat__value">{loading || error ? '–' : donations.length}</strong>
            <span className="app-stat__note">Since you joined</span>
          </div>
        </div>

        <div className="donor-home__grid">
          <section className="app-panel">
            <div className="app-panel__head">
              <h2 className="app-panel__title">Recent donations</h2>
              {donations.length > 0 && (
                <Link to="/donor/donations" className="app-panel__link">
                  View all
                </Link>
              )}
            </div>

            {loading && (
              <div className="donor-home__loading" aria-label="Loading donations">
                <div className="ui-skeleton" />
                <div className="ui-skeleton" />
                <div className="ui-skeleton" />
              </div>
            )}

            {!loading && error && (
              <div className="ui-alert ui-alert--danger" role="alert">
                <AlertCircle size={16} strokeWidth={1.8} />
                <span>{error}</span>
              </div>
            )}

            {!loading && !error && recent.length === 0 && (
              <EmptyState
                icon={PackageOpen}
                title="Nothing posted yet"
                text="When you have food you can’t sell, list it here and community receivers can claim it."
              >
                <Link to="/donor/new" className="ui-btn ui-btn--primary ui-btn--sm">
                  Donate food
                  <ArrowRight size={15} strokeWidth={1.8} />
                </Link>
              </EmptyState>
            )}

            {!loading && recent.length > 0 && (
              <ul className="donation-list">
                {recent.map((donation) => (
                  <DonationRow key={donation._id} donation={donation} now={loadedAt} compact />
                ))}
              </ul>
            )}
          </section>

          <aside className="app-panel donor-home__tips">
            <img
              src={tipsImg}
              alt="Hands packing broccoli, peppers, bread and tins into a food donation box"
              className="donor-home__tips-image"
            />
            <h2 className="app-panel__title">Before you post</h2>
            <ul>
              {TIPS.map((tip) => (
                <li key={tip}>
                  <CheckCircle2 size={16} strokeWidth={1.7} aria-hidden="true" />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
      </div>
    </div>
  )
}
