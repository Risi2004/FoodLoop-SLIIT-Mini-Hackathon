import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CheckCircle2, PackageOpen, Plus } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import DonationRow from '../../components/donor/DonationRow'
import HandoverList from '../../components/donor/HandoverList'
import useMyDonations from '../../hooks/useMyDonations'
import { withdrawDonation } from '../../api/donationApi'
import { donationStatus } from '../../utils/donations'
import './MyDonations.css'

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Open' },
  { key: 'fulfilled', label: 'Fully claimed' },
  { key: 'expired', label: 'Expired' },
]

export default function MyDonations() {
  const { donations, loading, error, loadedAt, replace } = useMyDonations()
  const [filter, setFilter] = useState('all')
  const [withdrawing, setWithdrawing] = useState(null)
  const [result, setResult] = useState(null)
  const [handoverKey, setHandoverKey] = useState(0)

  async function handleWithdraw(donation) {
    const ok = window.confirm(
      `Withdraw ${donation.foodName}? Receivers won’t see it any more, and drivers who haven’t collected it yet are told not to come.`
    )
    if (!ok) return
    setWithdrawing(donation._id)
    setResult(null)
    try {
      const res = await withdrawDonation(donation._id)
      replace(res.data.donation)
      setHandoverKey((k) => k + 1)
      const { cancelledDeliveries: off = 0, stillOnTheWay: moving = 0 } = res.data
      setResult({
        tone: 'success',
        text: [
          `${donation.foodName} is withdrawn.`,
          off ? `${off} ${off === 1 ? 'delivery was' : 'deliveries were'} called off.` : '',
          moving ? `${moving} already collected will still reach ${moving === 1 ? 'its receiver' : 'their receivers'}.` : '',
        ]
          .filter(Boolean)
          .join(' '),
      })
    } catch (err) {
      setResult({ tone: 'danger', text: err.response?.data?.error || 'We couldn’t withdraw it. Try again.' })
    } finally {
      setWithdrawing(null)
    }
  }

  const withStatus = donations.map((donation) => ({
    donation,
    key: donationStatus(donation, loadedAt).key,
  }))
  const countOf = (key) =>
    key === 'all' ? withStatus.length : withStatus.filter((d) => d.key === key).length
  const shown = withStatus.filter((d) => filter === 'all' || d.key === filter)

  return (
    <div className="app-page my-donations">
      <div className="ui-container">
        <AppHead
          title="My donations"
          subtitle="Everything you’ve posted, and how much of each is still left to claim."
          actions={
            <Link to="/donor/new" className="ui-btn ui-btn--primary">
              <Plus size={16} strokeWidth={1.8} />
              Donate food
            </Link>
          }
        />

        <HandoverList refreshKey={handoverKey} />

        {result && (
          <div className={`ui-alert ui-alert--${result.tone} my-donations__result`} role="status">
            {result.tone === 'success' ? (
              <CheckCircle2 size={16} strokeWidth={1.8} />
            ) : (
              <AlertCircle size={16} strokeWidth={1.8} />
            )}
            <span>{result.text}</span>
          </div>
        )}

        {loading && (
          <div className="app-panel my-donations__loading" aria-label="Loading donations">
            <div className="ui-skeleton" />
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

        {!loading && !error && donations.length === 0 && (
          <EmptyState
            icon={PackageOpen}
            title="You haven’t posted anything yet"
            text="List surplus food and it will show up here, with how much has been claimed."
          >
            <Link to="/donor/new" className="ui-btn ui-btn--primary ui-btn--sm">
              Donate food
            </Link>
          </EmptyState>
        )}

        {!loading && donations.length > 0 && (
          <>
            <div className="ui-tabs my-donations__filters" role="group" aria-label="Filter by status">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={filter === f.key ? 'is-active' : ''}
                  aria-pressed={filter === f.key}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                  <span className="ui-tabs__count">{countOf(f.key)}</span>
                </button>
              ))}
            </div>

            <section className="app-panel">
              {shown.length === 0 ? (
                <p className="ui-body my-donations__none">No donations with this status.</p>
              ) : (
                <ul className="donation-list">
                  {shown.map(({ donation }) => (
                    <DonationRow
                      key={donation._id}
                      donation={donation}
                      now={loadedAt}
                      onWithdraw={handleWithdraw}
                      busy={withdrawing === donation._id}
                    />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
