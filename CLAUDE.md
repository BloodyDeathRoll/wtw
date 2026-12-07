# WTW — What To Watch

WTW is an AI-powered film and TV recommendation engine that builds a continuously evolving viewer fingerprint — modeling affinity for specific directors, writers, and actors, narrative preferences, and taste at a deeper level than any existing platform — to deliver personalized, explainable recommendations that get smarter every time you use it.

**GitHub:** https://github.com/BloodyDeathRoll/wtw.git

## Where the detail lives — read the doc for the area you're touching

| Working on | Read first |
|---|---|
| **Anything — start here.** What's done, what's next, who drives it | `docs/INTEGRATION.md` |
| **v3 work (ready for friends: For you, Seen, Search, You)** — work packages, lanes, gates, the screen sign-off rule; status in GitHub Issues | `docs/plan/v3/PLAN.md` · decisions per part: `docs/plan/v3/*.md` · numbers: `docs/plan/v3/EVIDENCE.md` |
| **v2 work (new formula, first run, chat as consultant)** — work packages, lanes, gates; status in GitHub Issues | `docs/plan/PLAN.md` · numbers: `docs/plan/EVIDENCE.md` |
| `src/types/dna.ts`, `src/modules/dna/`, any cross-module seam | `docs/DNA-CONTRACT.md` |
| Full DNA field reference | `docs/master_dna_schema.json` |
| Git workflow, branching, PRs, merge conflicts | `GITGUIDE.md` |
| "What did each module already ship?" | `docs/SHIPPED.md` (history, not a to-do list) |
| Ideas and loose ends we'll come back to | `docs/BACKLOG.md` |
| Why the app is slow and what to do about it, in order | `docs/speed-plan.md` |
| Watchlist feature · trailer/RecCard · costs · team split | `docs/watchlist-plan.md` · `docs/trailer-reccard-handoff.md` · `docs/future-costs.md` · `docs/team-assignments.md` |

## Ownership — three assignments, one repo

A1 = Session Brain · A2 = Recommendation Engine · A3 = DNA Schema Writer

| Path | Owner | Rule |
|---|---|---|
| `src/types/dna.ts` | Everyone | ⚠️ SHARED CONTRACT — tell all three before changing it; no human approvals needed |
| `src/modules/session/` | A1 | Others do not modify |
| `src/modules/engine/` | A2 | Others do not modify |
| `src/modules/dna/` | A3 | Others do not modify |
| `src/app/` | Shared | Coordinate before touching — one person at a time |
| `src/lib/` | Shared | First person who needs a utility builds it |

Cut a short-lived branch off `main` per task, named by the work (`feat/…`, `fix/…`, `test/…`, `chore/…`) — see `GITGUIDE.md`. The per-assignment `feature/*` branches are merged and retired.

## Standing rules
Each was decided or learned the hard way. **Do not re-litigate from first principles — read the linked doc.**

- **Never overwrite the full DNA schema** — always merge/patch specific fields. (`docs/DNA-CONTRACT.md`)
- **Always increment `metadata.taste_version` + `last_updated` after any DNA write.** (`docs/DNA-CONTRACT.md`)
- **`learning_loop.open_questions` is append-only during a session** — only the DNA Writer resolves them. (`docs/DNA-CONTRACT.md`)
- **Model IDs live only in `src/lib/ai-models.ts`** — never hardcode one in a module.
- **Groq gpt-oss/qwen are reasoning models and break `generateObject`** (empty `content`). Non-reasoning structured output and embeddings run on Gemini (`gemini-3.1-flash-lite`, `gemini-embedding-001`) since 2026-11-26: Mistral's Free mode dropped API access (402 on any key). Gemini Flash (not Flash-Lite) free is ~20 req/**day**. (`docs/INTEGRATION.md` §0)
- **Never commit `.env.local`.**

## Bugs: "bug: …" means file it
When a teammate says **"bug: …"**, "this is a bug", or pastes a friend's feedback note and calls it a bug, file it as a GitHub issue on `BloodyDeathRoll/wtw`. Don't fix it in the same breath unless asked. Agreed by the team on 2026-12-02.

1. **Check it isn't by design first.** Compare it with the key product decisions below, `docs/plan/` and the issue that shipped the behaviour. If it matches a decision, still file it, but label it `by-design?` and quote where it was decided. **Only Eran closes a report as by design**, or turns it into a design change.
2. **Write it in the Bug form's four parts:** what happened · what should happen · where (screen, steps) · phone and browser. Use the reporter's words, and attach a screenshot if there is one. **No names, emails or other personal details:** the repo is public.
3. **Labels:** `bug` plus one severity:
   - `blocks-use`: can't sign in, a screen won't load, data lost. Fixed the same day.
   - `wrong`: something shows or does the wrong thing. Fixed this week.
   - `polish`: looks off or reads awkwardly. Fixed in a batch.
   
   Add `ui-signoff` when the fix will change what users see or read: Eran approves the JPEGs before it merges.
4. **Owner (assignee + `A1`/`A2`/`A3`), by where the bug shows up first:**
   - Shahar (`BloodyDeathRoll`, A1): every screen except For you (Watchlist, Seen, Search, You, sign-in, the tab bar).
   - Alon (`booster212`, A2): what the app picks and says (which titles show up, the Why text, match %) and the servers (limits, crons, emails).
   - Eran (`eran-manor`, A3): how For you looks and works, onboarding, and the taste profile.
   
   One owner per bug; they pull the other in if the cause is on the other side.
5. **Reply in two lines:** the issue link, its severity and its owner. A fix's PR says `Fixes #N`, so the bug closes when it merges.

Eran's coordinator chat reviews every new bug in its check-ins and adds it to the board (WTW v3, `eran-manor/projects/1`).

## Do not touch
These decisions are made. Do not refactor, rename, or redesign without team agreement.
- `src/types/dna.ts` field names and types
- The 3-branch structure
- The Supabase + pgvector + Upstash Redis stack
- The Vercel AI SDK as the orchestration layer (do not swap in LangChain)
- TMDB as the primary content metadata source

## Key product decisions (do not re-debate these)
- **No forms, no surveys** — onboarding and sessions are conversational or played (the taste games at `/play`); never a questionnaire
- **Dual rating track** — quick 1–5 flip (high volume) AND deep 12-dimension survey (opt-in, low volume)
- **Stretch picks** — 1 in every 20 recommendations is intentionally outside the fingerprint. Suppressed until 15 signals exist.
- **Anti-recommendation** — stretch pick accept/reject is itself a fingerprint signal
- **Creative lineage graph** — system models director/writer influence chains, not just direct crew matches
- **Regret signal** — 48hr post-watch prompt: glad / neutral / regret. Separate fingerprint dimension.
- **Co-watch room** — 4-digit room code (not Bluetooth), real-time fingerprint intersection
- **Explainability** — every recommendation has a "Why this?" button with positive AND negative signals
- **PWA first** — no native app at MVP
- **Temporal decay** — ratings older than 18 months weighted at 50%
- **Fingerprint versioning** — last 5 snapshots stored for rollback and explanation

## Tech stack
| Layer | Technology |
|---|---|
| Framework | Next.js 16, App Router, TypeScript (builds with `--webpack` for next-pwa) |
| UI | Tailwind CSS + shadcn/ui + Radix UI |
| Motion | Framer Motion |
| PWA | next-pwa |
| Auth | Supabase Auth (email + Google OAuth) |
| Database | Supabase — Postgres + pgvector extension |
| Cache | Upstash Redis (free tier) |
| AI Orchestration | Vercel AI SDK |
| LLM — speed (text) | Groq / `openai/gpt-oss-120b` (free tier) |
| LLM — voice (audio↔audio) | Gemini Live 2.5 Flash (native audio-to-audio) |
| LLM — structured + embeddings | Gemini 3.1 Flash-Lite + gemini-embedding-001 (free tier) |
| Content metadata | TMDB API (free) |
| Ratings supplement | OMDB API (free tier) |

## Environment
`.env.local`, never committed. `CRON_SECRET` is shared across all three team members.
```
NEXT_PUBLIC_SUPABASE_URL=          GROQ_API_KEY=            TMDB_API_KEY=
NEXT_PUBLIC_SUPABASE_ANON_KEY=     GEMINI_API_KEY=          OMDB_API_KEY=
SUPABASE_SERVICE_ROLE_KEY=         CRON_SECRET=
UPSTASH_REDIS_REST_URL=            UPSTASH_REDIS_REST_TOKEN=
GEMINI_BATCH_API_KEY=    # optional — enrichment scripts only; falls back to GEMINI_API_KEY
TYPESAFE_API_KEY=        # Jev — engine step 4 filter; when it fails the batch is served in score order and the devs are told
JEV_ENABLED=false        # skips step 4 (Jev) entirely; set in Vercel since P1-E7. Unset = on
NAV_HISTORY=             # v3 N1: Back retraces your steps (needs NAV_TABS; client-side, redeploy to change). Unset = off; on at P1-G
RESEND_API_KEY=          # v3 Y2: "Send us feedback" emails (Resend, sending access only). Unset = the feedback row is hidden
FEEDBACK_TO=             # v3 Y2: the team's feedback inbox (YOU.md DEC-5)
NEXT_PUBLIC_GA_ID=       # GA4 measurement id (G-…); unset = no analytics. Baked in at build: redeploy to change
INSTALL_PROMPT=          # the add-to-home-screen sheet (src/modules/session/install.ts). Unset = off; client-side, redeploy to change
```

## Commands
```bash
npm install            # first time
npm run dev            # dev server
npm run type-check     # must be clean before a PR
git pull origin main   # sync before starting
```

## Doc precedence
CLAUDE.md and `src/types/dna.ts` are authoritative. The area docs above are current spec. `docs/SHIPPED.md` is history. **When docs disagree, stop and reconcile before implementing.**

At the end of every session, update `docs/INTEGRATION.md` — tick off what landed, note what you found.
