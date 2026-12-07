# Monsoon Liga

**Monsoon Liga is an original rain-soaked arcade football game: 4 fictional Southeast Asian community clubs, 40 named players, 12 tactical actions, 3 tactical shapes, and three 8-minute compressed fixtures in a playable canvas season.**

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/verrysimatupang99/makefun-soccer-12071620/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/verrysimatupang99/makefun-soccer-12071620/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

## Play

Open `game/index.html` in a browser. No build step, install step, or network-loaded dependency is required.

- Move with **WASD** or **arrow keys**; hold **Shift** to sprint.
- Pass with **J** or **X**, charge a shot with **K** or **C**, slide tackle with **L** or **V**.
- Switch player with **Q**, through ball with **E**, cross with **F**, keeper rush with **R**.
- Choose **Monsoon Press**, **Canal Passing**, or **Low-Tide Block** with **1/2/3**.
- Open the clubhouse with **Esc**; mute/unmute procedural rain-and-crowd audio with **M**.

## Systems in the match

The simulation includes seven starters and three rain reserves per club, stamina drain and recovery, sprint cost, automatic substitutions, wet-ball skid and inertia, puddle hydroplaning, tactical team shapes, goalkeeper positioning and distribution, fouls, yellow/red cards, offside-light lanes, a hydration break, immediate restarts after goals, and a three-fixture league table.

## Entry layout

- `game/` — self-contained static browser game.
- `screenshots/` — four verified 1280×800 JPEG captures of attacking play, club/tactics selection, midfield play, and the full-time season screen.
- `main.ts` — Node 22 packaging entrypoint. It copies the game and screenshots into `MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored make.fun dossier builder.
- `serve.ts` — optional local static-server convenience for development; it is not required by the deliverable.
