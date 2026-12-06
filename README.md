# Sandprints

A daily desert-crossing game for Reddit, built with Devvit Web (React) for the
Reddit Game of the Day hackathon.

You are lost in a 15×15 desert with a guide and 3 camels. Find the hidden oasis before your
water runs out. Everyone gets the same desert each day, and everyone leaves footprints for
the players who come after.

## How to play

- Tap a glowing tile next to the caravan to walk (swipe and arrow keys work too). The camera
  follows the caravan. There is no map: you only see the tiles near where you have walked.
- You start with 24 water (each camel carries 8). Sand costs 1, dunes cost 2.
- The oasis is hidden until you are 2 tiles away. Your guide gives hints: "The air is dry and
  burning..." (far), "I smell humidity..." (closer), "I hear birds!" (very close).
- Only wells glow from far away. A well gives +4 water, but some are dry, and you only learn
  that when you step on it: detour to a well or go straight?
- Hidden in the sand: desert thieves (pay 3 water or run), sandstorms (they blow you 2 tiles
  and erase your footprints), nomad tents (tea gives water and a hint), mirages (a fake
  oasis that glows), scorpions (you lose a camel, so you carry less water) and ancient ruins
  (a manuscript shows the exact way to the oasis for 10 steps).
- Reaching the oasis is a win, even with 0 water left. Score: water left, then fewer steps.
  One attempt per day.

## The community

Every finished run is saved. Later players see where crowds walked (darker sand, faint
prints in the fog), where caravans were lost (bones) and how often each well was dry.
At thieves and tents you see what earlier travelers chose. After your journey you can leave one
sign (from four preset messages) for the players who come after you. The end screen shows how
many players took your route, and one tap posts your result as a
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
