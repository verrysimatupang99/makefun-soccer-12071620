# Monsoon Liga

**Monsoon Liga is an original rain-soaked arcade football game: 4 fictional Southeast Asian community clubs, 44 named players, 12 tactical actions, 12 player traits, 34 season feats, 6 distinct storm fronts, and a 6-fixture season of compressed 8-minute canvas matches.**

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/verrysimatupang99/makefun-soccer-12071620/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/verrysimatupang99/makefun-soccer-12071620/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

## Play

Open `game/index.html` in a browser. No build step, install step, or network-loaded dependency is required.

- Move with **WASD** or **arrow keys**; hold **Shift** to sprint.
- Pass with **J**, **X**, or a **left click**; charge a shot by holding **K**, **C**, or the **right mouse button**.
- Slide tackle with **L** or **V**, switch player with **Q** or a click while defending, through ball with **E**, cross with **F**, keeper rush with **R**.
- Choose **Monsoon Press**, **Canal Passing**, or **Low-Tide Block** with **1/2/3**.
- Fill the monsoon meter through possession, lanes, saves and clean tackles; press **Space** when it is full for a chained team surge.
- Open the clubhouse with **Esc**; mute/unmute procedural rain-and-crowd audio with **M**.

## Systems in the season

The simulation includes seven starters and four rain reserves per club, trait-modified speed/passing/shooting/tackling/keeping, stamina drain and recovery, sprint cost, automatic substitutions, wet-ball skid and inertia, puddle hydroplaning, tactical team shapes, a rival AI that reshapes its pressing/block/canals during the match, quality-dependent pass and shot error, wet first touches that can spill loose, defender shot blocks, goalkeeper positioning and distribution, fouls, yellow/red cards, box fouls that become penalties, direct free kicks with a formed wet wall, offside-light lanes, throw-ins, corners with a marked near-post lane, goal kicks, a hydration break, immediate restarts after goals, broadcast zoom with a full-pitch minimap, six weather fronts that alter wind/skidding/slipping/stamina/lightning, season-long feat progression, and a complete four-club league table.

The readable-match layer is deliberate: live passing-lane percentages, shot-window percentages, foul-risk warnings, interception/completion/block/heavy-touch verdicts, curved pass-chain evidence, a chained monsoon surge meter, a rival-shape counter panel, a magnified floodlight lens over final-third decisions, dead-ball wall/penalty cues, scorer celebrations and crowd waves, goal replay evidence lines, quantified match statistics, persistent season feats, and outcome screens that show exactly why the last move succeeded or failed. The kampung frame uses bunting, umbrellas, floodlights, food stalls and vertical Indonesian pitch-side boards rather than a generic stadium wrapper.

## Entry layout

- `game/` — self-contained static browser game.
- `screenshots/` — four verified 1280×800 JPEG captures of attacking play, club/tactics selection, a goal replay, and the full-time season screen.
- `main.ts` — Node 22 packaging entrypoint. It copies the game and screenshots into `MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored make.fun dossier builder.
- `serve.ts` — optional local static-server convenience for development; it is not required by the deliverable.
