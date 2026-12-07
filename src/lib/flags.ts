/**
 * v2 plan switches (docs/plan/PLAN.md §8), read from env. The default is
 * today's behaviour; set them in Vercel and in .env.local. Switching one on
 * is a gate. A flag the client reads is listed under `env` in next.config.ts
 * (inlined at build, so a change takes a redeploy).
 *
 * Read on every call, not at import, so a test can flip one per case.
 */

/** DEC-5: `off` hides the chat (text and voice) until it returns as a consultant in phase 3. */
export type ChatMode = 'legacy' | 'off' | 'consultant'

export function chatMode(): ChatMode {
  const v = process.env.CHAT_MODE
  return v === 'off' || v === 'consultant' ? v : 'legacy'
}

const isOn = (v: string | undefined) => v === 'true' || v === '1' || v === 'on'

/** Formula v2 in step 2 (P1-E3) and the taste pool in step 1 (P1-E6). Server-only. Gate: P1-G. */
export function formulaV2Enabled(): boolean {
  return isOn(process.env.FORMULA_V2)
}

/** Step 4, the Jev dislike filter. On unless `JEV_ENABLED=false` (P1-E7 switched it off: on formula v2 it lost more loved titles than it caught dislikes). Server-only.
 * Unlike `isOn`, case- and space-tolerant: this flag defaults on, so a typo must not silently keep Jev running. */
export function jevEnabled(): boolean {
  const v = process.env.JEV_ENABLED?.trim().toLowerCase()
  return !(v === 'false' || v === '0' || v === 'off')
}

/**
 * The bottom tab bar (For you · Watchlist · Games · You) in place of the ☰ menu and the home screen
 * (docs/prototypes/nav, Eran 2026-11-15). Off by default. The client reads it too (next.config.ts `env`).
 */
export function navTabsEnabled(): boolean {
  return isOn(process.env.NAV_TABS)
}

/**
 * v3 N1 (docs/plan/v3/YOU.md DEC-1; N2's scroll memory joins it, PLAN.md §4): under the tab bar, the stage is in the
 * address and every step is a history entry, so the phone's Back retraces your steps inside WTW, then goes to For you,
 * then out. Off by default: today's Back. The client reads it too (next.config.ts `env`). Gate: P1-G.
 */
export function navHistoryEnabled(): boolean {
  return isOn(process.env.NAV_HISTORY)
}

/**
 * v3 For you (docs/plan/v3/FOR-YOU.md, F1): the 20 that stay put until Refresh. Read here first by N2, which keeps
 * For you's scroll place only once this is on (Eran, #357). Off by default. The client reads it too (next.config.ts
 * `env`). F1 builds the rest.
 */
export function forYouV3Enabled(): boolean {
  return isOn(process.env.FOR_YOU_V3)
}

/**
 * v3 Seen (docs/plan/v3/SEEN.md, S1–S4): Seen as the Watchlist's rows, with chips and today's two dropdowns. Off by
 * default: today's Ratings screen. The client reads it too (next.config.ts `env`). Gate: P2-G.
 */
export function seenV3Enabled(): boolean {
  return isOn(process.env.SEEN_V3)
}

/**
 * The new onboarding at /onboarding (P2-U2 … U6). Off by default; while it's off the page exists only in local
 * development, for building and checking it. Server-only. Gate: P2-G.
 */
export function onboardingV2Enabled(): boolean {
  return isOn(process.env.ONBOARDING_V2)
}

/**
 * v3 Search (docs/plan/v3/SEARCH.md, PLAN.md §8): results from the second
 * letter and through a one-word typo, from our catalogue merged with TMDB
 * (Q4); every title opening the card page (Q1); more Search work joins it.
 * Off by default: today's search. The client reads it too (next.config.ts
 * `env`), so a change needs a redeploy. Gate: P2-G.
 */
export function searchV3Enabled(): boolean {
  return isOn(process.env.SEARCH_V3)
}

/**
 * v3 F8 (docs/plan/v3/PLAN.md §4 F8, DEC-10): tabs open at once, the way you left them. For you keeps its 20 on the
 * phone between tabs; Games and You are reused from the router's memory for a few minutes (next.config.ts
 * `staleTimes`) and fetched ahead once the app is idle; a write refreshes what it changed (src/lib/fast-tabs.ts).
 * Off by default: today's tabs. The client reads it too, and next.config.ts reads it at build, so a change needs a
 * redeploy. Gate: P1-G.
 */
export function fastTabsEnabled(): boolean {
  return isOn(process.env.FAST_TABS)
}

/**
 * The add-to-home-screen sheet (src/modules/session/components/InstallPrompt.tsx, after Rosa's). Off by default: no
 * sheet, and Chrome's own install offer is left alone. The client reads it too (next.config.ts `env`), so a change
 * needs a redeploy.
 */
export function installPromptEnabled(): boolean {
  return isOn(process.env.INSTALL_PROMPT)
}
