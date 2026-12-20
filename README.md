# Meridian Mail — Alpine Dawn Delivery

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Cihuy378/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Cihuy378/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

The village of Lumenbruck is waiting for its letters, and the coffee is
already on. You fly the little red-and-cream mail plane **MM-07** down an
alpine valley at dawn — snow peaks on both sides, a teal lake below, pine
slopes, woodsmoke over lit windows — threading eight glowing mail rings in
order, then bringing her home onto grass strip 07 by the shore.

![Meridian Mail mid-flight over the lake at dawn](screenshots/1-flight.jpg)

## How to play

1. Press **Enter** or click to start the dawn run.
2. Thread all **8 mail rings** in order. The next ring burns gold with a
   light pillar and an envelope marker; an edge arrow points to it when
   gusts shove you off line. Clipping a hoop still counts, but tears the
   canvas (hull −12%). Missing one costs points — that village gets
   yesterday's news.
3. With the mail aboard, line up on **strip 07**: follow the glidepath
   lamps (two whites, two reds is the sweet descent), cross the threshold
   slow, and touch down gently near the centreline.
4. Your grade stamp — **S** down to **D** — weighs rings, landing quality,
   time, and fuel remaining. Overshoot and you go around, if the tank
   allows.

Watch the valley wind on the HUD, keep her above the stall (the lamp and
the buzzer will tell you), and remember boost drinks fuel. Run the tank dry
and you glide home on hope and altitude.

## Controls

| Input | Action |
| --- | --- |
| `←` `→` or `A` `D` | Roll / turn |
| `↑` `↓` | Pitch (climb / descend) |
| `W` / `S` or mouse wheel | Throttle up / down |
| `Shift` | Boost (thirsty) |
| `Space` | Air brake |
| Mouse move | Steer (roll + pitch) |
| `P` | Pause |
| `M` | Mute |
| `R` | Restart the run |
| `Enter` / click | Start |

## Run it

No build step, no network, no assets — everything is drawn and synthesised
in code (Canvas 2D + WebAudio). Serve the `game/` folder with any static
server, or use the bundled one:

```sh
node serve.ts        # then open http://localhost:8080
```

To reproduce the hand-in dossier locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

- `game/src/world.js` — the valley: sky, sun, peaks, lake, terrain mesh, village
- `game/src/aircraft.js` — the mail plane, drawn as layered vector shapes
- `game/src/mission.js` — rings, runway, glidepath, particles, scoring
- `game/src/hud.js` — HUD band, compass ribbon, instrument panel, cards
- `game/src/audio.js` — synthesised engine, wind, chimes and thuds
- `game/src/main.js` — boot, input, flight model, sortie loop
- `main.ts` — copies `game/` + `screenshots/` to the output and writes `dossier.json`

<sub>Entered on [make.fun](https://make.fun/?ref=j2gtjb1k&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
