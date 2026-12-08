import { MATCH, WEATHER_FRONTS, WORLD } from './config.js';
import { arrangeAttractAttack, resetForKickoff } from './simulation.js';
import { goalkeeper } from './teams.js';
import { pushEvent } from './events.js';
import { awardFeat } from './progression.js';
import { arrangeSetPiece } from './core/setPieces.js';

function applyFront(match, index) {
  const front = WEATHER_FRONTS[index % WEATHER_FRONTS.length];
  Object.assign(match.weather, {
    frontId: front.id,
    frontName: front.name,
    frontShort: front.short,
    frontColor: front.color,
    base: front.rain,
    intensity: front.rain,
    windX: front.windX,
    windY: front.windY,
    skid: front.skid,
    slip: front.slip,
    stamina: front.stamina,
    lightningEvery: front.lightningEvery,
  });
}

function seedProgression(match, ids) {
  for (const id of ids) awardFeat(match, id);
  match.featFlash = null;
  match.effects = match.effects.filter((effect) => effect.text !== 'FEAT UNLOCKED');
  match.events = [];
}

function resetActor(match, player, x, y, dirX = 1, dirY = 0, stamina = null) {
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.dirX = dirX;
  player.dirY = dirY;
  if (stamina !== null) player.stamina = stamina;
}

function arrangeMidfield(match) {
  resetForKickoff(match, 'home');
  match.clock = 151;
  match.score.home = 0;
  match.score.away = 0;
  const home = match.teams.home.players;
  const away = match.teams.away.players;
  const carrier = home.find((player) => player.role === 'MF' && player.number === 10) ?? home[3];
  const wide = home.find((player) => player.role === 'FW') ?? home[5];
  const support = home.find((player) => player.role === 'MF' && player.id !== carrier.id) ?? home[4];
  resetActor(match, carrier, 49, 33, 1, -0.1, 76);
  resetActor(match, wide, 62, 17, 1, 0.2, 83);
  resetActor(match, support, 56, 50, 1, -0.2, 68);
  const defenders = away.filter((player) => player.role !== 'GK');
  const spots = [[55, 29], [60, 39], [48, 46], [69, 24], [68, 53], [82, 35]];
  defenders.forEach((player, index) => resetActor(match, player, spots[index][0], spots[index][1], -1, 0, 80 - index * 4));
  const homeDefense = home.filter((player) => player.role === 'DF');
  homeDefense.forEach((player, index) => resetActor(match, player, 29, index === 0 ? 19 : 51, 1, 0, 88));
  const awayKeeper = goalkeeper(match.teams.away);
  if (awayKeeper) resetActor(match, awayKeeper, 101, 34, -1, 0, 92);
  const homeKeeper = goalkeeper(match.teams.home);
  if (homeKeeper) resetActor(match, homeKeeper, 4, 34, 1, 0, 94);
  for (const player of match.players) {
    player.selected = player.id === carrier.id;
    player.controlled = player.id === carrier.id;
  }
  match.selectedId = carrier.id;
  match.ball.owner = carrier.id;
  match.ball.x = carrier.x + 0.95;
  match.ball.y = carrier.y + 0.62;
  match.ball.z = 0.04;
  match.ball.trail = [
    { x: carrier.x - 5, y: carrier.y + 1.4, z: 0, age: 0.22 },
    { x: carrier.x - 2.6, y: carrier.y + 0.7, z: 0, age: 0.12 },
    { x: carrier.x - 0.7, y: carrier.y + 0.2, z: 0, age: 0.04 },
  ];
  match.passLane = { x1: carrier.x, y1: carrier.y, x2: wide.x + 3.5, y2: wide.y, targetId: wide.id, type: 'through', quality: { percent: 64, hint: 'RUNNER FREE' }, age: 0.05, ttl: 8 };
  const presser = defenders[0];
  if (presser) {
    resetActor(match, presser, 52.4, 31.1, 0.92, 0.34, 74);
    presser.tackleTimer = 0.24;
    presser.slideX = 0.92;
    presser.slideY = 0.34;
    presser.vx = 6.4;
    presser.vy = 2.2;
    match.stats.away.tackleDanger = 38;
  }
  match.effects.push(
    { type: 'verdict', x: carrier.x + 1.8, y: carrier.y - 1.3, age: 0.08, life: 99, color: '#8be28b', size: 0.82, vx: 0, vy: 0, text: 'LANE 64%', detail: 'RUNNER FREE' },
    { type: 'verdict', x: 53.2, y: 28.2, age: 0.16, life: 99, color: '#f2c230', size: 0.72, vx: 0, vy: 0, text: 'FOUL RISK 38%', detail: 'front-foot tackle' },
    { type: 'splashring', x: 51.9, y: 31.6, age: 0.1, life: 99, color: '#a8e1d9', size: 1.3, vx: 0, vy: 0, text: '' },
  );
  match.surge.home.meter = 91;
  match.camera.centerX = WORLD.width / 2;
  match.camera.centerY = WORLD.height / 2;
  match.camera.zoom = 1;
  match.teams.away.tacticIndex = 0;
  match.teams.home.tacticIndex = 1;
  match.stats.home = { shots: 1, passes: 18, passesCompleted: 12, interceptions: 1, tackles: 4, fouls: 1, saves: 0, yellow: 0, red: 0 };
  match.stats.away = { shots: 1, passes: 15, passesCompleted: 9, interceptions: 3, tackles: 7, fouls: 2, saves: 1, yellow: 1, red: 0 };
  match.weather.time = 12.5;
  match.season.fixtureIndex = 2;
  applyFront(match, 2);
  seedProgression(match, ['first-touch', 'ten-passes', 'canal-thread']);
  pushEvent(match, 'Canal passing shape opens the wide monsoon lane', 'lane', 8);
}

function arrangeResult(match) {
  arrangeMidfield(match);
  match.clock = MATCH.virtualSeconds;
  match.phase = 'fulltime';
  match.phaseTime = 1.8;
  match.resultFinalized = true;
  match.score.home = 3;
  match.score.away = 2;
  match.stats.home = {
    shots: 9, passes: 41, passesCompleted: 31, interceptions: 5, tackles: 12,
    fouls: 4, saves: 3, blocks: 2, heavyTouches: 2, yellow: 1, red: 0,
  };
  match.stats.away = {
    shots: 7, passes: 34, passesCompleted: 23, interceptions: 4, tackles: 15,
    fouls: 6, saves: 5, blocks: 3, heavyTouches: 4, yellow: 2, red: 1,
  };
  match.season.fixtureIndex = 5;
  applyFront(match, 5);
  match.season.complete = true;
  match.season.championIndex = match.season.userClubIndex;
  match.season.table = [
    { clubIndex: 0, points: 13, wins: 4, draws: 1, losses: 1, gf: 13, ga: 7 },
    { clubIndex: 1, points: 10, wins: 3, draws: 1, losses: 2, gf: 10, ga: 8 },
    { clubIndex: 2, points: 7, wins: 2, draws: 1, losses: 3, gf: 8, ga: 10 },
    { clubIndex: 3, points: 3, wins: 1, draws: 0, losses: 5, gf: 5, ga: 11 },
  ];
  seedProgression(match, [
    'first-touch', 'ten-passes', 'canal-thread', 'wide-arc', 'first-goal', 'double-deluge',
    'long-splash', 'clean-strip', 'gloves-rain', 'shape-council', 'fresh-legs', 'monsoon-win',
    'comeback-cup', 'table-topper', 'rain-jug',
  ]);
  Object.assign(match.season.progression.counters, {
    passesCompleted: 41,
    throughCompleted: 7,
    crossesCompleted: 4,
    goals: 8,
    cleanTackles: 12,
    saves: 3,
    substitutions: 2,
    sprintSeconds: 19.4,
  });
  match.banner = { title: 'FULL TIME — WIN', subtitle: '8:00 final in the rain · season table updated', color: '#f2c230', age: 1, ttl: 99 };
  match.timeline = [
    { clock: '1:42', text: 'GOAL Delta Cobras: Fajar finishes the through lane', tone: 'goal' },
    { clock: "4:00", text: "Half-time — Rafi Ananda freshens COB", tone: "hydration" },
    { clock: '5:18', text: 'Foul: Raka Widura catches Galen — yellow', tone: 'foul' },
    { clock: '7:49', text: 'GOAL Delta Cobras: Baskara skids home the winner', tone: 'goal' },
  ];
  match.events.push({ text: 'Mangrove Tigers beaten 3-2 — Delta Cobras lift the Rain Jug', tone: 'result', ttl: 99, age: 0 });
}

function arrangeSelectionBackdrop(match) {
  arrangeMidfield(match);
  match.clock = 72;
  match.score.home = 0;
  match.score.away = 0;
  match.weather.base = 0.9;
  match.weather.intensity = 0.9;
  match.weather.time = 4.2;
}

function stageCoverAction(match) {
  arrangeAttractAttack(match);
  const home = match.teams.home.players;
  const away = match.teams.away.players;
  const carrier = match.players.find((player) => player.id === match.selectedId) ?? home.find((player) => player.role === 'FW');
  const support = home.find((player) => player.role === 'FW' && player.id !== carrier?.id) ?? home[5];
  const midfielder = home.find((player) => player.role === 'MF') ?? home[3];
  const secondMid = home.find((player) => player.role === 'MF' && player.id !== midfielder?.id) ?? home[4];
  if (!carrier) return;

  resetActor(match, carrier, 86.4, 38.1, 1, -0.18, 58);
  carrier.vx = 7.1;
  carrier.vy = -1.4;
  resetActor(match, support, 91.8, 29.7, 1, 0.18, 72);
  support.vx = 5.4;
  support.vy = 0.8;
  resetActor(match, midfielder, 74.5, 45.2, 1, -0.1, 66);
  resetActor(match, secondMid, 72.5, 29.2, 1, 0.1, 78);

  const defenders = away.filter((player) => player.role !== 'GK');
  const coverSpots = [
    [89.2, 35.4, -0.82, 0.5, 71],
    [88.1, 42.7, 0.18, -0.92, 76],
    [83.8, 32.4, 0.95, 0.28, 69],
    [93.6, 43.5, -0.5, -0.55, 82],
    [77.2, 52.6, 1, -0.2, 81],
    [95.1, 30.8, -0.7, 0.25, 84],
  ];
  defenders.forEach((player, index) => {
    const spot = coverSpots[index] ?? coverSpots[coverSpots.length - 1];
    resetActor(match, player, spot[0], spot[1], spot[2], spot[3], spot[4]);
    player.vx = spot[2] * 5.6;
    player.vy = spot[3] * 5.6;
  });
  if (defenders[0]) {
    defenders[0].tackleTimer = 0.22;
    defenders[0].slideX = -0.82;
    defenders[0].slideY = 0.5;
  }
  if (defenders[2]) {
    defenders[2].tackleTimer = 0.16;
    defenders[2].slideX = 0.95;
    defenders[2].slideY = 0.28;
  }

  const keeper = goalkeeper(match.teams.away);
  if (keeper) {
    resetActor(match, keeper, 99.7, 34.7, -1, 0.08, 88);
    keeper.vx = -1.8;
    keeper.vy = 0.2;
  }
  match.teams.away.keeperRushTimer = 1.4;
  const homeKeeper = goalkeeper(match.teams.home);
  if (homeKeeper) resetActor(match, homeKeeper, 4, 34, 1, 0, 94);

  for (const player of match.players) {
    player.selected = player.id === carrier.id;
    player.controlled = player.id === carrier.id;
  }
  match.selectedId = carrier.id;
  match.ball.owner = carrier.id;
  match.ball.x = carrier.x + 1.28;
  match.ball.y = carrier.y + 0.66;
  match.ball.z = 0.13;
  match.ball.vx = 8.5;
  match.ball.vy = -1.2;
  match.ball.trail = [
    { x: carrier.x - 5.4, y: carrier.y + 1.8, z: 0, age: 0.28 },
    { x: carrier.x - 2.7, y: carrier.y + 1.1, z: 0, age: 0.16 },
    { x: carrier.x - 0.7, y: carrier.y + 0.45, z: 0.03, age: 0.06 },
  ];
  match.passLane = {
    x1: carrier.x,
    y1: carrier.y,
    x2: support.x + 3.8,
    y2: support.y,
    targetId: support.id,
    type: 'through',
    quality: { percent: 72, hint: 'RUNNER FREE' },
    age: 0.05,
    ttl: 99,
  };
  match.shotCharge = 0.74;
  match.surge.home.active = 3.8;
  match.surge.home.meter = 68;
  match.surge.home.chain = 4;
  match.surge.home.chainTimer = 4.6;
  match.surge.home.links = [
    { x1: midfielder.x, y1: midfielder.y, x2: secondMid.x, y2: secondMid.y, type: 'short', chain: 2, age: 0.4, ttl: 5.2 },
    { x1: secondMid.x, y1: secondMid.y, x2: carrier.x, y2: carrier.y, type: 'short', chain: 3, age: 0.18, ttl: 5.2 },
    { x1: carrier.x, y1: carrier.y, x2: support.x + 3.8, y2: support.y, type: 'through', chain: 4, age: 0.02, ttl: 5.2 },
  ];
  match.surge.away.meter = 57;
  match.tacticalBattle.awayShifts = 1;
  match.teams.away.tacticIndex = 0;
  match.teams.home.tacticIndex = 1;
  match.weather.base = 1.05;
  match.weather.intensity = 1.05;
  match.weather.lightning = 0.12;
  match.weather.puddles.push(
    { x: 86.8, y: 39.5, rx: 4.4, ry: 1.15, depth: 1.08 },
    { x: 94.2, y: 31.2, rx: 3.8, ry: 1.0, depth: 0.92 },
  );
  match.camera.zoom = 2.02;
  match.camera.centerX = 82.55;
  match.camera.centerY = 37.3;
  match.camera.attackDepth = 1;
  const homeMoves = match.teamMoves.home;
  const awayMoves = match.teamMoves.away;
  homeMoves.overlap = { runnerId: support.id, targetX: support.x + 5.2, targetY: support.y - 2.4, timer: 2.8, ttl: 3.3 };
  support.runCommand = { type: 'overlap', targetX: support.x + 5.2, targetY: support.y - 2.4, timer: 2.8, ttl: 3.3 };
  awayMoves.pressureTrapTimer = 2.35;
  awayMoves.pressureTrapStartPossession = 'home';
  carrier.feintTimer = 0.54;
  if (defenders[0]) defenders[0].feintedTimer = 0.82;
  if (defenders[2]) defenders[2].feintedTimer = 0.55;
  match.effects.push(
    { type: 'splashring', x: carrier.x + 0.3, y: carrier.y + 0.3, age: 0.08, life: 99, color: '#f6d56a', size: 1.35, vx: 0, vy: 0, text: '' },
    { type: 'drop', x: carrier.x - 1.0, y: carrier.y + 0.7, age: 0.1, life: 99, color: '#f6d56a', size: 0.95, vx: 0, vy: 0, text: '' },
    { type: 'drop', x: carrier.x - 1.7, y: carrier.y - 0.2, age: 0.2, life: 99, color: '#c9fff2', size: 0.75, vx: 0, vy: 0, text: '' },
  );
}

function arrangeFreeKickScene(match) {
  arrangeMidfield(match);
  const taker = match.players.find((player) => player.team === 'home' && player.role === 'MF' && player.number === 10)
    ?? match.players.find((player) => player.team === 'home' && player.role !== 'GK');
  const restart = { type: 'free-kick', x: 78.5, y: 33.5, team: 'home', playerId: taker.id };
  arrangeSetPiece(match, restart, taker);
  match.ball.owner = taker.id;
  match.ball.lastTouch = taker.id;
  match.ball.lastTouchTeam = 'home';
  match.clock = 423;
  match.score.home = 1;
  match.score.away = 1;
  match.shotCharge = 0.52;
  match.camera.zoom = 1.86;
  match.camera.centerX = 79.4;
  match.camera.centerY = 34.2;
  match.camera.attackDepth = 1;
  match.surge.home.meter = 76;
  match.stats.home.setPieces = 2;
  match.stats.away.setPieces = 1;
  seedProgression(match, ['first-touch', 'ten-passes', 'canal-thread', 'dead-ball-call']);
  pushEvent(match, 'Direct free kick — wall of three, K drives or F bends over it', 'lane', 99);
}

export function applyShotScenario(match, shot) {
  if (!shot) return { clubhouseOpen: false };
  if (shot === 'cover') {
    stageCoverAction(match);
    seedProgression(match, ['first-touch', 'ten-passes', 'canal-thread', 'sprint-torrent', 'clean-strip', 'shape-council', 'surge-caller']);
    pushEvent(match, 'Surge live — E threads the runner or K rips the shot', 'lane', 99);
    match.weather.time = 8.4;
    match.weather.base = 1.18;
    match.weather.intensity = 1.18;
  } else if (shot === 'setpiece') {
    arrangeFreeKickScene(match);
  } else if (shot === 'midfield') {
    arrangeMidfield(match);
  } else if (shot === 'halftime') {
    arrangeMidfield(match);
    match.clock = 240;
    match.half = 2;
    match.halftimeDone = true;
    match.phase = 'halftime';
    match.phaseTime = 1.7;
    match.score.home = 1;
    match.score.away = 1;
    match.stats.home = { shots: 5, passes: 24, passesCompleted: 18, interceptions: 3, tackles: 7, fouls: 2, saves: 1, blocks: 1, heavyTouches: 1, yellow: 0, red: 0, setPieces: 2, penalties: 0 };
    match.stats.away = { shots: 4, passes: 19, passesCompleted: 12, interceptions: 2, tackles: 8, fouls: 3, saves: 2, blocks: 1, heavyTouches: 2, yellow: 1, red: 0, setPieces: 1, penalties: 0 };
    match.halftimeSnapshot = {
      score: { home: 1, away: 1 },
      stats: { home: { ...match.stats.home }, away: { ...match.stats.away } },
      tacticIndex: 1,
    };
    match.banner = { title: 'HALF TIME — MONSOON INTERVAL', subtitle: 'Sides switch after the whistle · press 1/2/3 to adjust shape', color: '#82ddd2', age: 0.4, ttl: 99 };
    seedProgression(match, ['first-touch', 'ten-passes', 'canal-thread', 'dry-first-half']);
    pushEvent(match, 'Half-time monsoon interval — Rafi Ananda freshens COB', 'hydration', 99);
  } else if (shot === 'selection') {
    arrangeSelectionBackdrop(match);
  } else if (shot === 'result') {
    arrangeResult(match);
  } else if (shot === 'goal') {
    arrangeAttractAttack(match);
    match.score.home = 2;
    match.score.away = 1;
    match.phase = 'goal';
    match.phaseTime = 0.65;
    match.banner = { title: 'GOAL — COB', subtitle: 'The flooded net ripples gold', color: '#f2c230', age: 0.5, ttl: MATCH.goalPause };
    match.crowdPulse = 1.05;
    match.camera.zoom = 1.84;
    match.camera.centerX = 82.7;
    match.camera.centerY = 35.7;
    match.camera.attackDepth = 1;
    const scorer = match.players.find((player) => player.team === 'home' && player.name === 'Fajar Nugraha')
      ?? match.players.find((player) => player.team === 'home' && player.role === 'FW');
    const homePlayers = match.teams.home.players.filter((player) => player.role !== 'GK');
    const awayKeeper = goalkeeper(match.teams.away);
    if (scorer) {
      resetActor(match, scorer, 95.8, 30.6, -0.72, -0.42, 61);
      scorer.vx = -3.8;
      scorer.vy = -2.2;
    }
    const runners = homePlayers.filter((player) => player.id !== scorer?.id).slice(0, 3);
    const runnerSpots = [[88.4, 38.9, 0.8, -0.5], [84.6, 26.8, 0.9, 0.28], [79.8, 45.6, 0.95, -0.32]];
    runners.forEach((player, index) => {
      const spot = runnerSpots[index];
      if (!spot) return;
      resetActor(match, player, spot[0], spot[1], spot[2], spot[3], 68);
      player.vx = spot[2] * 5.2;
      player.vy = spot[3] * 5.2;
    });
    const beaten = match.teams.away.players.filter((player) => player.role !== 'GK');
    const dejectedSpots = [[97.2, 39.8, -0.3, 0.4], [92.6, 33.9, -0.6, 0.1], [89.4, 29.1, -0.4, 0.5], [94.8, 45.2, -0.2, -0.6], [82.5, 36.4, 0.2, 0.3], [86.9, 48.6, 0.1, -0.4]];
    beaten.forEach((player, index) => {
      const spot = dejectedSpots[index] ?? dejectedSpots[0];
      resetActor(match, player, spot[0], spot[1], spot[2], spot[3], 64);
      player.vx = 0;
      player.vy = 0;
    });
    if (awayKeeper) {
      resetActor(match, awayKeeper, 102.6, 35.6, -0.92, 0.38, 88);
      awayKeeper.diveTimer = 0.42;
      awayKeeper.vx = -2.4;
      awayKeeper.vy = 1.1;
    }
    match.ball.owner = null;
    match.ball.x = WORLD.width + 1.35;
    match.ball.y = WORLD.height / 2 - 2.1;
    match.ball.z = 0.5;
    match.ball.vx = 1.4;
    match.ball.vy = -0.15;
    match.ball.trail = [
      { x: WORLD.width - 6.8, y: WORLD.height / 2 - 1.2, z: 0.5, age: 0.3 },
      { x: WORLD.width - 3.4, y: WORLD.height / 2 - 1.7, z: 0.55, age: 0.18 },
      { x: WORLD.width - 0.8, y: WORLD.height / 2 - 2.0, z: 0.5, age: 0.07 },
    ];
    match.replayEvidence = {
      pass: { x1: 43.5, y1: 43.5, x2: 72.5, y2: 37.2, type: 'through', quality: { percent: 72 }, clock: 214 },
      shot: { x: 73.5, y: 36.2, targetX: WORLD.width + 1.4, targetY: WORLD.height / 2 - 2, quality: { percent: 58 }, clock: 216 },
      goalX: WORLD.width + 1.35,
      goalY: WORLD.height / 2 - 2.1,
      scorerName: 'Fajar Nugraha',
      scorerId: scorer?.id ?? null,
      quality: { percent: 58 },
      age: 0.65,
    };
    match.effects.push(
      { type: 'splashring', x: WORLD.width + 0.6, y: WORLD.height / 2 - 2.1, age: 0.05, life: 99, color: '#f6d56a', size: 1.5, vx: 0, vy: 0, text: '' },
      { type: 'verdict', x: 96.5, y: 27.8, age: 0.1, life: 99, color: '#ffe073', size: 0.9, vx: 0, vy: 0, text: '58% WINDOW', detail: 'far-post finish' },
    );
    seedProgression(match, ['first-touch', 'canal-thread', 'first-goal', 'surge-caller']);
  }
  match.directorLock = true;
  match.userActive = true;
  match.attract = false;
  return { clubhouseOpen: shot === 'selection' };
}
