/*
 * Installing FoodLoop as an app on the phone or computer.
 *
 * Chrome, Edge and Android fire `beforeinstallprompt` once the site qualifies;
 * we hold on to it so an "Install app" button can show the browser's own
 * prompt later. iPhone and iPad have no such prompt: people add the site from
 * the Share menu, so there we show the steps instead.
 */

let deferredPrompt = null
let justInstalled = false
const listeners = new Set()

function changed() {
  listeners.forEach((listener) => listener())
}

/** Running as an installed app rather than in a browser tab. */
export function isInstalled() {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
}

export function isAppleMobile() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Mac') && navigator.maxTouchPoints > 1)
}

/** Call once at startup: the browser's offer can arrive before any page mounts. */
export function watchForInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault() // keep the browser's own mini bar away; we offer it in the menu
    deferredPrompt = event
    changed()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    justInstalled = true
    changed()
  })
}

/**
 * 'installed' | 'ready' (the browser can install it now) |
 * 'ios' (show the Share → Add to Home Screen steps) | 'unavailable'
 */
export function installState() {
  if (justInstalled || isInstalled()) return 'installed'
  if (deferredPrompt) return 'ready'
  if (isAppleMobile()) return 'ios'
  return 'unavailable'
}

/** Show the browser's install prompt. Resolves true if the person accepted. */
export async function promptInstall() {
  if (!deferredPrompt) return false
  const event = deferredPrompt
  try {
    await event.prompt()
  } catch {
    return false // refused (e.g. not from a tap); the offer stays for the next try
  }
  deferredPrompt = null // each offer can only be shown once
  const { outcome } = await event.userChoice
  if (outcome === 'accepted') justInstalled = true
  changed()
  return outcome === 'accepted'
}

export function onInstallChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
