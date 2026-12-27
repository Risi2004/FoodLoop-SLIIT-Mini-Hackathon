import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, BellOff, X } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import EmptyState from '../components/ui/EmptyState'
import authService from '../services/auth.service'
import {
  dismissNotifications,
  fetchDismissed,
  loadNotifications,
  readDismissed,
  timeAgo,
} from '../utils/notifications'
import './Notifications.css'

const DAY = 24 * 60 * 60 * 1000

export default function Notifications() {
  const role = (authService.getRole() || '').toUpperCase()
  const userId = authService.getUser()?._id
  const [state, setState] = useState({ items: [], loading: true, error: '', loadedAt: 0 })
  const [dismissed, setDismissed] = useState(() => readDismissed(userId))
  const [dismissError, setDismissError] = useState('')

  useEffect(() => {
    let active = true
    const now = Date.now()
    loadNotifications(role, now)
      .then((items) => {
        if (active) setState({ items, loading: false, error: '', loadedAt: now })
      })
      .catch((err) => {
        if (active) {
          setState({
            items: [],
            loading: false,
            error: err.response?.data?.error || err.message || 'We couldn’t load your notifications.',
            loadedAt: now,
          })
        }
      })
    return () => {
      active = false
    }
  }, [role])

  // Pick up anything cleared on another device; the local copy is used until then
  useEffect(() => {
    let active = true
    fetchDismissed(userId)
      .then((ids) => {
        if (active) setDismissed((prev) => [...new Set([...prev, ...ids])])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [userId])

  const { items, loading, error, loadedAt } = state
  const visible = items.filter((item) => !dismissed.includes(item.id))
  const groups = [
    { id: 'today', label: 'Last 24 hours', items: visible.filter((i) => loadedAt - new Date(i.at) < DAY) },
    { id: 'earlier', label: 'Earlier', items: visible.filter((i) => loadedAt - new Date(i.at) >= DAY) },
  ].filter((g) => g.items.length > 0)

  async function dismiss(ids) {
    const before = dismissed
    setDismissError('')
    setDismissed([...new Set([...before, ...ids])])
    try {
      const saved = await dismissNotifications(userId, ids)
      setDismissed((prev) => [...new Set([...prev, ...saved])])
    } catch {
      setDismissed(before)
      setDismissError('We couldn’t clear that. Check your connection and try again.')
    }
  }

  return (
    <div className="app-page app-page--narrow notifications-page">
      <div className="ui-container">
        <AppHead
          title="Notifications"
          subtitle="Updates on your activity in FoodLoop."
          actions={
            visible.length > 0 && (
              <button
                type="button"
                className="ui-btn ui-btn--ghost ui-btn--sm"
                onClick={() => dismiss(visible.map((i) => i.id))}
              >
                Clear all
              </button>
            )
          }
        />

        {loading && (
          <div className="notifications-page__loading">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="ui-skeleton" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{error}</span>
          </div>
        )}

        {dismissError && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{dismissError}</span>
          </div>
        )}

        {!loading && !error && groups.length === 0 && (
          <EmptyState icon={BellOff} title="You’re all caught up" text="New activity will show up here." />
        )}

        {groups.map((group) => (
          <section key={group.id} className="notifications-group">
            <h2 className="notifications-group__label">{group.label}</h2>
            <ul className="app-panel notifications-list">
              {group.items.map((item) => (
                <li key={item.id} className="notification">
                  <span className={`notification__dot notification__dot--${item.tone}`} aria-hidden="true" />
                  <Link to={item.to} className="notification__body">
                    <span className="notification__title">{item.title}</span>
                    <span className="notification__text">{item.body}</span>
                    <time className="notification__time" dateTime={item.at}>
                      {timeAgo(item.at, loadedAt)}
                    </time>
                  </Link>
                  <button
                    type="button"
                    className="notification__dismiss"
                    onClick={() => dismiss([item.id])}
                    aria-label={`Dismiss: ${item.title}`}
                  >
                    <X size={15} strokeWidth={1.8} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
