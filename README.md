# Sandprints

A daily desert-crossing game for Reddit, built with Devvit Web (React) for the
Reddit Game of the Day hackathon.

Lead a camel caravan across a 9×9 desert before your water runs out. Everyone gets the
same map each day, and everyone leaves footprints for the players who come after.

## How to play

- Tap a glowing tile next to the caravan to walk (swipe and arrow keys work too).
- Start with 12 water. Sand costs 1, dunes cost 2, a well step costs 1.
- Wells give +4 water, but some are dry. You only learn if a well is dry when you step
  on it. Wells are visible from far away, so you choose: detour to a well or go straight.
- You see only the tiles next to you and the ones you have walked. The oasis is always
  visible. Reaching it is a win, even with 0 water left.
- Score: water left, then fewer steps. One attempt per day.

## The community

Every finished run is saved. Later players see where crowds walked (darker sand, faint
prints in the fog), where caravans were lost (bones) and how often each well was dry.
The end screen shows how many players took your route, and one tap posts your result as a
comment with the path hidden behind a spoiler.

Day #1 and every Monday are easy. Friday and Saturday are hard. New day at 00:00 UTC.

## Tech

- React 19, Tailwind 4, Vite for the client (`src/client`)
- Hono on Devvit's serverless Node for the API, with Redis for the community data
  (`src/server`)
- Pure game rules shared by client and server, with unit tests (`src/shared`)
- All art is original SVG drawn in code (`src/client/art.tsx`)

See [CLAUDE.md](CLAUDE.md) for the full design, the Redis keys and the code map.

## Commands

- `npm run dev`: playtest on Reddit (`devvit playtest`)
- `npm run build`: build the client and server
- `npm run test:unit`: run the rules tests
- `npm run test:types`: type-check
- `npm run lint`: lint
- `npm run deploy`: type-check, lint and upload a new version
- `npm run launch`: publish the app for review

Moderators see a "Reset my day" button on the game screen so they can test many times.
