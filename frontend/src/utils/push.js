import { deletePushSubscription, getPushKey, savePushSubscription } from '../api/notifications'

/*
 * Phone and computer alerts through the browser's push service. They arrive
 * even when FoodLoop isn't open. On iPhone and iPad, Apple only allows them
 * once the site is added to the Home Screen.
 */

export function pushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

/** Running as a Home Screen app rather than in a browser tab. */
function installed() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}

function isAppleMobile() {
  const ua = navigator.userAgent || ''
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)
}

/** The VAPID key arrives as base64url; the browser wants raw bytes. */
export function keyToBytes(base64url) {
  const padded = `${base64url}${'='.repeat((4 - (base64url.length % 4)) % 4)}`
  const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function registration() {
  return navigator.serviceWorker.register('/sw.js')
}

/**
 * Where this device stands:
 *   'on' | 'off' | 'blocked' (the person said no in the browser)
 *   'unsupported' | 'needs-install' (iPhone/iPad outside the Home Screen)
 */
export async function pushState() {
  if (!pushSupported()) return isAppleMobile() && !installed() ? 'needs-install' : 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  const reg = await navigator.serviceWorker.getRegistration('/')
  const sub = reg ? await reg.pushManager.getSubscription() : null
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

/** Ask permission, subscribe this device and tell the server. Returns the new state. */
export async function turnOnPush() {
  if (!pushSupported()) return pushState()
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off'

  const reg = await registration()
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    const key = await getPushKey()
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(key) })
  }
  await savePushSubscription(sub.toJSON())
  return 'on'
}

/** Stop alerts on this device. */
export async function turnOffPush() {
  const reg = pushSupported() ? await navigator.serviceWorker.getRegistration('/') : null
  const sub = reg ? await reg.pushManager.getSubscription() : null
  if (sub) {
    await deletePushSubscription(sub.endpoint).catch(() => {})
    await sub.unsubscribe()
  }
  return 'off'
}

/**
 * Re-link this device's subscription to whoever is signed in now, so alerts
 * follow the account when two people share a browser. Quiet on failure.
 */
export async function resyncPush() {
  try {
    if (!pushSupported() || Notification.permission !== 'granted') return
    const reg = await navigator.serviceWorker.getRegistration('/')
    const sub = reg ? await reg.pushManager.getSubscription() : null
    if (sub) await savePushSubscription(sub.toJSON())
  } catch {
    /* offline or signed out */
  }
}

/** On sign-out: stop this device getting the account's alerts, keeping the browser's permission. */
export async function unlinkPush() {
  try {
    if (!pushSupported()) return
    const reg = await navigator.serviceWorker.getRegistration('/')
    const sub = reg ? await reg.pushManager.getSubscription() : null
    if (sub) await deletePushSubscription(sub.endpoint)
  } catch {
    /* signing out must never fail because of this */
  }
}
