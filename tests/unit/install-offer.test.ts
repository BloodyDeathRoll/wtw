import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installOffer, markInstallSeen } from '@/modules/session/install'

const UA = {
  iosSafari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  iosChrome: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1',
  firefoxAndroid: 'Mozilla/5.0 (Android 14; Mobile; rv:128.0) Gecko/128.0 Firefox/128.0',
  firefoxDesktop: 'Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0',
  samsung: 'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0 Mobile Safari/537.36',
  chromeAndroid: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Mobile Safari/537.36',
}

function env(ua: string, { standalone = false, bip = false } = {}) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua)
  window.matchMedia = vi.fn().mockReturnValue({ matches: standalone }) as unknown as typeof window.matchMedia
  ;(window as unknown as { __WTW_BIP: unknown }).__WTW_BIP = bip ? {} : null
}

describe('installOffer', () => {
  beforeEach(() => sessionStorage.clear())
  afterEach(() => vi.restoreAllMocks())

  it('offers Chrome’s own dialog once it has fired', () => {
    env(UA.chromeAndroid, { bip: true })
    expect(installOffer()).toBe('prompt')
  })
  it('offers nothing in Chrome before its event', () => {
    env(UA.chromeAndroid)
    expect(installOffer()).toBeNull()
  })
  it('points iOS Safari to Share, but not Chrome on iOS', () => {
    env(UA.iosSafari)
    expect(installOffer()).toBe('ios')
    env(UA.iosChrome)
    expect(installOffer()).toBeNull()
  })
  it('points Firefox for Android to its menu, desktop Firefox gets nothing', () => {
    env(UA.firefoxAndroid)
    expect(installOffer()).toBe('firefox')
    env(UA.firefoxDesktop)
    expect(installOffer()).toBeNull()
  })
  it('sends Samsung Internet to Chrome even when it fired the event', () => {
    env(UA.samsung, { bip: true })
    expect(installOffer()).toBe('chrome')
  })
  it('offers nothing in the installed app, or once answered this session', () => {
    env(UA.iosSafari, { standalone: true })
    expect(installOffer()).toBeNull()
    env(UA.iosSafari)
    markInstallSeen()
    expect(installOffer()).toBeNull()
  })
})
