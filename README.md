# quiet-cast-fishing

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/ghdhdhhake/quiet-cast-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/ghdhdhhake/quiet-cast-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Quiet Cast** — a dawn-to-dusk fishing day on one small lake. Aim your cast, sink the bait to the right depth, wait out the nibbles, strike at the plunge, then play the fish against a line-tension meter. Every catch is weighed, priced and counted in the journal; spend the day's worth on finer bait and better rods, and come back tomorrow at first light.

## How to play

Serve the `game/` folder with any static file server and open it in a desktop browser — it plays fully offline, no build step, no network requests:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

A day runs from dawn (6:00) to dusk (20:00) in about six minutes. The sky, the light and the weather change as it goes, and species feed hardest at their favourite hour.

## Controls

| Action | Input |
| --- | --- |
| Aim the cast | Mouse (or ↑ / ↓) — the dotted arc previews the landing |
| Charge & cast | Hold CLICK or SPACE, release to cast |
| Set bait depth | W / S, or click the depth gauge (shallows / mid / deep) |
| Switch bait | Q / E |
| Hook the fish | CLICK or SPACE the instant the bobber plunges and “!” shows |
| Reel in | Hold CLICK or SPACE; release while the fish surges |
| Shop / journal | B / J (or the top-right buttons) |
| Pause / help / mute | P / H / M, Esc closes panels |

Strike too early on a nibble and the fish bolts. Reel through a surge and the line snaps in the red; let the tension sit at zero and the fish shakes the hook free. The green zone is where you win.

## Features

- **A painted lake, all in code** — gradient sky that follows the hour, sun arc, drifting clouds, birds, pine shore, animated water with sparkle, god rays, lily pads, reeds, a plank dock with bucket, tackle box and a lantern that glows at dusk. No image or audio files anywhere.
- **Ten species** across three depth shelves — bluegill and ember koi in the shallows; trout, bass and pike mid-water; catfish, walleye, golden sturgeon and moon carp in the deep — each with its own colours, pattern, rarity, weight range, fight strength, favourite hours and baits.
- **Real fishing loop** — aim + power-meter cast, depth choice, visible fish shadows circling the bait, nibble telegraphs, a timed hook strike, and a tension-meter reel fight with surges, jumps, slack warnings and line snaps.
- **An economy** — every catch is counted and priced by species and weight; five baits (garden worm to royal dough) and four rods (bamboo to moonlit) in the tackle shop.
- **Catch journal** — discovered species, counts, personal-best weights and lifetime earnings, with silhouettes for the ones still out there.
- **Day cycle** — dawn-to-dusk clock, shifting weather (breeze, overcast, warm drizzle, golden hour) that changes bite rates, an end-of-day summary of what the day was worth, and the next dawn with progress kept.
- **Synthesized sound** — WebAudio birdsong, lapping water, splashes, reel clicks, strain creaks and catch fanfares; M to mute.
- Title screen, pause, help overlay, contextual hints, and progress saved on the device.

## Layout

- `game/index.html` + `game/style.css` — the shell
- `game/src/data.js` — species, baits, rods, weather, catch maths
- `game/src/scene.js` — the painted lake, dock, angler and fish
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/main.js` — game flow, HUD, shop, journal, summary
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the output directory and writes `dossier.json` via `vendor/makefun-game.ts`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
