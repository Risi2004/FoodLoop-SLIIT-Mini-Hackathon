import { afterEach, describe, expect, it, vi } from 'vitest'

// Fresh module each time: install.js keeps the browser's offer in module state
async function load() {
  vi.resetModules()
  return import('./install')
}

// Tests run without a DOM: a bare event target stands in for the browser window
function fakeWindow() {
  const win = new EventTarget()
  win.matchMedia = () => ({ matches: false })
  win.navigator = {}
  vi.stubGlobal('window', win)
  return win
}

function fireOffer(outcome = 'accepted') {
  const event = new Event('beforeinstallprompt', { cancelable: true })
  event.prompt = vi.fn()
  event.userChoice = Promise.resolve({ outcome })
  globalThis.window.dispatchEvent(event)
  return event
}

describe('install', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('has nothing to offer in a plain desktop browser', async () => {
    const { installState } = await load()
    expect(installState()).toBe('unavailable')
  })

  it('holds the browser offer and shows it on request', async () => {
    fakeWindow()
    const { watchForInstall, installState, promptInstall, onInstallChange } = await load()
    watchForInstall()
    const seen = vi.fn()
    onInstallChange(seen)

    const offer = fireOffer('accepted')
    expect(offer.defaultPrevented).toBe(true)
    expect(installState()).toBe('ready')

    await expect(promptInstall()).resolves.toBe(true)
    expect(offer.prompt).toHaveBeenCalledOnce()
    expect(installState()).toBe('installed')
    expect(seen).toHaveBeenCalled()
  })

  it('lets the offer go when the person says no', async () => {
    fakeWindow()
    const { watchForInstall, installState, promptInstall } = await load()
    watchForInstall()
    fireOffer('dismissed')
    await expect(promptInstall()).resolves.toBe(false)
    expect(installState()).toBe('unavailable')
  })

  it('keeps the offer if the browser refuses to show it', async () => {
    fakeWindow()
    const { watchForInstall, installState, promptInstall } = await load()
    watchForInstall()
    const offer = fireOffer()
    offer.prompt.mockRejectedValueOnce(new Error('NotAllowedError'))
    await expect(promptInstall()).resolves.toBe(false)
    expect(installState()).toBe('ready')
  })

  it('shows the Home Screen steps on an iPhone', async () => {
    vi.stubGlobal('navigator', { ...navigator, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })
    const { installState } = await load()
    expect(installState()).toBe('ios')
  })
})
