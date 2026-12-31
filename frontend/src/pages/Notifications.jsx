import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, BellOff, X } from 'lucide-react'
import AppHead from '../components/ui/AppHead'
import EmptyState from '../components/ui/EmptyState'
import NotificationSettings from '../components/notifications/NotificationSettings'
import InstallAppCard from '../components/pwa/InstallApp'
import authService from '../services/auth.service'
import { dismissNotifications, getNotifications, markNotificationsRead } from '../api/notifications'
import { timeAgo } from '../utils/notifications'
import './Notifications.css'

const DAY = 24 * 60 * 60 * 1000

export default function Notifications() {
  const role = (authService.getRole() || '').toUpperCase()
  const [state, setState] = useState({ items: [], loading: true, error: '', loadedAt: 0 })
  const [actionError, setActionError] = useState('')

  useEffect(() => {
    let active = true
    const now = Date.now()
    getNotifications()
      .then(({ items, unread }) => {
        if (!active) return
        setState({ items, loading: false, error: '', loadedAt: now })
        // Opening the page counts as reading them; they stay highlighted until next time
        if (unread > 0) markNotificationsRead().catch(() => {})
      })
      .catch((err) => {
        if (active) {
          setState({ items: [], loading: false, error: err.message || 'We couldn’t load your notifications.', loadedAt: now })
        }
      })
    return () => {
      active = false
    }
  }, [])

  async function dismiss(ids) {
    const before = state.items
    setActionError('')
    setState((s) => ({ ...s, items: s.items.filter((i) => !ids.includes(i._id)) }))
    try {
      await dismissNotifications(ids)
    } catch {
      setState((s) => ({ ...s, items: before }))
      setActionError('We couldn’t clear that. Check your connection and try again.')
    }
  }

  const { items, loading, error, loadedAt } = state
  const groups = [
    { id: 'today', label: 'Last 24 hours', items: items.filter((i) => loadedAt - new Date(i.createdAt) < DAY) },
    { id: 'earlier', label: 'Earlier', items: items.filter((i) => loadedAt - new Date(i.createdAt) >= DAY) },
  ].filter((g) => g.items.length > 0)

  return (
    <div className="app-page app-page--narrow notifications-page">
      <div className="ui-container">
        <AppHead
          title="Notifications"
          subtitle={
            role === 'ADMIN'
              ? 'New accounts and problems that need you.'
              : 'Updates on your food, claims and deliveries.'
          }
          actions={
            items.length > 0 && (
              <button
                type="button"
                className="ui-btn ui-btn--ghost ui-btn--sm"
                onClick={() => dismiss(items.map((i) => i._id))}
              >
                Clear all
              </button>
            )
          }
        />

        <InstallAppCard />
        <NotificationSettings role={role} />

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

        {actionError && (
          <div className="ui-alert ui-alert--danger" role="alert">
            <AlertCircle size={16} strokeWidth={1.8} />
            <span>{actionError}</span>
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
                <li key={item._id} className={`notification${item.readAt ? '' : ' is-unread'}`}>
                  <span className={`notification__dot notification__dot--${item.tone}`} aria-hidden="true" />
                  <Link to={item.link || '/'} className="notification__body">
                    <span className="notification__title">
                      {!item.readAt && <span className="notification__new">New</span>}
                      {item.title}
                    </span>
                    {item.body && <span className="notification__text">{item.body}</span>}
                    <time className="notification__time" dateTime={item.createdAt}>
                      {timeAgo(item.createdAt, loadedAt)}
                    </time>
                  </Link>
                  <button
                    type="button"
                    className="notification__dismiss"
                    onClick={() => dismiss([item._id])}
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
