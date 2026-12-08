# Kickoff Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Myvemom/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Myvemom/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A five-a-side football game for make.fun's [“Make the best soccer game”](https://make.fun/bounty/best-soccer-game-20261207-1600) bounty (slug `best-soccer-game-20261207-1600`). Free entry; $100 in prizes.

## The game

Harbour City FC (blue) vs Ember Town FC (red) on a marked pitch, in front of a
crowd that jumps to its feet when the ball crosses the line. Two minutes of
real time play out a full 90-minute match, then the full-time whistle blows
and the result stands.

- **Move:** Arrow keys or WASD. The highlighted player (yellow ring) is yours.
- **Sprint:** hold Shift — it drains stamina, and tired legs are slow legs,
  so shape a move instead of chasing the ball.
- **Pass:** Space, or click a teammate to pass to them.
- **Shoot:** X, or click inside the goal you are attacking. A shot rises off
  the grass — watch its shadow.
- **Start / restart:** Enter to kick off, R after full time.

Teammates make support runs, opponents press the carrier and mark their men,
and both goalkeepers track the ball and dive at shots. A goal brings confetti
and a bouncing crowd; the conceding team takes the kick-off.

## Files

- `main.ts` — entrypoint: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged.
- `game/index.html` — the page (canvas, no network).
- `game/src/config.js` — pitch, teams, physics and match numbers.
- `game/src/random.js` — seeded random numbers.
- `game/src/world.js` — pitch geometry, goals, kick-off spots, out of bounds.
- `game/src/players.js` — players, teams, stamina, movement.
- `game/src/ball.js` — the ball and its physics (roll, rise, bounce).
- `game/src/ai.js` — support runs, pressing, goalkeeping, pass/shoot choices.
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — the pitch, the crowd, the players, the scoreboard.
- `game/src/match.js` — the rules: kick-offs, goals, throw-ins, the clock.
- `game/src/shots.js` — the deterministic `?shot=` scenes for screenshots.
- `game/src/main.js` — the loop and the screens.
- `screenshots/` — the cover, a mid-match frame, a goal, and full time.

## Run it

```sh
node serve.ts   # serves game/ on http://localhost:8080 (workspace helper)
```

Or open `game/index.html` from any static server. No build step, no network:
every file the game loads sits under `game/`. Screenshot scenes are
deterministic: `?shot=start|play|goal|end&seed=1`.

All teams, names and art are original — no commercial game was copied.
