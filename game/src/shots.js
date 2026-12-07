import { MATCH, WEATHER_FRONTS, WORLD } from './config.js';
import { arrangeAttractAttack, resetForKickoff } from './simulation.js';
import { goalkeeper } from './teams.js';
import { pushEvent } from './events.js';
import { awardFeat } from './progression.js';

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
  match.passLane = { x1: carrier.x, y1: carrier.y, x2: wide.x + 3.5, y2: wide.y, targetId: wide.id, type: 'through', age: 0.05, ttl: 8 };
  match.teams.away.tacticIndex = 0;
  match.teams.home.tacticIndex = 1;
  match.stats.home = { shots: 1, passes: 18, tackles: 4, fouls: 1, saves: 0, yellow: 0, red: 0 };
  match.stats.away = { shots: 1, passes: 15, tackles: 7, fouls: 2, saves: 1, yellow: 1, red: 0 };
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
  match.stats.home = { shots: 9, passes: 41, tackles: 12, fouls: 4, saves: 3, yellow: 1, red: 0 };
  match.stats.away = { shots: 7, passes: 34, tackles: 15, fouls: 6, saves: 5, yellow: 2, red: 1 };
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
    { clock: '3:56', text: 'Hydration break — Rafi Ananda freshens COB', tone: 'hydration' },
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

export function applyShotScenario(match, shot) {
  if (!shot) return { clubhouseOpen: false };
  if (shot === 'cover') {
    arrangeAttractAttack(match);
    seedProgression(match, ['first-touch', 'ten-passes', 'canal-thread', 'sprint-torrent', 'clean-strip', 'shape-council']);
    pushEvent(match, 'Passing lane open — E threads the runner', 'lane', 8);
    match.weather.time = 8.4;
    match.ball.trail = [
      { x: 75.5, y: 40.5, z: 0, age: 0.24 },
      { x: 78.3, y: 39.4, z: 0, age: 0.15 },
      { x: 80.4, y: 38.2, z: 0, age: 0.06 },
    ];
  } else if (shot === 'midfield') {
    arrangeMidfield(match);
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
    match.ball.owner = null;
    match.ball.x = WORLD.width + 1.1;
    match.ball.y = WORLD.height / 2 - 2;
    match.ball.z = 0.6;
    match.ball.vx = 2;
    match.ball.vy = -0.2;
  }
  match.directorLock = true;
  match.userActive = true;
  match.attract = false;
  return { clubhouseOpen: shot === 'selection' };
}
