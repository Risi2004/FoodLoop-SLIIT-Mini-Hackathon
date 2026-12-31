import { useEffect, useState } from 'react'
import { AlertCircle, BellRing } from 'lucide-react'
import { getNotificationPrefs, saveNotificationPrefs } from '../../api/notifications'
import { pushState, turnOffPush, turnOnPush } from '../../utils/push'
import './NotificationSettings.css'

// The kinds each role actually receives, in the words they'd use
const KINDS = {
  DONOR: [
    ['claims', 'Claims on your food', 'When someone claims it, cancels, or will collect it themselves'],
    ['deliveries', 'Delivery updates', 'Driver on the way, collected, delivered'],
    ['account', 'Your account', 'Approval and other account news'],
  ],
  RECEIVER: [
    ['food', 'New food near you', 'When a donor posts food close to your drop-off'],
    ['deliveries', 'Delivery updates', 'Driver on the way, collected, delivered, no driver yet'],
    ['account', 'Your account', 'Approval and other account news'],
  ],
  DRIVER: [
    ['jobs', 'Jobs near you', 'New jobs, jobs about to close, and jobs called off'],
    ['deliveries', 'Delivery updates', 'When food you’re carrying can’t be delivered'],
    ['account', 'Your account', 'Approval and other account news'],
  ],
  ADMIN: [
    ['signups', 'New accounts', 'When someone signs up and needs approval'],
    ['reports', 'Problem reports', 'When someone reports a problem on a delivery'],
  ],
}

const NEARBY_DEFAULT = { DRIVER: 10, RECEIVER: 15 }
const NEARBY_CHOICES = [3, 5, 10, 15, 25, 50]

const DEVICE_TEXT = {
  on: 'Alerts are on for this device.',
  off: 'Get an alert on this phone or computer, even when FoodLoop is closed.',
  blocked: 'Your browser is blocking alerts from FoodLoop. Allow notifications for this site in the browser’s settings, then come back here.',
  'needs-install': 'On iPhone and iPad, alerts only work from the Home Screen. Tap Share, then “Add to Home Screen”, open FoodLoop from there and turn alerts on.',
  unsupported: 'This browser can’t show alerts. You’ll still see everything on this page.',
}

/** Alerts on this device, which kinds alert you, and how far "near you" reaches. */
export default function NotificationSettings({ role }) {
  const kinds = KINDS[role] || []
  const [device, setDevice] = useState('loading')
  const [prefs, setPrefs] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let live = true
    pushState().then((state) => live && setDevice(state)).catch(() => live && setDevice('unsupported'))
    getNotificationPrefs()
      .then((p) => live && setPrefs(p))
      .catch(() => live && setError('We couldn’t load your alert settings.'))
    return () => {
      live = false
    }
  }, [])

  async function toggleDevice() {
    setBusy(true)
    setError('')
    try {
      setDevice(device === 'on' ? await turnOffPush() : await turnOnPush())
    } catch {
      setError('We couldn’t change alerts on this device. Try again.')
    }
    setBusy(false)
  }

  async function save(changes) {
    const before = prefs
    setError('')
    // Show the change at once; undo it if the server says no
    setPrefs((p) => ({
      ...p,
      alerts: { ...p.alerts, ...(changes.alerts || {}) },
      ...('nearbyKm' in changes ? { nearbyKm: changes.nearbyKm } : {}),
    }))
    try {
      setPrefs(await saveNotificationPrefs(changes))
    } catch {
      setPrefs(before)
      setError('We couldn’t save that. Check your connection and try again.')
    }
  }

  const nearbyDefault = NEARBY_DEFAULT[role]

  return (
    <section className="app-panel notification-settings" aria-labelledby="alert-settings-title">
      <div className="notification-settings__device">
        <span className="notification-settings__icon" aria-hidden="true">
          <BellRing size={18} strokeWidth={1.7} />
        </span>
        <div>
          <h2 id="alert-settings-title" className="app-panel__title">Alerts</h2>
          <p className="ui-small notification-settings__text">
            {device === 'loading' ? 'Checking this device…' : DEVICE_TEXT[device]}
          </p>
        </div>
        {(device === 'on' || device === 'off') && (
          <button
            type="button"
            className={`ui-btn ui-btn--sm ${device === 'on' ? 'ui-btn--outline' : 'ui-btn--primary'}`}
            onClick={toggleDevice}
            disabled={busy}
          >
            {device === 'on' ? 'Turn off' : 'Turn on alerts'}
          </button>
        )}
      </div>

      {prefs && (
        <div className="notification-settings__kinds">
          <p className="ui-small notification-settings__hint">Alert me about</p>
          {kinds.map(([kind, label, hint]) => (
            <label key={kind} className="notification-settings__kind">
              <span>
                <strong>{label}</strong>
                <span className="ui-small">{hint}</span>
              </span>
              <input
                type="checkbox"
                className="notification-settings__switch"
                checked={prefs.alerts?.[kind] !== false}
                onChange={(e) => save({ alerts: { [kind]: e.target.checked } })}
              />
            </label>
          ))}

          {nearbyDefault && (
            <label className="notification-settings__kind">
              <span>
                <strong>What counts as near</strong>
                <span className="ui-small">
                  {role === 'DRIVER' ? 'From where you last opened Deliveries' : 'From your usual drop-off'}
                </span>
              </span>
              <select
                className="ui-input notification-settings__select"
                value={prefs.nearbyKm ?? nearbyDefault}
                onChange={(e) => {
                  const km = Number(e.target.value)
                  save({ nearbyKm: km === nearbyDefault ? null : km })
                }}
              >
                {[...new Set([...NEARBY_CHOICES, nearbyDefault, prefs.nearbyKm].filter(Boolean))]
                  .sort((a, b) => a - b)
                  .map((km) => (
                    <option key={km} value={km}>
                      Within {km} km
                    </option>
                  ))}
              </select>
            </label>
          )}
          <p className="ui-small notification-settings__hint">
            Everything still shows on this page. These only decide what alerts your devices.
          </p>
        </div>
      )}

      {error && (
        <div className="ui-alert ui-alert--danger" role="alert">
          <AlertCircle size={16} strokeWidth={1.8} />
          <span>{error}</span>
        </div>
      )}
    </section>
  )
}
