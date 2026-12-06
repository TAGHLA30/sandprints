# Sandprints

Daily desert-crossing game for Reddit (Devvit Web, React template), built for the
Reddit Game of the Day hackathon (deadline Dec 8 2026, 6 PM PST). Keep scope small
and polished. Read [AGENTS.md](AGENTS.md) for platform rules and code style
(type aliases, named exports, never cast types, `navigateTo`/`showToast` instead of
browser APIs).

## Game design (v2: exploration adventure; v1 classic is the git tag `v1-classic`)

The player feels lost in a big desert. Built in 4 parts, one commit each:
**Part 1 exploration (done)**, **Part 2 encounters (done)**, **Part 3 camels as lives (done)**, **Part 4
community encounter stats and travelers' signs (done)**.

- One 15×15 desert per UTC day, the same for every player. Day #1 = 2026-12-06 UTC
  (`getDayNumber` in `src/shared/api.ts`). Tiles are always square.
- The player is a camel caravan: a guide and 3 camels. It starts on a random tile that
  looks like plain sand. The start and the oasis are never shown on a map.
- The camera follows the caravan; the window shows about 7×9 tiles on a phone (more on
  desktop). No minimap. You see the terrain within 1 tile (8 neighbours) of every tile you
  have walked, and you remember it. The rest is a night-sky fog with golden stars and a
  faint grid. **Only wells glow from far away in the fog** (a small glowing palm and
  well). The oasis shows up only when you are 2 tiles away.
- **Hot/cold hints** (`hintFor`, `HINT_TEXT` in `src/shared/puzzle.ts`): after each step
  the guide says it in a speech bubble, by straight-line distance to the oasis: far (>9)
  "The air is dry and burning...", near (5-9) "I smell humidity...", close (<=4) "I hear
  birds!".
- **Encounters** (Part 2): hidden on the map, the same for every player each day
  (`withEncounters` in `src/shared/puzzle.ts`). Easy day: 2 thieves, 1 storm, 2 tents, 1
  mirage, 1 scorpion, 1 ruins; normal 3/2/2/1/2/1; hard 4/2/1/2/2/1. They sit on sand or dunes, 4+ tiles from the start,
  3+ from the oasis, 3+ apart, mostly near the cheapest route. Every map keeps a route that
  meets none of them and still costs at most `avoidCostLimit` (max cost + 1). Thieves,
  storms and scorpions look like plain sand until met; tents and ruins show when seen; **mirages glow from afar**
  like a lake (the real oasis never glows) and look like the oasis when seen.
  - Thieves: a card with "Pay 3 water" (not allowed with 3 or less) or "Run" (50% escape,
    50% they take 5 water; the roll is stable per player, like wells). Water 0 = death.
  - Sandstorm (irifi): no choice. Pushes the caravan 2 tiles, the same way for everyone
    (`stormDirection`), free of charge. Erases your footprints so far (`run.erased`): no
    hoof marks, and they do not count for the community.
  - Nomad tent: "Drink atay (tea)" gives +2 water and the compass direction of the oasis
    (`run.nomad`, shown as a compass chip), or "Keep walking".
  - **Scorpion** (Part 3): no choice. You lose one camel: `run.camels` drops, max water =
    camels * 8 drops, and any water above the new max is lost with the camel. Wells then
    fill only up to the smaller max. No camels left = the caravan dies. The top bar shows
    the camels as 3 icons (lost ones dim) and the water bar is scaled to the full caravan,
    with a hatched part for lost capacity.
  - **Ancient ruins** (Part 3): no choice. A Chinguetti manuscript (`run.manuscript` = steps
    left) shows the exact direction to the oasis for **10 steps** (`MANUSCRIPT_STEPS`), then
    it fades: a compass in the top bar that turns as you walk, gets fainter in the last
    steps and shows the steps left (`bearingDegrees`, sent as `manuscript.bearing` and
    `manuscript.stepsLeft`). Storm pushes do not use up steps.
  - Mirage: arriving shows it was fake (dry cracked ground). No win, no extra cost.
  - While a choice card is open (`run.pending`) the caravan cannot move. Settle it with
    `POST /api/choose` (`applyChoice`). Met encounters are in `run.done`.
- Water: each camel carries 8, so max water = camels * 8 (24 now). A sand step costs 1, a
  dune step costs 2, a well step costs 1.
- Wells give +4 (up to the max) the first time you step on one. Each well has a daily dry
  chance (20-60%), rolled once per player from (day, user, well). A restart cannot reroll
  it, and you only learn the result when you step on the well.
- Order of a move: pay the step, drink from a fresh live well, then check for a win or
  death. **Reaching the oasis is a win even when water hits 0.** Water 0 anywhere else
  means the caravan dies.
- Score = water left, then fewer steps. Each player gets one attempt per day.
- **Difficulty by day** (`tierForDay`, `TIER_RULES`, `rulesForDay`). **Day #1 and every
  Monday are easy**; Friday and Saturday are hard; the other days are normal. A margin of
  spare water on paper is not enough: with a hidden oasis a player wanders, so the tiers
  were tuned with simulated players (`src/shared/bots.sim.ts`, checked by
  `difficulty.test.ts`). The start-to-oasis distance, in a random direction:
  easy 6-8 tiles (oasis at least 2 from every edge), normal 9-11, hard 11-13. Win rates of
  the simulated players (clever / careless): easy about 93-99% / 57%, normal 71-79% / 33%,
  hard 63-65% / 23%. **Day #1 is the tutorial**: 6-7 tiles, at least 3 from the edges (clever
  players win 100%, careless about 60%). The cheapest crossing that ignores wells costs at
  most 11 / 13 / 16 of the 24 water. Each map has 9-10 wells, at least 3 within 3 tiles of
  the cheapest route. Tests check 2 years of days. Do not make days harder without running
  `npm run test:unit` (the difficulty tests fail if the win rates drop).
- **Oasis sight:** the oasis appears when the caravan has been within 2 tiles of it
  (`OASIS_SIGHT`), and stays on the map. If a caravan dies 1 or 2 steps from the oasis, the
  end sheet says "So close! The oasis was only X steps away" (`closeCallSteps`).

## Community hook (the most important part)

- Every finished run is saved in Redis: how many players walked each tile, the tile
  where each death happened, well visits and dry results, and route counts.
- The next players see this on the map. Darker sand means more footprints, and the
  footprints show through the fog so players can follow the crowd. A bone marks a death
  tile. Every well shows "% dry" from earlier players (even in the fog).
- **Encounter stats** (Part 4): every choice at thieves and tents is counted per day
  (`run.choices`, `choiceOps`, hash `enc`). The choice card shows what earlier travelers did:
  "62% paid the thieves", "75% of runners escaped", "N travelers today", or "You are the
  first to meet them today". A moderator reset takes the player's choices back.
- **Travelers' signs** (Part 4): after a finished run the player can leave ONE sign, from 4
  preset messages only (`SIGN_TEXT`): "Thieves here!", "Good well", "Oasis this way",
  "Danger!". The server picks the tile from what happened in the run (`signTile`): where
  you met thieves; the last live well you drank from; 6 steps before the end of a winning
  run (the sign shows an arrow towards the oasis); where you died, or where a scorpion or
  sandstorm hit. A message with no reason in your run is not offered. Signs are counted per
  tile and kind (hash `signs`, shown as a number if several travelers left the same one)
  and are visible on tiles you have seen or within 3 tiles of the caravan. The words show
  when you are next to a sign. `POST /api/sign`; a moderator reset removes your sign.
- Route = the wells you visited, in order ("B-D"), or "direct". The end screen shows
  "Only X% of players took your path".

## Screens

- **Splash** (`src/client/splash.tsx`, the inline feed preview, kept light): a sunset
  with a caravan of silhouettes walking on the dunes, "Day #N", the number of players
  who crossed today, and a "Start today's journey" button.
- **Game** (`src/client/game.tsx`): mobile-first and fits the viewport with no
  scrolling. The top bar shows the day (with date), a big water bar with a water-skin
  icon, and steps. Below it is the scrolling board (`board.tsx`, `camera.ts`). Tapping a
  glowing tile next to the caravan moves it (swipe and arrow keys also work). On short
  landscape screens the info sits beside the board.
- **Post title:** "Sandprints · Day #N (Mon DD)", e.g. "Sandprints · Day #12 (Dec 17)".
- **End sheet** (a bottom sheet over the board, can be collapsed): result, the path as
  colored squares (sand, dune, well, dry well, oasis), "Only X% of players took your
  path", a big green "Post my journey" button (one tap posts the comment as the user),
  a blue "Copy my result" button and a "Join the community" card whose orange button opens
  the subreddit page (`navigateTo`), where the player uses Reddit's own Join button.
- **Comment text** (`shareText`, built on the server): the score is open, the path
  squares and the route % are hidden behind Reddit spoilers (`>!...!<`):
  `🐪 Sandprints · Day #12 (Dec 17)` / `💧5 left · 14 steps` / `>!🟨🟨🟧🟦🟩!<`.
  Squares: 🟨 sand, 🟧 dune, 🟦 well, 🟫 dry well, 🟩 oasis.
- Buttons are big, thick and colorful (green = post, blue = copy, orange = open the community).
- Moderators see a "Reset my day" button for testing. The server checks mod status.
- Style: one warm flat illustration style, original SVG only (no emojis in the UI;
  the shareable result text may still use emojis). Palette: night `#0f1a3a`, sand
  `#e9c48a`, dune `#d98b4a`, orange `#e0662b`. Reference images are in `design-refs/`
  (git-ignored) and are inspiration only: flat dunes, a top-down oasis, golden stars
  on a night sky, Chinguetti stone tower, sunset caravan.
- Art: `src/client/art.tsx` (icons, tiles, caravan sprites), `board.tsx` (the SVG board
  with fog, glowing reachable tiles and the caravan), `backdrop.tsx` (page background).
  Tiles are 100×100 SVG units; the whole world is one SVG group that slides under the
  window. The caravan is a guide
  plus 3 camels that follow the path tile by tile (CSS transitions + walk animation).
- Onboarding: glowing/pulsing reachable tiles, an animated hand with "Tap to walk" at
  step 0, and a one-time "Find the oasis before your water runs out" card
  (remembered in localStorage).

## Code map

- `src/shared/puzzle.ts`: pure rules, including the seeded PRNG, `generateMap`,
  `applyMove`, `visibleTiles`, `isWellDryFor`, `routeSignature` and `resultLine`.
  The tests are in `puzzle.test.ts` (`npm run test:unit`).
- `src/shared/bots.sim.ts` + `difficulty.test.ts`: simulated players that measure how hard
  each kind of day really is.
- `src/shared/api.ts`: request and response types shared by client and server.
- `src/server/routes/api.ts`: all `/api/*` routes (`/game`, `/move`, `/choose`, `/sign`, `/reset`, `/comment`, `/splash`). The server is authoritative:
  it owns the map and each run, and the client never receives hidden tiles.
- `src/server/core/post.ts`: creates the daily post "Sandprints #N".

## Redis keys (`d` = day number; all keys start with `s7:`, bump it when rules change)

| Key                  | Type                                                                                      | Meaning                                        |
| -------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `d:{d}:run:{userId}` | string (JSON `Run`)                                                                       | the player's run today                         |
| `d:{d}:steps`        | hash tile → count                                                                         | players who walked each tile (once per player) |
| `d:{d}:deaths`       | hash tile → count                                                                         | where caravans died                            |
| `d:{d}:wells`        | hash `{tile}:visits` / `{tile}:dry` → count                                               | well discoveries                               |
| `d:{d}:routes`       | hash route → count                                                                        | finished runs per route                        |
| `d:{d}:stats`        | hash `finished` / `crossed` / `died` → count                                              | totals (splash shows `crossed`)                |
| `d:{d}:enc`          | hash `thieves:pay` / `thieves:run` / `thieves:escaped` / `tent:tea` / `tent:skip` → count | choices at encounters                          |
| `d:{d}:signs`        | hash `{tile}:{kind}` → count                                                              | travelers' signs                               |
| `d:{d}:signed`       | hash userId → kind                                                                        | one sign per player                            |
| `d:{d}:commented`    | hash userId → 1                                                                           | at most one result comment per player          |
| `post:{postId}:day`  | string                                                                                    | which day a post plays                         |

## Permissions and privacy

The game asks the player's browser for nothing. The client only calls its own relative
`/api/...` routes (no outside domains, no local addresses, no sockets); the one device
feature is "Copy my result", which writes to the clipboard when the player taps it. The app
needs only one Reddit permission: posting the result comment as the user (`SUBMIT_COMMENT`).
A Firefox popup saying "www.reddit.com wants to access other apps and services on this
device" comes from Reddit's own page and the playtest tools, not from the game.

## Workflow

Build in checkpoints. After each one, run `npm run test:unit`, `npm run test:types`,
`npm run lint` and `npm run build`, then commit. The user tests in r/sandprints_dev
with `npm run dev`. The user's English is A2 level, so write messages in simple English.
