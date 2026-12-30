/** Helpers for showing notifications; the notifications themselves come from the server. */

/** "Just now", "12 min ago", "3 h ago", "Yesterday", "4 Dec". */
export function timeAgo(value, now = Date.now()) {
  const diff = now - new Date(value).getTime()
  if (diff < 0) return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const min = Math.floor(diff / 60000)
  if (min < 1) return 'Just now'
  if (min < 60) return `${min} min ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ago`
  if (h < 48) return 'Yesterday'
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}
