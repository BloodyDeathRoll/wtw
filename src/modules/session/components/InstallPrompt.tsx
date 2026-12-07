"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bebas_Neue } from "next/font/google";
import {
  HOLD_EVENT,
  INSTALLABLE_EVENT,
  detectInstalledApp,
  installOffer,
  markInstallSeen,
  openInChrome,
  openInstalledApp,
  runInstall,
  type InstallOffer,
} from "../install";
// The You tab's sheet, shared on purpose: a change to the You sheets changes this one too.
import s from "@/app/you/you.module.css";

/** The sheets' display face (YouCards.tsx). */
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas" });

const SETTLE_MS = 1500; // let the first screen land before a sheet slides over it

/**
 * Add-to-home-screen sheet (Rosa's InstallPrompt, in the You tab's sheet look), offered until it is answered
 * (see ../install.ts), on every page. Already installed (Chrome can tell): a button that opens the app. Chromium:
 * a button wired to its own install dialog. Other phone browsers: the one sentence that says where their control is.
 */
export function InstallPrompt() {
  const [offer, setOffer] = useState<InstallOffer | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let armed = false;
    let disposed = false;
    const evaluate = () => {
      if (!armed || disposed) return;
      const next = installOffer();
      if (next) setOffer(next); // marked seen only once answered, not on sight
    };
    const onInstalled = () => setOffer(null);
    // A hold hides the sheet without answering it; it comes back when the hold ends.
    const onHold = () => {
      setOffer(null);
      evaluate();
    };
    // Chrome's offer often lands after mount; layout.tsx re-broadcasts it.
    addEventListener(INSTALLABLE_EVENT, evaluate);
    addEventListener(HOLD_EVENT, onHold);
    addEventListener("appinstalled", onInstalled);
    const t = setTimeout(() => {
      void detectInstalledApp().then(() => {
        armed = true;
        evaluate();
      });
    }, SETTLE_MS);
    return () => {
      disposed = true;
      clearTimeout(t);
      removeEventListener(INSTALLABLE_EVENT, evaluate);
      removeEventListener(HOLD_EVENT, onHold);
      removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    markInstallSeen(); // answered: a reload won't ask again
    setOffer(null);
  };

  // Escape is "Not now", like a tap on the dark area.
  useEffect(() => {
    if (!offer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [offer]);

  if (!offer) return null;

  const install = async () => {
    setBusy(true);
    await runInstall().catch(() => false); // cancelled, or the offer went stale
    setBusy(false);
    dismiss();
  };

  return createPortal(
    <div className={bebas.variable}>
      <div className={s.sheetBg} onClick={dismiss} />
      <div className={s.sheet} role="dialog" aria-modal="true" aria-labelledby="install-h">
        <h3 id="install-h">{offer === "open" ? "Open WTW" : "Install WTW"}</h3>
        {offer === "open" ? (
          <p>WTW is installed on this phone.</p>
        ) : offer === "menu" ? (
          <p>Open your browser’s <b>menu</b>, then <b>Install app</b> or <b>Add to Home screen</b>.</p>
        ) : offer === "ios" ? (
          <p>Tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>.</p>
        ) : offer === "firefox" ? (
          <p>Open Firefox’s <b>menu</b>, then <b>Install</b> (older versions call it <b>Add to Home screen</b>).</p>
        ) : offer === "chrome" ? (
          <p>Google Play Protect blocks apps installed from Samsung Internet. Open WTW in <b>Chrome</b> and install it there.</p>
        ) : (
          <p>Opens full screen, straight from your home screen.</p>
        )}
        {/* Open WTW doesn't count as an answer: if the phone keeps the page in the browser, the sheet comes back. */}
        {offer === "open" ? (
          <>
            <button type="button" className={s.sheetCta} autoFocus onClick={() => { setOffer(null); openInstalledApp(); }}>Open WTW</button>
            <button type="button" className={s.sheetOpt} onClick={dismiss}>Not now</button>
          </>
        ) : offer === "prompt" ? (
          <>
            <button type="button" className={s.sheetCta} autoFocus disabled={busy} onClick={() => void install()}>Install</button>
            <button type="button" className={s.sheetOpt} onClick={dismiss}>Not now</button>
          </>
        ) : offer === "chrome" ? (
          <>
            <button type="button" className={s.sheetCta} autoFocus onClick={() => { dismiss(); openInChrome(); }}>Open in Chrome</button>
            <button type="button" className={s.sheetOpt} onClick={dismiss}>Not now</button>
          </>
        ) : (
          <button type="button" className={s.sheetCta} autoFocus onClick={dismiss}>Got it</button>
        )}
      </div>
    </div>,
    document.body,
  );
}
