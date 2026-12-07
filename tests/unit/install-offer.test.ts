import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { detectInstalledApp, holdInstallSheet, installOffer, markInstallSeen, openInChrome, openInstalledApp, runInstall } from '@/modules/session/install'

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
  beforeEach(async () => {
    sessionStorage.clear()
    holdInstallSheet(false)
    await detectInstalledApp() // no API in jsdom: resets "installed" to false
  })
  afterEach(() => vi.restoreAllMocks())

  it('offers Chrome’s own dialog once it has fired', () => {
    env(UA.chromeAndroid, { bip: true })
    expect(installOffer()).toBe('prompt')
  })
  it('points Chrome to its menu until its own offer arrives', () => {
    env(UA.chromeAndroid)
    expect(installOffer()).toBe('menu')
  })
  it('points any other Android browser to its menu', () => {
    env('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) SomeAdblockBrowser/3.0 Mobile Safari/537.36')
    expect(installOffer()).toBe('menu')
  })
  it.each([
    ['Facebook', ' [FBAN/FB4A;FBAV/400.0]'],
    ['Instagram', ' Instagram 300.0.0'],
    ['TikTok', ' musical_ly_2023 BytedanceWebview TikTok'],
    ['Snapchat', ' Snapchat/12.0'],
    ['X', ' Twitter for Android'],
    ['Line', ' Line/13.0.0'],
  ])('offers nothing in %s’s in-app browser', (_, tail) => {
    env(UA.chromeAndroid + tail)
    expect(installOffer()).toBeNull()
  })
  it('offers nothing while held (intro, voice call), and again once released', () => {
    env(UA.firefoxAndroid)
    holdInstallSheet(true)
    expect(installOffer()).toBeNull()
    holdInstallSheet(false)
    expect(installOffer()).toBe('firefox')
  })
  it('treats a check that never answers as not installed', async () => {
    vi.useFakeTimers()
    const nav = navigator as unknown as { getInstalledRelatedApps?: () => Promise<{ platform: string }[]> }
    try {
      nav.getInstalledRelatedApps = () => new Promise(() => {})
      const r = detectInstalledApp()
      await vi.advanceTimersByTimeAsync(1000)
      expect(await r).toBe(false)
    } finally {
      delete nav.getInstalledRelatedApps
      vi.useRealTimers()
    }
  })
  it('offers to open the app when Chrome says it is installed, and nothing when it says it is not', async () => {
    env(UA.chromeAndroid, { bip: true })
    const nav = navigator as unknown as { getInstalledRelatedApps?: () => Promise<{ platform: string }[]> }
    try {
      nav.getInstalledRelatedApps = async () => [{ platform: 'webapp' }]
      expect(await detectInstalledApp()).toBe(true)
      expect(installOffer()).toBe('open')
      nav.getInstalledRelatedApps = async () => []
      expect(await detectInstalledApp()).toBe(false)
      expect(installOffer()).toBe('prompt')
      nav.getInstalledRelatedApps = async () => { throw new Error('denied') }
      expect(await detectInstalledApp()).toBe(false)
    } finally {
      delete nav.getInstalledRelatedApps
    }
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
  it('treats an iPad asking for the desktop site (MacIntel + touch) as iOS Safari', () => {
    env('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15')
    vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
    // jsdom has no maxTouchPoints: define it for this case only.
    const touch = (n: number) => Object.defineProperty(navigator, 'maxTouchPoints', { value: n, configurable: true })
    try {
      touch(5)
      expect(installOffer()).toBe('ios')
      touch(0) // a real Mac: no offer
      expect(installOffer()).toBeNull()
    } finally {
      delete (navigator as unknown as { maxTouchPoints?: number }).maxTouchPoints
    }
  })
  it('offers nothing in the installed app, or once answered this session', () => {
    env(UA.iosSafari, { standalone: true })
    expect(installOffer()).toBeNull()
    env(UA.iosSafari)
    markInstallSeen()
    expect(installOffer()).toBeNull()
  })
})

describe('runInstall', () => {
  it('is false with no offer from Chrome', async () => {
    ;(window as unknown as { __WTW_BIP: unknown }).__WTW_BIP = null
    expect(await runInstall()).toBe(false)
  })
  it('shows Chrome’s dialog once, then the offer is spent', async () => {
    const prompt = vi.fn().mockResolvedValue(undefined)
    const w = window as unknown as { __WTW_BIP: unknown }
    w.__WTW_BIP = { prompt, userChoice: Promise.resolve({ outcome: 'accepted' }) }
    expect(await runInstall()).toBe(true)
    expect(prompt).toHaveBeenCalledOnce()
    expect(w.__WTW_BIP).toBeNull()
    expect(await runInstall()).toBe(false)
  })
})

describe('openInChrome / openInstalledApp', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('hands this page to the installed app', () => {
    const loc = { host: 'wtw.example', pathname: '/t/123', search: '?x=1', href: '' }
    vi.stubGlobal('location', loc)
    openInstalledApp()
    expect(loc.href).toBe('intent://wtw.example/t/123?x=1#Intent;scheme=https;action=android.intent.action.VIEW;end')
  })
  it('reopens this page in Chrome, falling back to Chrome on the Play Store', () => {
    const loc = { host: 'wtw.example', pathname: '/t/123', search: '?x=1', href: '' }
    vi.stubGlobal('location', loc)
    openInChrome()
    expect(loc.href).toBe(
      'intent://wtw.example/t/123?x=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
        encodeURIComponent('https://play.google.com/store/apps/details?id=com.android.chrome') + ';end',
    )
  })
})
