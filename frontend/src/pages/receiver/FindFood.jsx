import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Search,
  Store,
  UtensilsCrossed,
} from 'lucide-react'
import AppHead from '../../components/ui/AppHead'
import EmptyState from '../../components/ui/EmptyState'
import ClaimModal from '../../components/receiver/ClaimModal'
import DonationsMap from '../../components/receiver/DonationsMap'
import { getActiveDonations, claimDonation, getReceiverDropoff } from '../../api/donationApi'
import { distanceLabel, expiryLabel, pickupWindowLabel } from '../../utils/donations'
import { currentPosition, isPoint } from '../../utils/geo'
import './FindFood.css'
import SafetyTags from '../../components/ui/SafetyTags'

const DAY = 24 * 60 * 60 * 1000

// "Near you" means a short drive across Colombo
const NEAR_KM = 15

const FILTERS = [
  { key: 'near', label: 'Near you' },
  { key: 'all', label: 'All' },
  { key: 'soon', label: 'Expiring soon' },
]

function donorName(donation) {
  return donation.donorId?.businessName || 'Community donor'
}

export default function FindFood() {
  const [state, setState] = useState({
    donations: [],
    loading: true,
    error: '',
    loadedAt: 0,
    from: null, // 'dropoff' | 'device' | null: what distances are measured from
  })
  const [saved, setSaved] = useState(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('near')
  const [activeId, setActiveId] = useState(null)
  const [claiming, setClaiming] = useState(null)
  const [claimed, setClaimed] = useState(null)

  useEffect(() => {
    let active = true
    async function load() {
      // Distances are measured from the usual drop-off, or from here if there isn't one
      let mine = null
      try {
        mine = (await getReceiverDropoff()).data
      } catch {
        /* no saved drop-off: fall back to the device */
      }
      if (!active) return
      setSaved(mine)
      const device = isPoint(mine?.location)
        ? null
        : await currentPosition({ timeout: 6000, maximumAge: 5 * 60 * 1000 })
      const near = isPoint(mine?.location) ? mine.location : device
      try {
        const res = await getActiveDonations(near ? { lat: near.lat, lng: near.lng } : null)
        if (!active) return
        setState({
          donations: Array.isArray(res.data) ? res.data : [],
          loading: false,
          error: '',
          loadedAt: Date.now(),
          from: isPoint(mine?.location) ? 'dropoff' : near ? 'device' : null,
        })
      } catch (err) {
        if (!active) return
        setState({
          donations: [],
          loading: false,
          error: err.response?.data?.error || 'We couldn’t load available food. Try again in a moment.',
          loadedAt: Date.now(),
          from: null,
        })
      }
    }
    load()
    return () => {
      active = false
    }
  }, [])

  const { donations, loading, error, loadedAt, from } = state

  const isSoon = useCallback(
    (donation) => {
      if (!donation.expiryDate) return false
      return new Date(donation.expiryDate).getTime() - loadedAt <= 2 * DAY
    },
    [loadedAt]
  )

  // Without a point to measure from, "near you" can't be worked out, so show everything
  const isNear = useCallback(
    (donation) => !from || (typeof donation.distanceKm === 'number' && donation.distanceKm <= NEAR_KM),
    [from]
  )

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return donations.filter((donation) => {
      if (filter === 'soon' && !isSoon(donation)) return false
      if (filter === 'near' && !isNear(donation)) return false
      if (!q) return true
      return [donation.foodName, donorName(donation), donation.pickupAddress, donation.description]
        .filter(Boolean)
        .some((text) => text.toLowerCase().includes(q))
    })
  }, [donations, query, filter, isSoon, isNear])

  function selectFromMap(id) {
    setActiveId(id)
    document.getElementById(`listing-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }

  const closeClaim = useCallback(() => setClaiming(null), [])

  async function handleClaim(donationId, quantity, extra) {
    let res
    try {
      res = await claimDonation(donationId, quantity, extra)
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
    if (extra?.dropoff && extra.saveDropoff) {
      setSaved({ address: extra.dropoff.address, location: { lat: extra.dropoff.lat, lng: extra.dropoff.lng } })
    }
    setClaiming(null)
    setClaimed({ name: source?.foodName || 'the donation', quantity, unit: source?.unit || '' })
  }

  const counts = {
    near: donations.filter(isNear).length,
    all: donations.length,
    soon: donations.filter(isSoon).length,
  }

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
                    {counts[f.key]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {!loading && !error && (
          <p className="ui-small find-food__from">
            <Navigation size={14} strokeWidth={1.8} aria-hidden="true" />
            {from === 'dropoff'
              ? `Nearest first, measured from your drop-off${saved?.address ? ` (${saved.address})` : ''}.`
              : from === 'device'
                ? 'Nearest first, measured from where you are now. Set a usual drop-off when you claim to measure from there.'
                : 'Allow location, or set a usual drop-off when you claim, to see the nearest food first.'}
          </p>
        )}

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
                    ? filter === 'near'
                      ? `Nothing within ${NEAR_KM} km right now. Try All to see food further away.`
                      : 'Try a different search or filter.'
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
                <SafetyTags item={donation} className="listing__safety" />
                <ul className="listing__meta">
                  <li>
                    <Store size={14} strokeWidth={1.7} aria-hidden="true" />
                    {donorName(donation)}
                  </li>
                  <li>
                    <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
                    {donation.pickupAddress || 'Address not given'}
                    {distanceLabel(donation.distanceKm) && (
                      <strong className="listing__distance">{distanceLabel(donation.distanceKm)}</strong>
                    )}
                  </li>
                  <li className={isSoon(donation) ? 'is-soon' : ''}>
                    <CalendarDays size={14} strokeWidth={1.7} aria-hidden="true" />
                    {expiryLabel(donation.expiryDate, loadedAt)}
                  </li>
                  {pickupWindowLabel(donation, loadedAt) && (
                    <li>
                      <Clock size={14} strokeWidth={1.7} aria-hidden="true" />
                      {pickupWindowLabel(donation, loadedAt)}
                    </li>
                  )}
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
                      allergens: donation.allergens,
                      allergensDeclared: donation.allergensDeclared,
                      keepCold: donation.keepCold,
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
        <ClaimModal donation={claiming} saved={saved} onConfirm={handleClaim} onCancel={closeClaim} />
      )}
    </div>
  )
}
