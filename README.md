# RUNTUH! — Junkyard Physics Sandbox

[![Physics Sandbox](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/trimokunn-collab/physics-sandbox-01/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/trimokunn-collab/physics-sandbox-01/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox set in a scrapyard at dusk. Build contraptions from
steel beams, wood planks, crates, wheels, ropes, balloons and wrecking balls
on the junkyard lot — then knock things down. A golden star sits on a
pedestal: knock it off for +100. Roll barrels into the basket for +50.

## How it plays

- **Build mode** pauses the world so parts land exactly where you aim them.
  Drag beams, planks and ropes to set their length; click to drop crates,
  balls, wheels, balloons, wrecking balls and barrels.
- **Play mode** runs the simulation: joints snap under strain, towers rack
  and fall, wheels roll, balloons haul crates into the sky.
- **Bomb** blows a hole in anything. **Eraser** removes a part.
  **Move** grabs a part and throws it.
- The game opens on a pre-built scene: a crate tower, a beam bridge with a
  cart mid-crossing, a wrecking ball already swinging, a rope swing and a
  balloon hauling a crate.

## Controls

| Key | Action |
| --- | --- |
| 1–0, B, E | Pick a tool (Move, Beam, Plank, Crate, Ball, Wheel, Rope, Balloon, Wrecking, Barrel, Bomb, Eraser) |
| Space | Play / pause (Build mode) |
| R | Reset to the demo scene |
| C | Clear everything you built |
| M | Mute sound |

Mouse: drag to place beams, planks and ropes; click to drop parts; drag a
part in Play mode to throw it. Parts snap to a 20 px grid with a ghost
preview before you place them.

## Under the hood

A hand-written verlet engine (`game/src/physics.js`): point masses, distance
constraints that snap past a strain threshold, circle collisions, static
boxes and rails, and a bomb that kicks points away from its centre. No
external engine, no vendored library — every line is written for this game.
Sounds are tiny generated WebAudio blips, no audio files. The game loads
nothing over the network: every file it needs lives under `game/`.

## Files

- `game/index.html` — page shell: header, toolbar, canvas, hints
- `game/src/main.js` — boot, game loop, modes, mouse, screenshot staging
- `game/src/physics.js` — the verlet engine
- `game/src/parts.js` — part factory (beam, plank, crate, ball, wheel, rope, balloon, wrecking ball, barrel, star, cart, suspension deck)
- `game/src/world.js` — the lot, its statics, goals and score
- `game/src/demo.js` — the pre-built opening scene
- `game/src/input.js` — mouse, touch and keyboard
- `game/src/render.js` — canvas drawing, particles, shake, banners
- `game/src/audio.js` — generated WebAudio sounds
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)

## Play it

```sh
node serve.ts   # or: python3 -m http.server --directory game 8080
```

Then open http://localhost:8080 in a desktop browser. Screenshots are
staged deterministically: `shots.json` lists each shot's URL query
(`?shot=cover&seed=1`, …), so the same scene renders the same way twice.

Made for the [best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) bounty on make.fun.
