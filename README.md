# DERBY LUMPUR TARKAM

[![DERBY LUMPUR TARKAM](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/banakaba619-pecut/derby-lumpur-tarkam/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/banakaba619-pecut/derby-lumpur-tarkam/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)

**A complete 5v5 tarkam football match in the evening rain — pass triangles, a live shape meter, rising shots, and mud that eats your stamina — while the village crowd erupts.**

DESA A meets DESA B in the Tarkam semi-final, on a waterlogged village pitch as the rain comes down at dusk. Five a side, two minutes on the clock, one winner goes to the Tarkam final. The mud slows every sprint, a sliding tackle leaves a trail in the muck, and five clean passes in a row charge a rising shot that bends through the rain.

## How to play

- **Move with WASD or the arrow keys.** You control the home player nearest the ball; the game switches automatically.
- **Pass with X (or click).** Passes go to the teammate in the direction you are moving, aimed at where they will be when the ball arrives. String passes together — the pass-chain boxes fill up.
- **Shape the move.** The ball carrier and the two nearest teammates draw a live passing triangle on the pitch. Three quick one-touch passes through a triangle earn a **+TRIANGLE** bonus and a burst of pace and shooting. The SHAPE meter reads how open your team is.
- **Shoot with Space.** Hold to charge, release to shoot. Five passes without losing the ball light up **RISING SHOT READY!** — release a charged shot and it flies faster with a rising arc.
- **Sprint with Shift, slide tackle with C.** Sprinting drains stamina, and sprinting through mud drains it twice as fast. A sliding tackle leaves a mud trail, can win the ball back, and has a cooldown.
- **Play the full match.** Two minutes, a live clock, a half, and full-time stats: shots, possession, triangles formed, best pass chain, stamina spent. Press Enter to play again.
- **Pause with P or Esc.** The keeper dives; the crowd erupts at every goal, with confetti, a GOOOL! banner, and a REPLAY button.

## The game

- A complete football game, drawn in code: a striped green pitch with full markings (centre circle, penalty boxes, arcs, goalmouths), two goals with nets, two five-a-side teams in contrasting kits with shirt numbers and village names, a readable ball that leaves a trail when it travels fast, a scoreboard that is always on top (teams, score, clock, half), and a match that can end.
- Rain and mud you can feel: slanted rain, ripples in the puddles, fourteen seeded mud patches that slow players and the ball, and slide-tackle trails that fade in the muck.
- A village that watches: a crowd of coloured dots on all four sides, fictional ad boards (WARUNG KOPI MBAK SITI, TOKO KELONTONG, MAKE.FUN CUP, ES TEH MANIS, BAKSO PAK DE), and an Indonesian commentator ticker that calls the game as it happens.
- Teammate and opponent AI: teammates hold their shape and open passing lanes, opponents press in two layers and shoot when they get close, and both keepers track the goal line and dive.
- No network, no outside files: open `game/index.html` in a desktop browser and play. Deterministic screenshot scenes via `?shot=cover|play|end&seed=7`.
- Structured for reading: twenty source files under `game/src/`, one clear task each — `pitch.js`, `pass-chain.js`, `shape-meter.js`, `rising-shot.js`, `mud.js`, `rain.js`, `crowd.js`, `commentary.js`, `stamina.js`, `ai.js`, `match.js`, `render.js`, and more.

## Run it

```sh
# serve the game folder, then open http://localhost:8080
node serve.ts
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
