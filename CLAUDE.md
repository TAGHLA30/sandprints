# Sandprints

Daily desert-crossing game for Reddit (Devvit Web, React template), built for the
Reddit Game of the Day hackathon (deadline Dec 8 2026, 6 PM PST). Keep scope small
and polished. Read [AGENTS.md](AGENTS.md) for platform rules and code style
(type aliases, named exports, never cast types, `navigateTo`/`showToast` instead of
browser APIs).

## Game design

- One 9×9 desert grid per UTC day, the same for every player. Day #1 = 2026-12-06 UTC
  (`getDayNumber` in `src/shared/api.ts`).
- The player is a camel caravan. It starts at the camp ⛺ (bottom row). The goal is the
  oasis 🌴 (top rows), which is always visible.
- Fog of war: you see the terrain of tiles you have visited, the tiles next to the
  camel, the camp and the oasis. A faint 9×9 grid shows in the fog. **All wells are
  visible from afar** (a small glowing palm and well), so players choose between a
  detour to a well and going straight.
- Water starts at 12. A sand step costs 1, a dune step costs 2, and a well step costs 1.
- Wells give +4 the first time you step on one. Each well has a daily dry chance
  (20–80%), rolled once per player from (day, user, well). A restart cannot reroll it,
  and you only learn the result when you step on the well.
- Order of a move: pay the step, drink from a fresh live well, then check for a win or
  death. **Reaching the oasis is a win even when water hits 0.** Water 0 anywhere else
  means the caravan dies.
- Score = water left, then fewer steps. Each player gets one attempt per day.
- Difficulty by day (`tierForDay`, `TIER_RULES` in `src/shared/puzzle.ts`). The cheapest
  crossing that ignores wells costs: easy 8–9 (margin 3+), normal 9–10 (margin 2+), hard
  10–11 (margin 1+, wells help). **Day #1 and every Monday are easy** (most players
  should win). Friday and Saturday are hard. Every map also has at least 2 wells within
  3 tiles of the cheapest route. Tests check 2 years of days. Tiles are always square.

## Community hook (the most important part)

- Every finished run is saved in Redis: how many players walked each tile, the tile
  where each death happened, well visits and dry results, and route counts.
- The next players see this on the map. Darker sand means more footprints, and the
  footprints show through the fog so players can follow the crowd. A bone marks a death
  tile. Every well shows "% dry" from earlier players (even in the fog).
- Route = the wells you visited, in order ("B-D"), or "direct". The end screen shows
  "Only X% of players took your path".

## Screens

- **Splash** (`src/client/splash.tsx`, the inline feed preview, kept light): a sunset
  with a caravan of silhouettes walking on the dunes, "Day #N", the number of players
  who crossed today, and a "Start today's journey" button.
- **Game** (`src/client/game.tsx`): mobile-first and fits the viewport with no
  scrolling. The top bar shows the day (with date), a big water bar with a water-skin
  icon, and steps. Below it is the square board. Tapping a glowing tile next to the
  caravan moves it (swipe and arrow keys also work).
- **Post title:** "Sandprints · Day #N (Mon DD)", e.g. "Sandprints · Day #12 (Dec 17)".
- **End sheet** (a bottom sheet over the board, can be collapsed): result, the path as
  colored squares (sand, dune, well, dry well, oasis), "Only X% of players took your
  path", a big green "Post my journey" button (one tap posts the comment as the user),
  a blue "Copy my result" button and a "Join the community" card with a one-tap join.
- **Comment text** (`shareText`, built on the server): the score is open, the path
  squares and the route % are hidden behind Reddit spoilers (`>!...!<`):
  `🐪 Sandprints · Day #12 (Dec 17)` / `💧5 left · 14 steps` / `>!🟨🟨🟧🟦🟩!<`.
  Squares: 🟨 sand, 🟧 dune, 🟦 well, 🟫 dry well, 🟩 oasis.
- Buttons are big, thick and colorful (green = post, blue = copy, orange = join).
- Moderators see a "Reset my day" button for testing. The server checks mod status.
- Style: one warm flat illustration style, original SVG only (no emojis in the UI;
  the shareable result text may still use emojis). Palette: night `#0f1a3a`, sand
  `#e9c48a`, dune `#d98b4a`, orange `#e0662b`. Reference images are in `design-refs/`
  (git-ignored) and are inspiration only: flat dunes, a top-down oasis, golden stars
  on a night sky, Chinguetti stone tower, sunset caravan.
- Art: `src/client/art.tsx` (icons, tiles, caravan sprites), `board.tsx` (the SVG board
  with fog, glowing reachable tiles and the caravan), `backdrop.tsx` (page background).
  Tiles are 100×100 SVG units. The caravan is a guide
  plus 3 camels that follow the path tile by tile (CSS transitions + walk animation).
- Onboarding: glowing/pulsing reachable tiles, an animated hand with "Tap to walk" at
  step 0, and a one-time "Reach the oasis before your water runs out" card
  (remembered in localStorage).

## Code map

- `src/shared/puzzle.ts`: pure rules, including the seeded PRNG, `generateMap`,
  `applyMove`, `visibleTiles`, `isWellDryFor`, `routeSignature` and `resultLine`.
  The tests are in `puzzle.test.ts` (`npm run test:unit`).
- `src/shared/api.ts`: request and response types shared by client and server.
- `src/server/routes/api.ts`: all `/api/*` routes. The server is authoritative:
  it owns the map and each run, and the client never receives hidden tiles.
- `src/server/core/post.ts`: creates the daily post "Sandprints #N".

## Redis keys (`d` = day number)

| Key                  | Type                                         | Meaning                                        |
| -------------------- | -------------------------------------------- | ---------------------------------------------- |
| `d:{d}:run:{userId}` | string (JSON `Run`)                          | the player's run today                         |
| `d:{d}:steps`        | hash tile → count                            | players who walked each tile (once per player) |
| `d:{d}:deaths`       | hash tile → count                            | where caravans died                            |
| `d:{d}:wells`        | hash `{tile}:visits` / `{tile}:dry` → count  | well discoveries                               |
| `d:{d}:routes`       | hash route → count                           | finished runs per route                        |
| `d:{d}:stats`        | hash `finished` / `crossed` / `died` → count | totals (splash shows `crossed`)                |
| `d:{d}:commented`    | hash userId → 1                              | at most one result comment per player          |
| `post:{postId}:day`  | string                                       | which day a post plays                         |

## Workflow

Build in checkpoints. After each one, run `npm run test:unit`, `npm run test:types`,
`npm run lint` and `npm run build`, then commit. The user tests in r/sandprints_dev
with `npm run dev`. The user's English is A2 level, so write messages in simple English.
