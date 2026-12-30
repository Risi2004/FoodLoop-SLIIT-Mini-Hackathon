import { useEffect, useState } from 'react'
import { getNotifications, NOTIFICATIONS_CHANGED } from '../api/notifications'
import { resyncPush } from '../utils/push'

const EVERY_MS = 60 * 1000

/**
 * How many notifications are unread, for the bell. Checks every minute while
 * the tab is visible, whenever it regains focus, and straight away when the
 * notifications page marks things read.
 */
export default function useUnreadCount(enabled = true) {
  const [unread, setUnread] = useState(0)

  useEffect(() => {
    if (!enabled) return undefined
    let live = true
    const check = () => {
      if (document.visibilityState === 'hidden') return
      getNotifications({ limit: 0 })
        .then((data) => live && setUnread(data.unread || 0))
        .catch(() => {})
    }
    const onChanged = (event) => setUnread(event.detail?.unread ?? 0)

    check()
    // This device's alerts follow whoever is signed in now
    resyncPush()
    const timer = setInterval(check, EVERY_MS)
    window.addEventListener('focus', check)
    window.addEventListener(NOTIFICATIONS_CHANGED, onChanged)
    return () => {
      live = false
      clearInterval(timer)
      window.removeEventListener('focus', check)
      window.removeEventListener(NOTIFICATIONS_CHANGED, onChanged)
    }
  }, [enabled])

  return unread
}
