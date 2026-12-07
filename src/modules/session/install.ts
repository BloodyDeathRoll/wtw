/**
 * Add-to-home-screen offer, made when WTW runs in a browser tab rather than as the installed PWA (ported from
 * Rosa's web/src/install.ts). The sheet keeps offering itself until the user answers it, then stays quiet for the
 * rest of that tab session: the flag lives in sessionStorage, which survives a reload but not a fresh launch.
 * Behind INSTALL_PROMPT (src/lib/flags.ts). layout.tsx captures Chrome's event before the app hydrates.
 */

const SEEN_KEY = "wtw.install.seen";
export const INSTALLABLE_EVENT = "wtw:installable";

/** Chrome's deferred install event: not in lib.dom, and usable only once. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type BipWindow = Window & { __WTW_BIP?: BeforeInstallPromptEvent | null };

/**
 * "open" = WTW is already installed on this phone (Chrome can tell: detectInstalledApp), so offer to open it.
 * "prompt" = Chromium shows its own dialog. "chrome" = Samsung Internet, sent to Chrome to install (samsungAndroid).
 * "ios" / "firefox" can install but expose no API, so we say where the control is. "menu" = any other Android
 * browser, or Chrome before its offer arrives: point at the browser's menu.
 * Desktop browsers without Chrome's offer get nothing.
 */
export type InstallOffer = "open" | "prompt" | "chrome" | "ios" | "firefox" | "menu";

type RelatedAppsNavigator = Navigator & {
  getInstalledRelatedApps?: () => Promise<{ platform: string }[]>;
};

let appInstalled = false;
let held = false;
export const HOLD_EVENT = "wtw:install-hold";

/** Keep the sheet away while a screen must not be covered (the first-run intro, a voice call: WTWApp). */
export function holdInstallSheet(on: boolean): void {
  if (held === on) return;
  held = on;
  dispatchEvent(new Event(HOLD_EVENT));
}

/**
 * Social apps' in-app browsers can't install, and their menu has no such item. Not the generic `; wv`: some
 * Android browsers are built on WebView and can.
 */
function inAppBrowser(): boolean {
  return /FBAN|FBAV|Instagram|TikTok|musical_ly|Snapchat|Twitter|Line\//.test(navigator.userAgent);
}

const DETECT_TIMEOUT_MS = 1000; // the check can hang (e.g. under a permissions policy): then treat as not installed

/**
 * Is WTW installed on this device, asked from a browser tab? Chrome answers from the manifest's
 * `related_applications` webapp entry (Chrome 84+ on Android); other browsers have no such API and stay false.
 */
export async function detectInstalledApp(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<[]>((r) => (timer = setTimeout(() => r([]), DETECT_TIMEOUT_MS)));
    const apps =
      (await Promise.race([(navigator as RelatedAppsNavigator).getInstalledRelatedApps?.() ?? [], timeout])) ?? [];
    appInstalled = apps.some((a) => a.platform === "webapp");
  } catch {
    appInstalled = false;
  } finally {
    clearTimeout(timer);
  }
  return appInstalled;
}

function deferred(): BeforeInstallPromptEvent | null {
  return (window as BipWindow).__WTW_BIP ?? null;
}

/** Already the installed app (Android/desktop standalone, or iOS's own flag): nothing to offer. */
function installed(): boolean {
  return (
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** Only Safari can add to the iOS home screen; Chrome/Firefox/Edge on iOS lack the Share > Add to Home Screen entry. */
function iosSafari(): boolean {
  const ua = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS
  return isIos && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

/** Firefox never fires beforeinstallprompt. On Android it installs from its own menu; desktop Firefox can't install. */
function firefoxAndroid(): boolean {
  const ua = navigator.userAgent;
  return /Firefox\//.test(ua) && /Android/.test(ua);
}

/**
 * Samsung Internet fires beforeinstallprompt, but Play Protect on Android 14+ blocks the app it installs as unsafe
 * (SamsungInternet/support#123, seen on Rosa). Chrome's install is clean, so these users install from Chrome.
 */
function samsungAndroid(): boolean {
  const ua = navigator.userAgent;
  return /SamsungBrowser\//.test(ua) && /Android/.test(ua);
}

/** What (if anything) to offer right now, unprompted. */
export function installOffer(): InstallOffer | null {
  try {
    if (sessionStorage.getItem(SEEN_KEY) === "1") return null;
  } catch {
    // storage blocked (private mode): offering once per page load is fine
  }
  if (held || installed() || inAppBrowser()) return null;
  if (appInstalled) return "open";
  if (samsungAndroid()) return "chrome";
  if (deferred()) return "prompt";
  if (iosSafari()) return "ios";
  if (firefoxAndroid()) return "firefox";
  return /Android/.test(navigator.userAgent) ? "menu" : null;
}

/** This tab session has been asked, so a reload stays quiet. */
export function markInstallSeen(): void {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // worst case the sheet comes back on the next reload
  }
}

/** Reopen WTW in Chrome through an Android intent link. No Chrome on the phone: Chrome's Play Store page. */
export function openInChrome(): void {
  const fallback = encodeURIComponent("https://play.google.com/store/apps/details?id=com.android.chrome");
  location.href =
    `intent://${location.host}${location.pathname}${location.search}` +
    `#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallback};end`;
}

/**
 * Hand this page to the installed app: an Android intent for the same https address, which the installed app
 * claims. shortcut: no web API launches a PWA, so whether Android opens the app or asks which app to use is
 * up to the phone. Needs a check on a real phone.
 */
export function openInstalledApp(): void {
  location.href =
    `intent://${location.host}${location.pathname}${location.search}` +
    `#Intent;scheme=https;action=android.intent.action.VIEW;end`;
}

/** Hand over to Chrome's install dialog. Resolves once the user answered it; the event is spent either way. */
export async function runInstall(): Promise<boolean> {
  const e = deferred();
  if (!e) return false;
  (window as BipWindow).__WTW_BIP = null;
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === "accepted";
}
