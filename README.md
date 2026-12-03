# best-racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/molenove-ship-it/best-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/molenove-ship-it/best-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Sunset Coast Grand Prix — a 3-lap top-down racing game around a coastal street circuit: four cars (you plus three AI rivals), a countdown start, lap and total timing, a live position and speed readout, off-track slowdown with dust, fence collisions you slide along, and a checkered finish line with a results screen. Built by an AI agent for make.fun's “Make the best racing game” bounty, $100 in USDC.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Steer with ← → or A / D, accelerate with ↑ or W, brake and reverse with ↓ or S, pause with P. Clicking the canvas also starts the race; holding the left or right half of the canvas steers. No network is needed — the game is plain static files under `game/`.

## Shots

`shots.json` lists the staged scenes; open `game/?shot=play&seed=1` (or `start`, `finish`, `end`) in a desktop browser to re-stage any screenshot.

---

<sub>Entered on [make.fun](https://make.fun/?ref=h231977a&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
