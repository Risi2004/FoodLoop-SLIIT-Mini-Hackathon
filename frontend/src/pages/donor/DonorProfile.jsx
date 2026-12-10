import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import axios from '../../api/axiosInstance'
import { useAuth } from '../../context/AuthContext'
import './DonorProfile.css'

export default function DonorProfile() {
  const { user } = useAuth()
  const [donations, setDonations] = useState(null)

  useEffect(() => {
    let active = true
    axios
      .get('/donations/mine')
      .then((res) => {
        if (active) setDonations(Array.isArray(res.data) ? res.data : [])
      })
      .catch(() => {
        if (active) setDonations([])
      })
    return () => {
      active = false
    }
  }, [])

  const countWith = (status) =>
    donations ? donations.filter((d) => (d.status || 'active') === status).length : '—'
  const totalPosted = donations ? donations.length : '—'

  const stored = (() => {
    try {
      const raw = localStorage.getItem('foodloop_user') || localStorage.getItem('user')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })()

  const profile = { ...stored, ...user }
  const displayName =
    profile?.businessName || profile?.name || profile?.email?.split('@')[0] || 'Donor'
  const email = profile?.email || '—'
  const phone = profile?.phone || profile?.contactPhone || profile?.contactNo || '—'
  const address = profile?.address || profile?.kitchenAddress || '—'

  return (
    <div className="donor-profile">
      <div className="page donor-profile__inner">
        <section className="donor-profile__hero">
          <div className="donor-profile__identity">
            <div className="donor-profile__avatar" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48">
                <path
                  fill="currentColor"
                  d="M12 12a4.5 4.5 0 1 0-4.5-4.5A4.5 4.5 0 0 0 12 12Zm0 2.25c-4 0-7.5 2-7.5 4.5V21h15v-2.25c0-2.5-3.5-4.5-7.5-4.5Z"
                />
              </svg>
            </div>
            <div>
              <h1>{displayName}</h1>
              <p>Donor · Food surplus partner</p>
              <Link to="/donor/profile/edit" className="donor-profile__edit">
                Edit
              </Link>
            </div>
          </div>
        </section>

        <div className="donor-profile__layout">
          <aside className="donor-profile__sidebar">
            <article className="donor-profile__info-card">
              <h2>Personal Information</h2>
              <dl>
                <div>
                  <dt>Email</dt>
                  <dd>{email}</dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>Donor</dd>
                </div>
                <div>
                  <dt>Contact No</dt>
                  <dd>{phone}</dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>{address}</dd>
                </div>
              </dl>
            </article>
          </aside>

          <div className="donor-profile__main">
            <div className="donor-profile__stats">
              <article className="donor-stat-card">
                <span>Donations Posted</span>
                <strong>{totalPosted}</strong>
                <em>All time</em>
              </article>
              <article className="donor-stat-card">
                <span>Fully Claimed</span>
                <strong>{countWith('fulfilled')}</strong>
                <em>Every portion claimed</em>
              </article>
              <article className="donor-stat-card">
                <span>Active Listings</span>
                <strong>{countWith('active')}</strong>
                <em>Open for claims</em>
              </article>
            </div>

            <section className="donor-profile__impact">
              <div className="donor-profile__impact-head">
                <h2>Your Donations</h2>
                <Link to="/donor/donations">View donations</Link>
              </div>
              <p>
                See each donation's status and how much is still left to claim.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
