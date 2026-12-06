# Sandprints

Sandprints is a daily game on Reddit. You lead a camel caravan through a big desert.
Your goal is to find a hidden oasis before your water runs out.

Everyone gets the same desert on the same day. Every player leaves footprints. The next
players can see where the crowd walked, where caravans were lost, and which wells were dry.

It was made for the Reddit Game of the Day hackathon with Devvit Web.

## How to play

1. Tap a glowing tile next to your caravan to walk. You can also swipe or use the arrow keys.
2. You have a guide and 3 camels. You start with 24 water. Each camel carries 8.
3. Walking on sand costs 1 water. Walking on a dune costs 2 water.
4. There is no map. You only see the tiles close to where you walked.
5. The oasis is hidden. It shows up when you are 2 tiles away.
6. Listen to your guide. The guide tells you how close the oasis is:
   - "The air is dry and burning..." means you are far.
   - "I smell humidity..." means you are closer.
   - "I hear birds!" means you are very close.
7. Wells glow in the dark. A well gives you 4 water. But some wells are dry, and you only
   find out when you step on them. Do you walk to a well, or go straight?
8. If you reach the oasis, you win. This is true even if you have 0 water left.
9. If your water reaches 0 anywhere else, your caravan is lost.

Your score is the water you have left. If two players have the same water, the one with
fewer steps is better. You get one try each day.

## What you can meet in the desert

These things are hidden in the sand. They are the same for every player.

- **Desert thieves:** pay 3 water, or run. If you run, you have a 50% chance to escape.
  If you fail, they take 5 water.
- **Sandstorm:** it blows your caravan 2 tiles away and erases your footprints.
- **Nomad tent:** drink tea to get 2 water and a hint about where the oasis is.
- **Mirage:** a fake oasis that glows. You find out it is fake when you arrive.
- **Scorpion:** you lose one camel. Now you can carry less water.
- **Ancient ruins:** you find an old manuscript. For 10 steps, a compass shows the way to the
  oasis.

## The community

- Every finished journey is saved.
- You see darker sand where many players walked. You see bones where caravans were lost.
  Every well shows how often it was dry.
- At the thieves and the tents, you see what other players chose.
- After your journey, you can leave one sign for the next players. You choose from four
  messages: "Thieves here!", "Good well", "Oasis this way" and "Danger!".
- The end screen shows how many players took the same path as you.
- One tap posts your result as a comment. Your path is hidden behind a spoiler.

## Easy days and hard days

A new desert starts every day at 00:00 UTC. Day #1 and every Monday are easy. Friday and
Saturday are hard. All other days are normal.

## For developers

The game uses React, Tailwind and Vite for the screens, and Hono with Redis on the server.
The game rules are in one shared file with unit tests. All pictures are drawn as SVG in
code. See [CLAUDE.md](CLAUDE.md) for the full design.

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Play the app live on Reddit (`devvit playtest`)     |
| `npm run build`      | Build the app                                       |
| `npm run test:unit`  | Run the unit tests                                  |
| `npm run test:types` | Check the types                                     |
| `npm run lint`       | Check the code style                                |
| `npm run deploy`     | Check the code, then upload a new version to Reddit |
| `npm run launch`     | Upload and publish the app for review               |

## Moderators

- A new post is made every day at 00:00 UTC.
- To make a post by hand, open the subreddit menu and choose "Create a new post".
- On the game screen, moderators see a "Reset my day" button. Use it to test many times.
