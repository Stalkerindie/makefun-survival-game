[![Bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200) [![Rank](https://make.fun/badge/best-survival-game-20261130-2200/Stalkerindie/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard) [![Reward](https://make.fun/badge/best-survival-game-20261130-2200/Stalkerindie/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Emberfall Vale

Emberfall Vale is an original offline 2D survival game for desktop Chrome. Gather pinewood and moonberries by day, cook food at a campfire, raise bramble fences, and hold the firelight against gloomhounds when night falls.

## Play

Run the local static server:

```sh
node serve.ts
```

Then open `http://localhost:8080/`. The game itself is static files under `game/` and makes no network requests while playing.

Controls:

- WASD or arrow keys: move
- Mouse: aim
- E: gather pinewood or moonberries
- F: eat food
- C: cook moonberries at a campfire
- B: build mode
- 1 / 2: choose campfire or bramble fence
- R: rotate a fence
- Click or Space: attack, or place a building in build mode

Survival loop: hunger falls over time, starvation drains health, cooked meals restore more hunger and a little health, campfire light holds gloomhounds back, and fences block their path. Each dawn survived makes the next night a little harder.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts` library:

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```
