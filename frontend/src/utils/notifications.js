/**
 * Notifications built from each role's real data. There is no notification
 * service on the server, so these are derived when the page opens.
 * Each item: { id, title, body, at (ISO date), to (link), tone }.
 */
import { getActiveDonations, getClaimsOnMyDonations, getMyClaims } from '../api/donationApi'
import axios from '../api/axiosInstance'
import { getAvailablePickups, getMyPickups } from '../api/pickups'
import { clockTime, donationStatus, remainingOf } from './donations'
import { noDriverYet } from './claims'
import { loadLabel } from './pickups'

const DAY = 24 * 60 * 60 * 1000
// A local copy of each account's dismissed ids, so the list hides them before the server answers
const DISMISSED_KEY = 'foodloop_dismissed_notifications'
const cacheKey = (userId) => `${DISMISSED_KEY}:${userId || 'anon'}`

async function donorItems(now) {
  const [donationsRes, claimsRes] = await Promise.all([
    axios.get('/donations/mine'),
    getClaimsOnMyDonations(),
  ])
  const donations = Array.isArray(donationsRes.data) ? donationsRes.data : []
  const claims = Array.isArray(claimsRes.data) ? claimsRes.data : []

  const noDriver = claims.filter((c) => noDriverYet(c, now)).map((c) => ({
    id: `don-nodriver-${c._id}`,
    title: `No driver yet for ${c.foodName}`,
    body: `Your pickup window closes at ${clockTime(c.pickupUntil)}. ${c.receiverName} can collect it themselves.`,
    at: new Date(now).toISOString(),
    to: '/donor/donations',
    tone: 'amber',
  }))

  const claimed = claims.map((c) => ({
    id: `don-claim-${c._id}`,
    title: `${c.receiverName} claimed ${c.quantity} ${c.unit}`,
    body:
      c.status === 'delivered'
        ? `Your ${c.foodName} has been ${c.collection === 'self' ? 'collected' : 'delivered'}.`
        : c.collection === 'self'
          ? `${c.receiverName} will collect your ${c.foodName} themselves. Ask for their code.`
          : `Your ${c.foodName} will be collected by a volunteer driver.`,
    at: c.claimedAt,
    to: '/donor/donations',
    tone: 'green',
  }))

  const expired = donations
    .filter((d) => donationStatus(d, now).key === 'expired' && remainingOf(d) > 0 && d.expiryDate)
    .map((d) => ({
      id: `don-exp-${d._id}`,
      title: `${d.foodName} expired`,
      body: `${remainingOf(d)} of ${d.totalQuantity} ${d.unit} weren’t claimed in time.`,
      at: d.expiryDate,
      to: '/donor/donations',
      tone: 'muted',
    }))

  const soon = donations
    .filter((d) => {
      if (donationStatus(d, now).key !== 'active' || !d.expiryDate) return false
      const left = new Date(d.expiryDate).getTime() - now
      return left > 0 && left <= DAY && remainingOf(d) > 0
    })
    .map((d) => ({
      id: `don-soon-${d._id}`,
      title: `${d.foodName} expires within a day`,
      body: `${remainingOf(d)} ${d.unit} are still unclaimed.`,
      at: new Date(now).toISOString(),
      to: '/donor/donations',
      tone: 'amber',
    }))

  return [...noDriver, ...soon, ...claimed, ...expired]
}

async function receiverItems(now) {
  const [donationsRes, claimsRes] = await Promise.all([getActiveDonations(), getMyClaims()])
  const donations = Array.isArray(donationsRes.data) ? donationsRes.data : []
  const claims = Array.isArray(claimsRes.data) ? claimsRes.data : []

  const fresh = donations
    .filter((d) => d.createdAt && now - new Date(d.createdAt).getTime() < 3 * DAY)
    .map((d) => ({
      id: `rec-new-${d._id}`,
      title: `New: ${d.foodName}`,
      body: `${d.remainingQuantity} ${d.unit} from ${d.donorId?.businessName || 'a community donor'}.`,
      at: d.createdAt,
      to: '/receiver/find',
      tone: 'blue',
    }))

  const updates = claims.map((c) => {
    if (noDriverYet(c, now)) {
      return {
        id: `rec-nodriver-${c._id}`,
        title: `No driver yet for ${c.foodName}`,
        body: `Pickup closes at ${clockTime(c.pickupUntil)}. You can collect it yourselves from My claims.`,
        at: new Date(now).toISOString(),
        to: '/receiver/claims',
        tone: 'amber',
      }
    }
    if (c.status === 'delivered') {
      return {
        id: `rec-done-${c._id}`,
        title: `${c.foodName} was ${c.collection === 'self' ? 'collected' : 'delivered'}`,
        body: `${c.quantity} ${c.unit} from ${c.donorName || 'the donor'}.`,
        at: c.deliveryUpdatedAt || c.claimedAt,
        to: c.trackingId ? `/receipt/${c.trackingId}` : '/receiver/claims',
        tone: 'green',
      }
    }
    if (c.status === 'expired') {
      return {
        id: `rec-expired-${c._id}`,
        title: `${c.foodName} expired before delivery`,
        body: `The ${c.quantity} ${c.unit} passed its expiry before a driver could deliver it.`,
        at: c.deliveryUpdatedAt || c.claimedAt,
        to: '/receiver/claims',
        tone: 'muted',
      }
    }
    if (c.status === 'approved') {
      return {
        id: `rec-driver-${c._id}`,
        title: `A driver is collecting ${c.foodName}`,
        body: `A volunteer driver is heading to ${c.donorName || 'the donor'} for your ${c.quantity} ${c.unit}.`,
        at: c.deliveryUpdatedAt || c.claimedAt,
        to: '/receiver/claims',
        tone: 'amber',
      }
    }
    if (c.status === 'picked_up') {
      return {
        id: `rec-way-${c._id}`,
        title: `${c.foodName} is on the way`,
        body: `A volunteer driver is bringing ${c.quantity} ${c.unit} to you.`,
        at: c.deliveryUpdatedAt || c.claimedAt,
        to: '/receiver/claims',
        tone: 'amber',
      }
    }
    return {
      id: `rec-claim-${c._id}`,
      title: `You claimed ${c.foodName}`,
      body:
        c.collection === 'self'
          ? `${c.quantity} ${c.unit}. Collect it from ${c.donorName || 'the donor'} and show them your code.`
          : `${c.quantity} ${c.unit}. We’ll let you know when a driver picks it up.`,
      at: c.claimedAt,
      to: '/receiver/claims',
      tone: 'blue',
    }
  })

  return [...fresh, ...updates]
}

async function driverItems() {
  const [available, mine] = await Promise.all([getAvailablePickups(), getMyPickups()])
  const waiting = (available?.pickups || []).map((p) => ({
    id: `drv-wait-${p._id}`,
    title: `Pickup waiting: ${p.itemLabel}`,
    body: `${loadLabel(p)} from ${p.donorName}${p.recipientLabel ? ` to ${p.recipientLabel}` : ''}.`,
    at: p.createdAt || p.updatedAt,
    to: '/delivery',
    tone: 'blue',
  }))
  const done = (mine?.completed || []).map((p) => ({
    id: `drv-done-${p._id}`,
    title: `Delivered ${p.itemLabel}`,
    body: `To ${p.recipientLabel || 'the receiver'}. Your receipt is ready.`,
    at: p.updatedAt,
    to: `/receipt/${p.trackingId}`,
    tone: 'green',
  }))
  return [...waiting, ...done]
}

export async function loadNotifications(role, now = Date.now()) {
  const key = (role || '').toUpperCase()
  const items =
    key === 'DONOR' ? await donorItems(now) : key === 'RECEIVER' ? await receiverItems(now) : await driverItems()
  return items
    .filter((item) => item.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 30)
}

/** This account's dismissed ids as last seen in this browser. */
export function readDismissed(userId) {
  // The old list was shared by everyone who used this browser; it no longer applies
  localStorage.removeItem(DISMISSED_KEY)
  try {
    const parsed = JSON.parse(localStorage.getItem(cacheKey(userId)) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function cacheDismissed(userId, ids) {
  localStorage.setItem(cacheKey(userId), JSON.stringify(ids))
}

/** This account's dismissed ids from the server, which are the same on every device. */
export async function fetchDismissed(userId) {
  const res = await axios.get('/auth/me/dismissed-notifications')
  const ids = res.data?.data?.ids || []
  cacheDismissed(userId, ids)
  return ids
}

/** Dismiss notifications for this account on the server; returns the full saved list. */
export async function dismissNotifications(userId, ids) {
  const res = await axios.post('/auth/me/dismissed-notifications', { ids })
  const saved = res.data?.data?.ids || []
  cacheDismissed(userId, saved)
  return saved
}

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
