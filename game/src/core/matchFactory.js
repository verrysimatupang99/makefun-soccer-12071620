import { CLUBS, WEATHER_FRONTS, WORLD } from '../config.js';
import { clamp, mulberry32 } from '../math.js';
import { activePlayers, createTeamState, goalkeeper, resetTeamShape } from '../teams.js';
import { ballOwner, selectedPlayer, teamOf } from '../actions.js';
import { createMatchProgression, createSeasonProgression } from '../progression.js';
import { createSurgeState } from '../surge.js';
import { createTeamMoves } from './teamMoves.js';
import { pushEvent } from '../events.js';

function createBall() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    owner: null,
    lastTouch: null,
    lastTouchTeam: null,
    lastKickType: 'kickoff',
    kickMeta: null,
    lastPass: null,
    freeTime: 0,
    trail: [],
  };
}

function emptyStats() {
  return { shots: 0, passes: 0, passesCompleted: 0, interceptions: 0, tackles: 0, fouls: 0, saves: 0, blocks: 0, heavyTouches: 0, yellow: 0, red: 0 };
}

export function createSeason(userClubIndex = 0) {
  const rivals = CLUBS.map((_, index) => index).filter((index) => index !== userClubIndex);
  return {
    userClubIndex,
    fixtureIndex: 0,
    opponents: [...rivals, ...rivals.slice().reverse()],
    table: CLUBS.map((club, index) => ({ clubIndex: index, points: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 })),
    progression: createSeasonProgression(),
    complete: false,
  };
}

export function createMatch(userClubIndex = 0, opponentClubIndex = 1, season = null, seed = 12071620) {
  const home = createTeamState(userClubIndex, 'home', 1);
  const away = createTeamState(opponentClubIndex, 'away', 1);
  const players = [...home.players, ...away.players];
  const fixtureIndex = season?.fixtureIndex ?? 0;
  const front = WEATHER_FRONTS[fixtureIndex % WEATHER_FRONTS.length];
  const match = {
    seed,
    rng: mulberry32(seed),
    time: 0,
    clock: 0,
    phase: 'live',
    phaseTime: 0,
    teams: { home, away },
    players,
    ball: createBall(),
    selectedId: null,
    userActive: false,
    attract: false,
    directorLock: false,
    score: { home: 0, away: 0 },
    stats: { home: emptyStats(), away: emptyStats() },
    events: [],
    timeline: [],
    effects: [],
    soundQueue: [],
    passLane: null,
    attackTrace: null,
    replayEvidence: null,
    shotFlash: null,
    tacticFlash: null,
    banner: null,
    pendingOffside: null,
    halftimeDone: false,
    half: 1,
    initialKickoffTeam: 'home',
    halftimeSnapshot: null,
    season: season ?? createSeason(userClubIndex),
    opponentClubIndex,
    userClubIndex,
    resultFinalized: false,
    shotCharge: 0,
    tacticalBattle: { thinkTimer: 5.5, awayShifts: 0, lastHint: 'shape scout' },
    progress: createMatchProgression(),
    featFlash: null,
    aim: null,
    shake: 0,
    crowdPulse: 0,
    camera: { centerX: WORLD.width / 2, centerY: WORLD.height / 2, zoom: 1 },
    surge: { home: createSurgeState(), away: createSurgeState() },
    teamMoves: createTeamMoves(),
    weather: {
      frontId: front.id,
      frontName: front.name,
      frontShort: front.short,
      frontColor: front.color,
      time: 0,
      base: front.rain,
      intensity: front.rain,
      windX: front.windX,
      windY: front.windY,
      skid: front.skid,
      slip: front.slip,
      stamina: front.stamina,
      lightningEvery: front.lightningEvery,
      lightning: 0,
      nextLightning: 3 + front.lightningEvery * 0.5,
      puddles: [],
    },
    kickoffTeam: 'home',
  };
  match.progress.tacticsUsed.add(home.tacticIndex);
  const rng = mulberry32(seed + 91);
  for (let i = 0; i < 18; i++) {
    match.weather.puddles.push({
      x: 6 + rng() * (WORLD.width - 12),
      y: 5 + rng() * (WORLD.height - 10),
      rx: 2.2 + rng() * 5.4,
      ry: 0.7 + rng() * 1.8,
      depth: clamp((0.25 + rng() * 0.75) * front.puddleBoost, 0.18, 1.35),
    });
  }
  resetForKickoff(match, 'home');
  const starter = selectedPlayer(match) ?? home.players.find((player) => player.role === 'FW');
  if (starter) {
    starter.selected = true;
    starter.controlled = true;
    match.selectedId = starter.id;
  }
  pushEvent(match, `${home.club.name} v ${away.club.name} — first touch takes control`, 'info', 5.5);
  return match;
}

function nearestHomeOutfield(match) {
  return activePlayers(match.teams.home)
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - match.ball.x, a.y - match.ball.y) - Math.hypot(b.x - match.ball.x, b.y - match.ball.y))[0] ?? null;
}

export function resetForKickoff(match, kickoffSide = 'home') {
  resetTeamShape(match.teams.home);
  resetTeamShape(match.teams.away);
  match.ball = createBall();
  const kickoffTeam = teamOf(match, kickoffSide);
  const kicker = kickoffTeam.players.find((player) => player.role === 'FW' && player.active) ?? kickoffTeam.players[1];
  if (kicker) {
    kicker.x = WORLD.width / 2 - kickoffTeam.attackDirection * 1.2;
    kicker.y = WORLD.height / 2 + 0.7;
    match.ball.owner = kicker.id;
    match.ball.lastTouch = kicker.id;
    match.ball.lastTouchTeam = kicker.team;
    match.ball.x = kicker.x + kickoffTeam.attackDirection * 0.72;
    match.ball.y = kicker.y;
    match.ball.vx = kicker.vx;
    match.ball.vy = kicker.vy;
  }
  for (const player of match.players) {
    player.selected = false;
    player.controlled = false;
  }
  const homeOwner = ballOwner(match);
  const selection = kickoffSide === 'home' && homeOwner ? homeOwner : nearestHomeOutfield(match);
  if (selection) {
    selection.selected = true;
    selection.controlled = true;
    match.selectedId = selection.id;
  }
  match.kickoffTeam = kickoffSide;
}

export function arrangeAttractAttack(match) {
  resetForKickoff(match, 'home');
  match.attract = true;
  match.clock = 217;
  match.score.home = 1;
  match.score.away = 1;
  const home = match.teams.home.players;
  const away = match.teams.away.players;
  const carrier = home.find((player) => player.role === 'FW' && player.number === 9) ?? home.find((player) => player.role === 'FW');
  const support = home.find((player) => player.role === 'FW' && player.id !== carrier?.id) ?? home[5];
  const midfielder = home.find((player) => player.role === 'MF') ?? home[3];
  if (!carrier) return;
  carrier.x = 81.5;
  carrier.y = 37.5;
  carrier.dirX = 1;
  carrier.dirY = -0.15;
  carrier.stamina = 64;
  support.x = 85;
  support.y = 24.5;
  midfielder.x = 70;
  midfielder.y = 44;
  const defenders = away.filter((player) => player.role !== 'GK');
  if (defenders[0]) { defenders[0].x = 87.5; defenders[0].y = 34; }
  if (defenders[1]) { defenders[1].x = 84.5; defenders[1].y = 43; }
  if (defenders[2]) { defenders[2].x = 78.5; defenders[2].y = 31; }
  if (defenders[3]) { defenders[3].x = 75.5; defenders[3].y = 52; }
  const keeper = goalkeeper(match.teams.away);
  if (keeper) { keeper.x = 101.2; keeper.y = 34.5; }
  for (const player of match.players) {
    player.selected = player.id === carrier.id;
    player.controlled = player.id === carrier.id;
  }
  match.selectedId = carrier.id;
  match.ball.owner = carrier.id;
  match.ball.x = carrier.x + 0.95;
  match.ball.y = carrier.y + 0.62;
  match.ball.z = 0.05;
  match.passLane = { x1: carrier.x, y1: carrier.y, x2: support.x + 4, y2: support.y, targetId: support.id, type: 'through', age: 0.1, ttl: 8 };
  pushEvent(match, 'Passing lane open — E threads the runner', 'lane', 8);
  match.stats.home = { shots: 4, passes: 27, passesCompleted: 20, interceptions: 3, tackles: 8, fouls: 2, saves: 1, yellow: 1, red: 0 };
  match.stats.away = { shots: 3, passes: 22, passesCompleted: 15, interceptions: 4, tackles: 11, fouls: 3, saves: 2, yellow: 1, red: 0 };
  match.effects.push(
    { type: 'splashring', x: carrier.x + 0.2, y: carrier.y + 0.2, age: 0.1, life: 99, color: '#b9eee8', size: 1.15, vx: 0, vy: 0, text: '' },
    { type: 'drop', x: carrier.x - 0.6, y: carrier.y + 0.6, age: 0.1, life: 99, color: '#c9fff2', size: 0.9, vx: 0, vy: 0, text: '' },
    { type: 'drop', x: carrier.x - 1.1, y: carrier.y - 0.3, age: 0.2, life: 99, color: '#c9fff2', size: 0.7, vx: 0, vy: 0, text: '' },
  );
  match.weather.base = 1.35;
  match.weather.intensity = 1.35;
  match.camera.zoom = 2.02;
  match.camera.centerX = 82.55;
  match.camera.centerY = 36.4;
  match.camera.attackDepth = 1;
}
