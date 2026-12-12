# Ember Atlas — The Crystal Garden Maze

![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![rank](https://make.fun/badge/best-maze-game-20261212-1200/ayangg88/best-maze-game-20261213-v2/rank.svg)
![reward](https://make.fun/badge/best-maze-game-20261212-1200/ayangg88/best-maze-game-20261213-v2/reward.svg)

A complete desktop browser maze game, built for the
[make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
You are a little ember lost in a crystal garden. The whole maze is in plain
sight — amethyst walls, parchment floors, star shards glinting in the dead
ends — but the glowing EXIT portal stays locked until you find the golden
key, and thorn sprites patrol the corridors.

![Ember Atlas mid-run](screenshots/1-play.jpg)

## How to play

- **WASD / arrow keys** — walk the corridors
- **Click a corridor** — pathfind and walk there (mouse)
- **P** pause · **R** restart · **M** mute · **Enter** start / next level

Find the **golden key**, gather **star shards** and crystal gems, dodge the
**thorn sprites** (three hearts), and reach the **EXIT portal**. Every run is
**timed** and every move is **counted** against **par** — beat par and collect
every shard for a 3-star finish. Your **atlas map fills in as you explore**,
with an explored percentage and progress bar. Five garden levels (19×17 up to 27×21) grow larger
and thornier as you go, then keep cycling at full size.

## Features

- Fully visible, richly drawn maze: gradient crystal walls with shadows and
  highlights, speckled parchment floors, golden walked trail, glowing portal
  with a light beacon and EXIT sign
- Atlas minimap that fills cell by cell as you explore, with player, key,
  shard and exit markers plus a % explored bar
- HUD with level, timer, moves, par, score, shards, key and hearts; quest
  checklist, legend and controls panels
- Seeded procedural mazes (braided loops, treasure in dead ends), BFS
  click-to-walk pathfinding, patrolling thorn-sprite enemies
- Start, pause, win (star rating + run summary) and lose screens
- Synthesized WebAudio sound effects — no audio files
- Static files only, no build step, no network: open `game/index.html`, or
  run `node serve.ts` and visit http://localhost:8080

## Handing it in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real browser renders of the game's deterministic staging
states (`?shot=play|start|deep|win&seed=7`, see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).

Made on [make.fun](https://make.fun) — join with referral code `ye9vf8mj`:
https://make.fun/?ref=ye9vf8mj
