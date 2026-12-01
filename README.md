# Embervale — Last Light of the Hollow

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/sidodadi-dev/embervale-last-light/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/sidodadi-dev/embervale-last-light/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A 2D survival game for the [make.fun bounty "Make the best survival game"](https://make.fun/bounty/best-survival-game-20261130-2200).

Rin keeps the last lantern in the valley of Embervale. By day she gathers
wood, stone and berries. Before dusk she builds a campfire, raises palisades
and sets spike traps — then she survives the night, when the Gloamings come
for the light. Survive three nights to see the dawn.

## Play

Serve `game/` with any static server and open `index.html` in desktop Chrome.
No network requests, no build step — plain HTML, CSS and canvas JavaScript.

```
node serve.ts        # serves game/ at http://localhost:8080 (dev convenience)
```

- **WASD / arrows** — move
- **Click** — gather a tree, rock or berry bush in reach; swing the lantern at a Gloaming
- **E** — gather what is nearest
- **Q** — eat a berry (+hunger, +a little health)
- **1 / 2 / 3** — pick Campfire, Palisade or Spike Trap, then click to build it
- **P** — pause · **M** — mute · **R** — restart after the end

## The survival loop

- **Day (75 s):** gather. Trees give wood, rocks give stone, bushes give
  berries. Hunger falls all the time, faster at night.
- **Dusk:** the light fades and the first Gloamings stir. Get to your fire.
- **Night (45 s):** Gloamings drift toward Rin. Campfire light burns and
  slows them, palisades block them, spike traps wound them, and a lantern
  swing knocks them back. Standing near a fire slowly mends Rin.
- **Dawn:** a few new bushes and trees grow back, and the next night brings
  more Gloamings. Survive three nights to win.

Every build costs something real: a campfire eats the wood and stone that
could have been two palisades, and every berry eaten is a berry not saved
for a hungry night. That trade-off is the game.

## Structure

- `game/src/config.js` — tuning, recipes, palette
- `game/src/random.js` — seeded RNG and value noise for the valley
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — the valley, its clock, its day and night
- `game/src/entities.js` — Rin, gathering, and the Gloamings
- `game/src/crafting.js` — recipes, costs and build placement
- `game/src/render.js` — the valley, the night, and the HUD
- `game/src/stage.js` — staged screenshot scenes (real game states)
- `game/src/main.js` — the game loop
- `serve.ts` — a tiny static server for local play (`node serve.ts`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

`1-cover.png` is the cover: dusk on day 2, Rin by her campfire with
palisades and spike traps, Gloamings closing in, health and hunger bars,
inventory and build hotbar all on screen. `2-day.png` shows the morning
gather, `3-night.png` the night defence, and `4-dawn.png` the victory
morning after three nights survived.

## License

MIT — see [LICENSE](LICENSE).
