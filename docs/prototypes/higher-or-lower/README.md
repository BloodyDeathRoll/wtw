# Higher or Lower: 15 levels and a streak you can't miss

Proposed 2026-12-05, built 2026-12-06 (Eran picked option A, the trail). The mock-ups in this folder are made by `make-mocks.py`. Option B (`b1`, `b2`) was not chosen.

## The ladder

| # | Level | Question | In a row | Closest two numbers allowed |
|---|---|---|---|---|
| 1 | Famous films | Rating | 5 | 1.0 |
| 2 | Which came first? | Year | 5 | 10 years |
| 3 | Which is longer? | Running time | 6 | 25 min |
| 4 | Box office | Box office | 6 | one made 2.2× the other |
| 5 | The 80s | Rating | 6 | 0.7 |
| 6 | The 90s | Box office | 7 | 2.2× |
| 7 | Horror | Rating | 7 | 0.6 |
| 8 | Animation | Year | 7 | 6 years |
| 9 | Series | Episodes | 7 | 2.2× |
| 10 | Superheroes | Box office | 8 | 1.9× |
| 11 | Famous directors | Rating | 8 | 0.5 |
| 12 | The 2000s | Running time | 8 | 15 min |
| 13 | Sci-fi | Year | 8 | 3 years |
| 14 | Deep cuts | Rating | 9 | 0.3 |
| 15 | The finale (movies, no theme) | Rating | 10 | 0.3 |

Box office pairs are always films released within 10 years of each other (the numbers aren't adjusted for inflation). The gaps on levels 4, 6, 9, 10, 11 and 12 were widened in the build so the levels get steadily harder (see Difficulty).

## What's built (src/app/play)

- `lib/hilo.ts`: the levels, the pick, how numbers read (★ 8.5 · 1999 · 2h 49m · $1.2B · 62 episodes) and each mode's question.
- `data/higher-or-lower.json`: the titles, built by `npm run build-higher-or-lower` (`scripts/build-higher-or-lower.mts`). It loads the first time the game starts (about 130KB).
- The play screen (`components/gameplay.tsx`): the trail, the short question, and the count in the answer label ("✓ Right · 4 in a row").
- The intro (`components/games.tsx`): the level's own question as the headline, the three rules, and three rows of the level list ("7 more levels, up to the finale").

## Rules

- **The next title is higher or lower 50/50.** A coin picks the side, then a title on that side. The pick also prefers titles with room on both sides, so the following question can go either way. Without that, at the top of the scale there's nothing higher, and a player who knows no films can tell.
- **Pool:** the live catalogue (read-only). English titles need 1,000+ TMDB votes (other languages 3,000+). Feature films only (60+ minutes), no documentaries, reality, talk, news or TV movies. Level 1 needs 8,000+ votes, the finale 3,000+, and deep cuts under 4,000. Box office is TMDB's worldwide figure, $10M+ only. Superheroes are films TMDB tags superhero, Marvel Cinematic Universe or DC Extended Universe. Series excludes animation, so there are no 1,000-episode cartoons.
- **Up to 220 titles a level.** Level 1 gets its best-known; the other levels get a fixed sample of everyone who qualifies. A title can sit in several levels. **Never twice**, across all 15 levels (Eran's rule).
- **The level line** reads "LEVEL 10 · Superheroes · Box office". With "· 8 in a row" on the end it wrapped on a 375px phone. The goal is in the trail's last slot and in the intro's list instead.
- **Long titles on a small phone:** the names drop to 14px, then both posters shrink together to fit (96px at the smallest). The size is measured once per pair, so it doesn't jump between the question and the answer.

## Difficulty (simulated on the built data, 2,000 runs a level)

A "fan" knows each number roughly. A "blind" player knows no films and guesses from the shown number alone.

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Fan clears | 82% | 84% | 73% | 63% | 68% | 56% | 57% | 57% | 44% | 45% | 42% | 34% | 33% | 22% | 18% |
| Blind clears | 12% | 6% | 2% | 2% | 2% | 1% | 1% | 1% | 1% | 0.3% | 0.4% | 0.2% | 0.5% | 0.1% | 0% |

No run hit a dead end (every level always had a fair next title).
