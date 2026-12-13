# 🏮 Lantern Lake — a dawn fishing game

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Orochim25/fishing-game-20261213-acct2/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Orochim25/fishing-game-20261213-acct2/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

Fish a misty mountain lake from a lantern-lit wooden dock, from first
light to firefly dusk. An original, complete fishing game in plain
static files — open `game/index.html` in a desktop browser and play,
no network needed.

## How to play

- **Cast** — hold click / Space to charge the power meter, release to
  cast. Farther water holds rarer fish; the dotted arc shows the landing.
- **Hook** — nibbles tease the bobber; click the instant it plunges.
  A perfect hook pays +25% value.
- **Reel** — hold to reel, ease off when the fish surges. Keep the
  tension marker in the green zone to drain its stamina; red tension
  snaps the line.
- **Bait** — keys 1–4: earthworm, glow grub, silver lure, royal paste.
  Each species has a favourite.
- **Shop & log** — B opens the dockside shop and collection log,
  L the log alone. Rods reach rarer water, lines forgive surges,
  lanterns wake the dusk fish.

## What's in the lake

- 14 original species across common / rare / epic / legendary, each
  with its own shape, colours and pattern — from the Dawn Minnow to
  the golden Sunmirror Carp and the glowing Abyss Lanternfish.
- A living day: dawn, noon, sunset and dusk palettes with a moving
  sun, god rays, glittering water, rain and fog weather, fireflies.
- Fish bite by phase, weather, bait and cast distance; legendaries
  favour dawn and dusk.
- Weight, length and coin value per catch, combo streaks, daily
  quests, a species collection log with best weights, and a shop
  whose gear genuinely changes the cast and the fight.
- Synthesized WebAudio: cast whoosh, splashes, reel clicks, catch
  chimes and a soft ambient pad. Progress saves locally.

## Layout

- `game/index.html` — the page; `game/src/main.js` — game loop, input,
  HUD, shop/log panels; `game/src/lake-art.js` — all canvas painting
  (sky, water, dock, angler, fish); `game/src/fish-data.js` — species,
  baits, gear, quests; `game/src/audio.js` — synthesized sound.
- `main.ts` hands the game in: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`.
- Screenshot scenes: `?shot=reel|cast|shop|legend&seed=N`.
