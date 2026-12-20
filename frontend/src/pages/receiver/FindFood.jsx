import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, CalendarDays, CheckCircle2, MapPin, Search, Store, UtensilsCrossed } from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import ClaimModal from '../../components/receiver/ClaimModal'
import DonationsMap from '../../components/receiver/DonationsMap'
import { getActiveDonations, claimDonation } from '../../api/donationApi'
import { appendClaim } from '../../utils/claims'
import { expiryLabel } from '../../utils/donations'
import './FindFood.css'

const DAY = 24 * 60 * 60 * 1000

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'soon', label: 'Expiring soon' },
]

function donorName(donation) {
  return donation.donorId?.businessName || 'Community donor'
}

export default function FindFood() {
  const [state, setState] = useState({ donations: [], loading: true, error: '', loadedAt: 0 })
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [activeId, setActiveId] = useState(null)
  const [claiming, setClaiming] = useState(null)
  const [claimed, setClaimed] = useState(null)

  useEffect(() => {
    let active = true
    getActiveDonations()
      .then((res) => {
        if (!active) return
        setState({
          donations: Array.isArray(res.data) ? res.data : [],
          loading: false,
          error: '',
          loadedAt: Date.now(),
        })
      })
      .catch((err) => {
        if (!active) return
        setState({
          donations: [],
          loading: false,
          error: err.response?.data?.error || 'We couldn’t load available food. Try again in a moment.',
          loadedAt: Date.now(),
        })
      })
    return () => {
      active = false
    }
  }, [])

  const { donations, loading, error, loadedAt } = state

  const isSoon = useCallback(
    (donation) => {
      if (!donation.expiryDate) return false
      return new Date(donation.expiryDate).getTime() - loadedAt <= 2 * DAY
    },
    [loadedAt]
  )

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return donations.filter((donation) => {
      if (filter === 'soon' && !isSoon(donation)) return false
      if (!q) return true
      return [donation.foodName, donorName(donation), donation.pickupAddress, donation.description]
        .filter(Boolean)
        .some((text) => text.toLowerCase().includes(q))
    })
  }, [donations, query, filter, isSoon])

  function selectFromMap(id) {
    setActiveId(id)
    document.getElementById(`listing-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const closeClaim = useCallback(() => setClaiming(null), [])

  async function handleClaim(donationId, quantity) {
    let res
    try {
      res = await claimDonation(donationId, quantity)
    } catch (err) {
      throw new Error(err.response?.data?.error || 'We couldn’t claim this. Try again.', { cause: err })
    }
    const source = donations.find((d) => d._id === donationId)
    const remaining = res.data?.donation?.remainingQuantity

    setState((prev) => ({
      ...prev,
      donations: prev.donations
        .map((d) =>
          d._id === donationId
            ? { ...d, remainingQuantity: remaining ?? d.remainingQuantity - quantity }
            : d
        )
        .filter((d) => d.remainingQuantity > 0),
    }))
    appendClaim({
      id: donationId,
      foodName: source?.foodName || 'Donation',
      quantity,
      unit: source?.unit,
      donorName: source ? donorName(source) : undefined,
      pickupAddress: source?.pickupAddress,
      at: new Date().toISOString(),
    })
    setClaiming(null)
    setClaimed({ name: source?.foodName || 'the donation', quantity, unit: source?.unit || '' })
  }

  const soonCount = donations.filter(isSoon).length

  return (
    <div className="app-page find-food">
      <div className="ui-container">
        <AppHead
          title="Find food"
          subtitle="Food that donors have listed and is still available. Claim what your organisation can use."
        />

        {claimed && (
          <div className="ui-alert ui-alert--success find-food__claimed" role="status">
            <CheckCircle2 size={16} strokeWidth={1.8} />
            <span>
              You claimed {claimed.quantity} {claimed.unit} of {claimed.name}. A volunteer driver
              will be asked to deliver it. <Link to="/receiver/claims">See my claims</Link>
            </span>
          </div>
        )}

        <div className="find-food__toolbar">
          <label className="find-food__search">
            <Search size={16} strokeWidth={1.8} aria-hidden="true" />
            <input
              className="ui-input"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by food, donor or area"
              aria-label="Search available food"
            />
          </label>
          <div className="ui-tabs" role="group" aria-label="Filter listings">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={filter === f.key ? 'is-active' : ''}
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
                {!loading && (
                  <span className="ui-tabs__count">
                    {f.key === 'all' ? donations.length : soonCount}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="find-food__layout">
          <section className="find-food__list" aria-label="Available food">
            {loading &&
              [0, 1, 2].map((n) => <div key={n} className="ui-skeleton find-food__skeleton" />)}

            {!loading && error && (
              <div className="ui-alert ui-alert--danger" role="alert">
                <AlertCircle size={16} strokeWidth={1.8} />
                <span>{error}</span>
              </div>
            )}

            {!loading && !error && shown.length === 0 && (
              <EmptyState
                icon={UtensilsCrossed}
                title={donations.length ? 'Nothing matches' : 'No food available right now'}
                text={
                  donations.length
                    ? 'Try a different search or filter.'
                    : 'Donors post surplus through the day. Check back a little later.'
                }
              />
            )}

            {shown.map((donation) => (
              <article
                key={donation._id}
                id={`listing-${donation._id}`}
                className={`listing${activeId === donation._id ? ' is-active' : ''}`}
                onMouseEnter={() => setActiveId(donation._id)}
              >
                <div className="listing__top">
                  <h2 className="listing__name">{donation.foodName}</h2>
                  <span className="listing__qty">
                    <strong>{donation.remainingQuantity}</strong> {donation.unit} left
                  </span>
                </div>
                {donation.description && (
                  <p className="ui-small listing__desc">{donation.description}</p>
                )}
                <ul className="listing__meta">
                  <li>
                    <Store size={14} strokeWidth={1.7} aria-hidden="true" />
                    {donorName(donation)}
                  </li>
                  <li>
                    <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
                    {donation.pickupAddress || 'Address not given'}
                  </li>
                  <li className={isSoon(donation) ? 'is-soon' : ''}>
                    <CalendarDays size={14} strokeWidth={1.7} aria-hidden="true" />
                    {expiryLabel(donation.expiryDate, loadedAt)}
                  </li>
                </ul>
                <button
                  type="button"
                  className="ui-btn ui-btn--primary ui-btn--sm listing__claim"
                  onClick={() =>
                    setClaiming({
                      id: donation._id,
                      name: donation.foodName,
                      max: donation.remainingQuantity,
                      unit: donation.unit,
                    })
                  }
                >
                  Claim
                </button>
              </article>
            ))}
          </section>

          <aside className="find-food__map">
            {!loading && !error && (
              <DonationsMap donations={shown} activeId={activeId} onSelect={selectFromMap} />
            )}
          </aside>
        </div>
      </div>

      {claiming && (
        <ClaimModal donation={claiming} onConfirm={handleClaim} onCancel={closeClaim} />
      )}
    </div>
  )
}
