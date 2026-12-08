import { CLUBS, MATCH, TACTICS, VIEW, WEATHER_FRONTS, WORLD } from './config.js';
import { clamp, formatClock, mulberry32, normalize, orientedX } from './math.js';
import { activePlayers, createTeamState, goalkeeper, makeSubstitution, resetTeamShape } from './teams.js';
import {
  foulRiskAdjustmentFor,
  keeperCatchBonusFor,
  slipMultiplierFor,
  staminaDrainMultiplierFor,
  tackleReachBonusFor,
} from './traits.js';
import {
  createMatchProgression,
  createSeasonProgression,
  evaluateFulltimeFeats,
  noteCleanTackle,
  noteCompletedPass,
  noteGoalScored,
  noteHydrationBreak,
  noteHydroplane,
  noteKeeperRush,
  noteOpponentGoal,
  noteRestartApplied,
  noteSave,
  noteSprint,
  noteSubstitution,
  noteTacticUsed,
  noteUserPossession,
  updateProgressionTimers,
} from './progression.js';
import {
  attackingGoalX,
  ballOwner,
  finishOffsideIfNeeded,
  performPass,
  performShoot,
  selectedPlayer,
  setTactic,
  startTackle,
  switchSelectedPlayer,
  teamOf,
  triggerKeeperRush,
} from './actions.js';
import { updateAI, steerPlayer } from './ai.js';
import { burst, pushEvent, spawnEffect, updateEvents } from './events.js';
import {
  createSurgeState,
  notePossessionSurge,
  noteSurgeGoal,
  noteSurgeSave,
  noteSurgeTackle,
  surgeSpeedMultiplier,
  tryActivateSurge,
  updateSurge,
} from './surge.js';
import { outcomeVerdict } from './diagnostics.js';

function emptyStats() {
  return { shots: 0, passes: 0, passesCompleted: 0, interceptions: 0, tackles: 0, fouls: 0, saves: 0, yellow: 0, red: 0 };
}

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
    hydrationDone: false,
    season: season ?? createSeason(userClubIndex),
    opponentClubIndex,
    userClubIndex,
    resultFinalized: false,
    shotCharge: 0,
    progress: createMatchProgression(),
    featFlash: null,
    aim: null,
    shake: 0,
    camera: { centerX: WORLD.width / 2, centerY: WORLD.height / 2, zoom: 1 },
    surge: { home: createSurgeState(), away: createSurgeState() },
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

function nearestHomeOutfield(match) {
  return activePlayers(match.teams.home)
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - match.ball.x, a.y - match.ball.y) - Math.hypot(b.x - match.ball.x, b.y - match.ball.y))[0] ?? null;
}

export function arrangeAttractAttack(match) {
  resetForKickoff(match, 'home');
  match.attract = true;
  match.clock = 397;
  match.hydrationDone = true;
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
  match.camera.zoom = 1.82;
  match.camera.centerX = 84;
  match.camera.centerY = 35;
}

function updateCooldowns(match, dt) {
  for (const player of match.players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.passCooldown = Math.max(0, player.passCooldown - dt);
    player.slipCooldown = Math.max(0, player.slipCooldown - dt);
    player.foulCooldown = Math.max(0, player.foulCooldown - dt);
    if (player.tackleTimer > 0) player.tackleTimer = Math.max(0, player.tackleTimer - dt);
    if (player.slipTimer > 0) player.slipTimer = Math.max(0, player.slipTimer - dt);
    if (player.diveTimer > 0) player.diveTimer = Math.max(0, player.diveTimer - dt);
  }
  if (match.passLane) {
    match.passLane.age += dt;
    if (match.passLane.age > match.passLane.ttl) match.passLane = null;
  }
  if (match.shotFlash) {
    match.shotFlash.age += dt;
    if (match.shotFlash.age > match.shotFlash.ttl) match.shotFlash = null;
  }
  if (match.tacticFlash) {
    match.tacticFlash.age += dt;
    if (match.tacticFlash.age > match.tacticFlash.ttl) match.tacticFlash = null;
  }
  for (const team of [match.teams.home, match.teams.away]) {
    team.keeperRushTimer = Math.max(0, team.keeperRushTimer - dt);
  }
}

function aimFromMouse(match, input, player, axis) {
  if (!input.mouse.moved) {
    match.aim = axis.active ? { ...axis, source: 'keys' } : null;
    return axis;
  }
  const visibleWidth = WORLD.width / match.camera.zoom;
  const visibleHeight = WORLD.height / match.camera.zoom;
  const cameraLeft = match.camera.centerX - visibleWidth / 2;
  const cameraTop = match.camera.centerY - visibleHeight / 2;
  const worldX = cameraLeft + ((input.mouse.x - VIEW.pitchLeft) / VIEW.pitchWidth) * visibleWidth;
  const worldY = cameraTop + ((input.mouse.y - VIEW.pitchTop) / VIEW.pitchHeight) * visibleHeight;
  const dx = worldX - player.x;
  const dy = worldY - player.y;
  const len = Math.hypot(dx, dy);
  if (!axis.active && len > 2.1) {
    const aim = { x: dx / len, y: dy / len, active: true, source: 'mouse', worldX, worldY };
    match.aim = aim;
    return aim;
  }
  match.aim = axis.active ? { ...axis, source: 'keys', worldX, worldY } : null;
  return axis;
}

function handleUserActions(match, input, dt) {
  const player = selectedPlayer(match);
  if (!player) return;
  const axis = input.movementAxis();
  const aim = aimFromMouse(match, input, player, axis);
  const sprinting = input.anyDown('ShiftLeft', 'ShiftRight') && player.stamina > 3;
  if (axis.active) {
    const fatigue = 0.62 + clamp(player.stamina, 0, 100) / 260;
    const maxSpeed = player.baseSpeed * fatigue * (sprinting ? 1.38 : 1.0) * surgeSpeedMultiplier(match, player.team);
    const traction = player.slipTimer > 0 ? 0.34 : 1;
    player.vx += axis.x * 34 * traction * dt;
    player.vy += axis.y * 34 * traction * dt;
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > maxSpeed) {
      player.vx = (player.vx / speed) * maxSpeed;
      player.vy = (player.vy / speed) * maxSpeed;
    }
    player.dirX = axis.x;
    player.dirY = axis.y;
    if (sprinting) {
      player.stamina = clamp(player.stamina - dt * 4.8 * match.weather.stamina, 0, 100);
      noteSprint(match, dt);
    }
  }

  if (input.anyPressed('KeyQ')) switchSelectedPlayer(match);
  if (input.anyPressed('Digit1') && setTactic(match, 'home', 0)) noteTacticUsed(match, 'home', 0);
  if (input.anyPressed('Digit2') && setTactic(match, 'home', 1)) noteTacticUsed(match, 'home', 1);
  if (input.anyPressed('Digit3') && setTactic(match, 'home', 2)) noteTacticUsed(match, 'home', 2);
  if (input.anyPressed('KeyR')) {
    triggerKeeperRush(match, 'home');
    noteKeeperRush(match, 'home');
  }
  if (input.anyPressed('Space')) tryActivateSurge(match, 'home');
  if (input.anyPressed('KeyL', 'KeyV')) {
    if (startTackle(match, player)) match.stats.home.tackles += 1;
  }

  const ownsBall = match.ball.owner === player.id;
  if (ownsBall && input.anyPressed('KeyJ', 'KeyX')) performPass(match, player, 'short', aim);
  if (ownsBall && input.mouse.clicked) performPass(match, player, 'short', aim);
  if (!ownsBall && input.mouse.clicked && !input.anyPressed('KeyQ')) switchSelectedPlayer(match);
  if (ownsBall && input.anyPressed('KeyE')) performPass(match, player, 'through', aim);
  if (ownsBall && input.anyPressed('KeyF')) performPass(match, player, 'cross', aim);

  if (ownsBall && (input.anyDown('KeyK', 'KeyC') || input.mouse.rightDown)) {
    match.shotCharge = clamp(match.shotCharge + dt * 1.35, 0.18, 1);
  }
  if (ownsBall && (input.anyReleased('KeyK', 'KeyC') || input.mouse.rightReleased)) {
    performShoot(match, player, match.shotCharge || 0.36, aim);
    match.shotCharge = 0;
  }
  if (!ownsBall) match.shotCharge = 0;
}

function integratePlayers(match, dt) {
  for (const player of match.players) {
    if (!player.active || player.redCard) continue;
    if (player.tackleTimer > 0) {
      player.vx += player.slideX * 11 * dt;
      player.vy += player.slideY * 11 * dt;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    const drag = player.tackleTimer > 0 ? 0.48 : 0.16;
    player.vx *= Math.pow(drag, dt);
    player.vy *= Math.pow(drag, dt);
    player.x = clamp(player.x, 1.3, WORLD.width - 1.3);
    player.y = clamp(player.y, 1.4, WORLD.height - 1.4);

    const travelled = Math.hypot(player.vx, player.vy);
    const puddle = travelled > 5.8 ? puddleAt(match, player.x, player.y) : null;
    const slipChance = dt * (0.32 + (puddle?.depth ?? 0) * 0.35) * match.weather.slip * slipMultiplierFor(player);
    if (puddle && puddle.depth > 0.48 && player.slipCooldown <= 0 && match.rng() < slipChance) {
      player.slipTimer = 0.44;
      player.slipCooldown = 3.5;
      player.stamina = clamp(player.stamina - 3.5, 0, 100);
      player.vx *= 1.18;
      player.vy *= 1.18;
      burst(match, player.x, player.y, '#b9eee8', 9, 4.8, 0.55);
      spawnEffect(match, 'savetext', player.x, player.y - 1.2, { text: 'HYDROPLANE', color: '#a9eee2', life: 0.65, size: 0.55 });
      noteHydroplane(match, player);
      if (player.team === 'home') pushEvent(match, `${player.name} hydroplanes through a deep puddle`, 'hydration', 3.2);
    }
    const workRate = clamp(travelled / Math.max(1, player.baseSpeed), 0, 1.45);
    const weatherStamina = match.weather.stamina * staminaDrainMultiplierFor(player);
    if (travelled > 1.2) {
      player.stamina = clamp(player.stamina - dt * (0.22 + workRate * 0.42) * weatherStamina, 0, 100);
    } else {
      player.stamina = clamp(player.stamina + dt * 0.42, 0, 100);
    }
  }

  for (let i = 0; i < match.players.length; i++) {
    const a = match.players[i];
    if (!a.active || a.redCard) continue;
    for (let j = i + 1; j < match.players.length; j++) {
      const b = match.players[j];
      if (!b.active || b.redCard) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minimum = a.radius + b.radius;
      if (dist > 0.001 && dist < minimum) {
        const push = (minimum - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function takePossession(match, player) {
  const priorPass = match.ball.lastPass ? { ...match.ball.lastPass } : null;
  const completedPass = match.ball.lastPass?.targetId === player.id && !match.ball.lastPass.received
    ? { ...match.ball.lastPass }
    : null;
  match.ball.owner = player.id;
  match.ball.z = Math.min(match.ball.z, 0.12);
  match.ball.vx = player.vx * 0.55;
  match.ball.vy = player.vy * 0.55;
  match.ball.vz = 0;
  match.ball.lastTouch = player.id;
  match.ball.lastTouchTeam = player.team;
  match.ball.kickMeta = null;
  player.touches = (player.touches ?? 0) + 1;
  finishOffsideIfNeeded(match, player);
  noteUserPossession(match, player);
  notePossessionSurge(match, player, completedPass, priorPass);
  if (completedPass) {
    match.stats[player.team].passesCompleted += 1;
    if (completedPass.quality) {
      outcomeVerdict(match, player.x, player.y, `LANE COMPLETE ${completedPass.quality.percent}%`, 'passing evidence confirmed', '#8be28b');
    }
    noteCompletedPass(match, player, completedPass);
  } else if (priorPass?.quality) {
    const passer = match.players.find((candidate) => candidate.id === priorPass.passerId);
    if (passer && passer.team !== player.team) {
      match.stats[player.team].interceptions += 1;
      outcomeVerdict(match, player.x, player.y, `INTERCEPTED ${100 - priorPass.quality.percent}%`, 'passing lane punished', '#ff8d64');
    }
  }
  if (player.team === 'home') {
    for (const candidate of match.players) {
      candidate.selected = candidate.id === player.id;
      candidate.controlled = candidate.id === player.id;
    }
    match.selectedId = player.id;
  } else if (!selectedPlayer(match)) {
    switchSelectedPlayer(match);
  }
  spawnEffect(match, 'touchring', player.x, player.y, { color: '#e4fff7', life: 0.28, size: 0.75 });
}

function updateOwnedBall(match, dt) {
  const owner = ballOwner(match);
  if (!owner) return;
  const lead = owner.role === 'GK' ? 0.62 : 0.92;
  const side = owner.role === 'GK' ? 0.16 : 0.62;
  const targetX = owner.x + owner.dirX * lead - owner.dirY * side;
  const targetY = owner.y + owner.dirY * lead + owner.dirX * side;
  const glue = owner.controlled && match.userActive ? 18 : 13;
  match.ball.x += (targetX - match.ball.x) * clamp(glue * dt, 0, 1);
  match.ball.y += (targetY - match.ball.y) * clamp(glue * dt, 0, 1);
  match.ball.z = Math.max(0, match.ball.z - 8 * dt);
  match.ball.vx = owner.vx;
  match.ball.vy = owner.vy;
  match.ball.freeTime = 0;
  match.ball.trail.push({ x: match.ball.x, y: match.ball.y, z: match.ball.z, age: 0 });
  if (match.ball.trail.length > 9) match.ball.trail.shift();
}

function puddleAt(match, x, y) {
  return match.weather.puddles.find((puddle) => {
    const nx = (x - puddle.x) / puddle.rx;
    const ny = (y - puddle.y) / puddle.ry;
    return nx * nx + ny * ny < 1;
  }) ?? null;
}

function tryKeeperIntervention(match) {
  if (match.ball.owner) return;
  for (const side of ['home', 'away']) {
    const team = teamOf(match, side);
    const keeper = goalkeeper(team);
    if (!keeper) continue;
    const goalX = attackingGoalX(teamOf(match, side === 'home' ? 'away' : 'home'));
    const movingAtGoal = side === 'home' ? match.ball.vx < -4 : match.ball.vx > 4;
    const dist = Math.hypot(match.ball.x - keeper.x, match.ball.y - keeper.y);
    if (!movingAtGoal || dist > 2.45 || match.ball.z > 4.2) continue;
    const shotSpeed = Math.hypot(match.ball.vx, match.ball.vy);
    const keeperQuality = team.club.stats.keeper / 100;
    const catchChance = clamp(0.72 + keeperQuality * 0.25 + keeperCatchBonusFor(keeper) - shotSpeed * 0.012, 0.18, 0.9);
    match.stats[side].saves += 1;
    noteSave(match, keeper);
    noteSurgeSave(match, keeper);
    keeper.diveTimer = 0.62;
    keeper.diveDirection = Math.sign(match.ball.y - keeper.y) || (match.rng() > 0.5 ? 1 : -1);
    burst(match, keeper.x, keeper.y, team.club.colors.primary, 10, 5, 0.55);
    spawnEffect(match, 'savetext', keeper.x, keeper.y - 1.5, { text: 'SAVE', color: '#f7f1c7', life: 0.75, size: 1.1 });
    match.soundQueue.push({ name: 'save', intensity: 1 });
    if (match.rng() < catchChance) {
      takePossession(match, keeper);
    } else {
      match.ball.vx = (side === 'home' ? 1 : -1) * (7 + match.rng() * 6);
      match.ball.vy = (match.rng() - 0.5) * 13;
      match.ball.vz = Math.max(1.5, match.ball.vz * -0.2 + 2);
      match.ball.lastTouch = keeper.id;
      match.ball.lastTouchTeam = side;
    }
    return;
  }
}

function updateFreeBall(match, dt) {
  const ball = match.ball;
  if (ball.owner) {
    for (const point of ball.trail) point.age += dt;
    return;
  }
  ball.freeTime += dt;
  if (ball.lastPass) {
    ball.lastPass.age += dt;
    if (ball.lastPass.age > 5) ball.lastPass = null;
  }

  const windGrip = ball.z > 0.25 ? 1.4 : 0.38;
  ball.vx += match.weather.windX * windGrip * dt;
  ball.vy += match.weather.windY * windGrip * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 18.5 * dt;
  if (ball.z <= 0) {
    if (ball.vz < -3) {
      const puddle = puddleAt(match, ball.x, ball.y);
      if (puddle) {
        burst(match, ball.x, ball.y, '#a9ddd5', Math.floor(3 + puddle.depth * 7), 2.5 + puddle.depth * 2, 0.45);
        match.soundQueue.push({ name: 'splash', intensity: puddle.depth });
      }
    }
    ball.z = 0;
    ball.vz = Math.abs(ball.vz) > 2.2 ? -ball.vz * 0.34 : 0;
    const puddle = puddleAt(match, ball.x, ball.y);
    const frictionBase = puddle ? 0.72 - puddle.depth * 0.035 : 0.5;
    const friction = clamp(frictionBase + (match.weather.skid - 1) * 0.16, 0.38, 0.82);
    ball.vx *= Math.pow(friction, dt);
    ball.vy *= Math.pow(friction, dt);
  } else {
    ball.vx *= Math.pow(0.86, dt);
    ball.vy *= Math.pow(0.86, dt);
  }
  ball.vx += -ball.vy * ball.spin * 0.018 * dt;
  ball.vy += ball.vx * ball.spin * 0.014 * dt;
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, age: 0 });
  if (ball.trail.length > 14) ball.trail.shift();
  for (const point of ball.trail) point.age += dt;

  tryKeeperIntervention(match);
  if (match.ball.owner) return;

  const speed = Math.hypot(ball.vx, ball.vy);
  for (const player of match.players) {
    if (!player.active || player.redCard) continue;
    if (ball.freeTime < 0.22 && player.id === ball.lastTouch) continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    const passTarget = ball.lastPass?.targetId === player.id;
    const trapRadius = passTarget ? 1.85 : player.role === 'GK' ? 1.45 : 1.18;
    const speedLimit = passTarget ? 24 : player.role === 'GK' ? 15 : 10.5;
    if (dist < trapRadius && speed < speedLimit && ball.z < 2.2) {
      takePossession(match, player);
      break;
    }
  }
}

function resolveTackles(match) {
  const owner = ballOwner(match);
  if (!owner) return;
  for (const tackler of match.players) {
    if (!tackler.active || tackler.redCard || tackler.team === owner.team || tackler.tackleTimer <= 0) continue;
    const dist = Math.hypot(tackler.x - owner.x, tackler.y - owner.y);
    if (dist > 1.75 + tackleReachBonusFor(tackler)) continue;
    const approach = normalize(owner.x - tackler.x, owner.y - tackler.y);
    const frontness = approach.x * tackler.slideX + approach.y * tackler.slideY;
    const tacticRisk = TACTICS[teamOf(match, tackler.team).tacticIndex].risk;
    const foulChance = clamp(
      0.2 + (1 - frontness) * 0.25 + tacticRisk * 0.2 + foulRiskAdjustmentFor(tackler) + (owner.role === 'GK' ? 0.18 : 0),
      0.08,
      0.78,
    );
    tackler.tackleTimer = 0;
    if (match.rng() < foulChance) {
      callFoul(match, tackler, owner);
    } else {
      takePossession(match, tackler);
      noteCleanTackle(match, tackler);
      noteSurgeTackle(match, tackler);
      pushEvent(match, `${tackler.name} wins a clean wet-pitch strip`, 'tackle');
      burst(match, owner.x, owner.y, '#b8eee5', 9, 4.2, 0.5);
    }
    return;
  }
}

function callFoul(match, tackler, victim) {
  match.stats[tackler.team].fouls += 1;
  const severe = victim.role === 'FW' && Math.abs(victim.x - attackingGoalX(teamOf(match, victim.team))) < 20;
  const cardRoll = match.rng();
  let cardText = '';
  if (severe || cardRoll < 0.48) {
    tackler.yellowCards += 1;
    match.stats[tackler.team].yellow += 1;
    cardText = ` — yellow for ${tackler.name}`;
    spawnEffect(match, 'card', tackler.x, tackler.y - 1.4, { color: '#f4c22e', life: 1.2, size: 1.2 });
    match.soundQueue.push({ name: 'card', intensity: 1 });
    if (tackler.yellowCards >= 2 || severe) {
      tackler.redCard = true;
      tackler.active = false;
      match.stats[tackler.team].red += 1;
      cardText = ` — RED, ${tackler.name} leaves the pitch`;
      spawnEffect(match, 'card', tackler.x, tackler.y - 1.4, { color: '#e4382e', life: 1.4, size: 1.35 });
    }
  }
  pushEvent(match, `Foul: ${tackler.name} catches ${victim.name}${cardText}`, 'foul', 5.2);
  match.soundQueue.push({ name: 'whistle', intensity: 1 });
  match.phase = 'foul';
  match.phaseTime = 0;
  match.restart = { type: 'foul', x: victim.x, y: victim.y, team: victim.team, playerId: victim.id };
  match.banner = { title: 'FOUL IN THE RAIN', subtitle: cardText ? 'Referee reaches for the pocket' : 'Clean-risk tackle mistimed', color: '#f2c230', age: 0, ttl: MATCH.foulPause };
}

function callOffside(match, receiver) {
  pushEvent(match, `Offside-light: ${receiver.name} started beyond the rain line`, 'foul', 5.2);
  match.soundQueue.push({ name: 'whistle', intensity: 1 });
  match.phase = 'foul';
  match.phaseTime = 0;
  const defenseSide = receiver.team === 'home' ? 'away' : 'home';
  const defender = activePlayers(teamOf(match, defenseSide)).sort((a, b) => Math.hypot(a.x - receiver.x, a.y - receiver.y) - Math.hypot(b.x - receiver.x, b.y - receiver.y))[0];
  match.restart = { type: 'offside', x: receiver.x, y: receiver.y, team: defenseSide, playerId: defender?.id };
  match.banner = { title: 'OFFSIDE LIGHT', subtitle: 'Simplified lane whistle — restart with the defense', color: '#e97642', age: 0, ttl: MATCH.foulPause };
}

function applyRestart(match) {
  const restart = match.restart;
  if (!restart) return;
  const player = match.players.find((candidate) => candidate.id === restart.playerId && candidate.active) ?? activePlayers(teamOf(match, restart.team))[0];
  if (!player) return;
  player.x = clamp(restart.x, 3, WORLD.width - 3);
  player.y = clamp(restart.y, 3, WORLD.height - 3);
  player.vx = 0;
  player.vy = 0;
  match.ball.owner = null;
  match.ball.x = player.x + teamOf(match, restart.team).attackDirection * 0.8;
  match.ball.y = player.y;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  takePossession(match, player);
  noteRestartApplied(match);
  match.restart = null;
}

function scoreGoal(match, scoringSide) {
  const wasTrailing = scoringSide === 'home' && match.score.home < match.score.away;
  const kickMeta = match.ball.kickMeta;
  const scorer = match.players.find((player) => player.id === (kickMeta?.type === 'shot' ? kickMeta.playerId : match.ball.lastTouch))
    ?? match.players.find((player) => player.id === match.ball.lastTouch);
  match.score[scoringSide] += 1;
  if (scoringSide === 'home') noteGoalScored(match, scorer, kickMeta, wasTrailing);
  else noteOpponentGoal(match);
  noteSurgeGoal(match, scoringSide);
  match.shake = Math.max(match.shake, 0.42);
  const team = teamOf(match, scoringSide);
  match.replayEvidence = {
    pass: match.attackTrace?.pass ?? null,
    shot: match.attackTrace?.shot ?? null,
    goalX: match.ball.x,
    goalY: match.ball.y,
    scorerName: scorer?.name ?? team.club.short,
    quality: kickMeta?.quality ?? match.attackTrace?.shot?.quality ?? null,
    age: 0,
  };
  match.phase = 'goal';
  match.phaseTime = 0;
  match.kickoffTeam = scoringSide === 'home' ? 'away' : 'home';
  match.banner = {
    title: `GOAL — ${team.club.short}`,
    subtitle: `${team.club.name} make the flooded net ripple`,
    color: team.club.colors.primary,
    age: 0,
    ttl: MATCH.goalPause,
  };
  pushEvent(match, `${formatClock(match.clock)} GOAL ${team.club.name}: ${match.score.home}-${match.score.away}`, 'goal', 6);
  burst(match, match.ball.x, match.ball.y, team.club.colors.primary, 28, 8, 1.25);
  burst(match, match.ball.x, match.ball.y, '#e8fff7', 18, 5, 0.9);
  match.soundQueue.push({ name: 'goal', intensity: 1.25 });
  match.weather.lightning = Math.max(match.weather.lightning, 0.22);
}

function restartOutOfBounds(match, kind) {
  const ball = match.ball;
  const lastTeam = ball.lastTouchTeam ?? 'home';
  const centerY = WORLD.height / 2;
  let restartType = kind === 'sideline' ? 'throw-in' : 'goal-kick';
  let restartTeam = lastTeam === 'home' ? 'away' : 'home';
  let x = clamp(ball.x, 4, WORLD.width - 4);
  let y = clamp(ball.y, 3, WORLD.height - 3);

  if (kind === 'goal-line') {
    const rightEnd = ball.x > WORLD.width / 2;
    const defendingSide = rightEnd ? 'away' : 'home';
    const attackingSide = defendingSide === 'home' ? 'away' : 'home';
    const intoPitch = rightEnd ? -1 : 1;
    const goalX = rightEnd ? WORLD.width : 0;
    if (lastTeam === attackingSide) {
      restartTeam = defendingSide;
      restartType = 'goal-kick';
      x = goalX + intoPitch * 5.6;
      y = centerY + (ball.y < centerY ? -4.2 : 4.2);
    } else {
      restartTeam = attackingSide;
      restartType = 'corner';
      x = goalX + intoPitch * 1.55;
      y = ball.y < centerY ? 1.45 : WORLD.height - 1.45;
    }
  } else {
    y = ball.y < centerY ? 1.35 : WORLD.height - 1.35;
  }

  const candidates = activePlayers(teamOf(match, restartTeam))
    .filter((player) => player.role !== 'GK' || restartType === 'goal-kick')
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  const player = candidates[0];
  if (!player) return;
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.stamina = Math.max(24, player.stamina - 1.5);
  ball.x = x + teamOf(match, restartTeam).attackDirection * 0.55;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  takePossession(match, player);

  if (restartType === 'corner') {
    const team = teamOf(match, restartTeam);
    const intoPitch = team.attackDirection;
    const nearPostY = ball.y < centerY ? centerY - WORLD.goalWidth / 2 + 1.2 : centerY + WORLD.goalWidth / 2 - 1.2;
    const target = activePlayers(team)
      .filter((candidate) => candidate.id !== player.id && candidate.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - (ball.x + intoPitch * 8), a.y - nearPostY) - Math.hypot(b.x - (ball.x + intoPitch * 8), b.y - nearPostY))[0];
    if (target) {
      target.x = ball.x + intoPitch * 8.2;
      target.y = nearPostY;
      target.dirX = -intoPitch;
      target.dirY = ball.y < centerY ? 0.45 : -0.45;
      match.passLane = {
        x1: ball.x,
        y1: ball.y,
        x2: target.x,
        y2: target.y,
        targetId: target.id,
        type: 'cross',
        quality: { percent: 61, hint: 'NEAR POST' },
        age: 0,
        ttl: 4.5,
      };
    }
  }

  const label = restartType === 'corner'
    ? 'Corner restart — near-post lane marked'
    : restartType === 'throw-in'
      ? 'Wet throw-in — touchline possession'
      : 'Goal kick — keeper resets the flooded box';
  pushEvent(match, label, restartType === 'corner' ? 'lane' : 'info', 2.8);
}

function checkBoundariesAndGoals(match) {
  const ball = match.ball;
  if (ball.owner) return;
  const centerY = WORLD.height / 2;
  const inGoalMouth = Math.abs(ball.y - centerY) < WORLD.goalWidth / 2;
  if (ball.x < 0) {
    if (inGoalMouth && ball.z < 5.4) {
      scoreGoal(match, 'away');
      return;
    }
    if (ball.x < -1.2) restartOutOfBounds(match, 'goal-line');
  } else if (ball.x > WORLD.width) {
    if (inGoalMouth && ball.z < 5.4) {
      scoreGoal(match, 'home');
      return;
    }
    if (ball.x > WORLD.width + 1.2) restartOutOfBounds(match, 'goal-line');
  }
  if ((ball.y < -0.65 || ball.y > WORLD.height + 0.65) && match.phase === 'live') {
    restartOutOfBounds(match, 'sideline');
  }
}

function updateClockAndPauses(match, dt) {
  if (match.phase === 'live') {
    match.clock += dt * MATCH.clockScale;
    if (!match.hydrationDone && match.clock >= MATCH.hydrationSecond) {
      match.hydrationDone = true;
      match.phase = 'hydration';
      match.phaseTime = 0;
      const changes = [];
      for (const side of ['home', 'away']) {
        const substitution = makeSubstitution(teamOf(match, side), match);
        if (substitution) {
          changes.push(`${substitution.incoming.name} freshens ${teamOf(match, side).club.short}`);
          noteSubstitution(match, side);
        }
      }
      noteHydrationBreak(match);
      pushEvent(match, changes.length ? `Hydration break — ${changes.join(' · ')}` : 'Hydration break — both squads wave off changes', 'hydration', 5);
      match.banner = { title: 'HYDRATION BREAK', subtitle: 'Fresh legs, heavier rain, thirty seconds compressed', color: '#82ddd2', age: 0, ttl: MATCH.hydrationPause };
      match.soundQueue.push({ name: 'whistle', intensity: 1 });
    } else if (match.clock >= MATCH.virtualSeconds) {
      finishMatch(match);
    }
    return;
  }

  match.phaseTime += dt;
  if (match.banner) match.banner.age += dt;
  if (match.phase === 'goal' && match.phaseTime >= MATCH.goalPause) {
    resetForKickoff(match, match.kickoffTeam);
    match.phase = 'live';
    match.phaseTime = 0;
    match.banner = null;
    pushEvent(match, 'Instant restart after the goal', 'info', 2.5);
  } else if (match.phase === 'foul' && match.phaseTime >= MATCH.foulPause) {
    applyRestart(match);
    match.phase = 'live';
    match.phaseTime = 0;
    match.banner = null;
  } else if (match.phase === 'hydration' && match.phaseTime >= MATCH.hydrationPause) {
    match.phase = 'live';
    match.phaseTime = 0;
    match.banner = null;
  }
}

function finishMatch(match) {
  if (match.resultFinalized) return;
  match.clock = MATCH.virtualSeconds;
  match.phase = 'fulltime';
  match.phaseTime = 0;
  match.resultFinalized = true;
  const homeGoals = match.score.home;
  const awayGoals = match.score.away;
  const result = homeGoals > awayGoals ? 'WIN' : homeGoals < awayGoals ? 'LOSS' : 'DRAW';
  const userRow = match.season.table[match.userClubIndex];
  const opponentRow = match.season.table[match.opponentClubIndex];
  userRow.gf += homeGoals;
  userRow.ga += awayGoals;
  opponentRow.gf += awayGoals;
  opponentRow.ga += homeGoals;
  if (result === 'WIN') {
    userRow.points += 3;
    userRow.wins += 1;
    opponentRow.losses += 1;
  } else if (result === 'LOSS') {
    opponentRow.points += 3;
    opponentRow.wins += 1;
    userRow.losses += 1;
  } else {
    userRow.points += 1;
    opponentRow.points += 1;
    userRow.draws += 1;
    opponentRow.draws += 1;
  }
  simulateOtherFixture(match);
  if (match.season.fixtureIndex >= match.season.opponents.length - 1) {
    match.season.complete = true;
    const champion = [...match.season.table].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga))[0];
    match.season.championIndex = champion.clubIndex;
  }
  evaluateFulltimeFeats(match, result);
  match.banner = {
    title: `FULL TIME — ${result}`,
    subtitle: `${formatClock(match.clock)} final in the rain · season table updated`,
    color: result === 'WIN' ? '#f2c230' : result === 'DRAW' ? '#82ddd2' : '#e97642',
    age: 0,
    ttl: 99,
  };
  pushEvent(match, `Full time ${match.teams.home.club.short} ${homeGoals}-${awayGoals} ${match.teams.away.club.short} — ${result}`, 'result', 8);
  match.soundQueue.push({ name: 'whistle', intensity: 1 });
}

function simulateOtherFixture(match) {
  const playing = new Set([match.userClubIndex, match.opponentClubIndex]);
  const others = CLUBS.map((_, index) => index).filter((index) => !playing.has(index));
  if (others.length !== 2) return;
  const [a, b] = others;
  const goalsA = Math.floor(match.rng() * 3.2);
  const goalsB = Math.floor(match.rng() * 3.2);
  const rowA = match.season.table[a];
  const rowB = match.season.table[b];
  rowA.gf += goalsA;
  rowA.ga += goalsB;
  rowB.gf += goalsB;
  rowB.ga += goalsA;
  if (goalsA > goalsB) {
    rowA.points += 3;
    rowA.wins += 1;
    rowB.losses += 1;
  } else if (goalsB > goalsA) {
    rowB.points += 3;
    rowB.wins += 1;
    rowA.losses += 1;
  } else {
    rowA.points += 1;
    rowB.points += 1;
    rowA.draws += 1;
    rowB.draws += 1;
  }
}

export function createNextFixture(match) {
  const season = match.season;
  season.fixtureIndex += 1;
  const opponentClubIndex = season.opponents[season.fixtureIndex] ?? season.opponents[season.opponents.length - 1];
  return createMatch(season.userClubIndex, opponentClubIndex, season, match.seed + season.fixtureIndex * 733);
}

function updateTacticalCamera(match, dt) {
  if (match.phase === 'fulltime') {
    match.camera.zoom += (1 - match.camera.zoom) * clamp(dt * 4, 0, 1);
    match.camera.centerX += (WORLD.width / 2 - match.camera.centerX) * clamp(dt * 4, 0, 1);
    match.camera.centerY += (WORLD.height / 2 - match.camera.centerY) * clamp(dt * 4, 0, 1);
    return;
  }
  const ball = match.ball;
  const endZoneDistance = Math.min(ball.x, WORLD.width - ball.x);
  const targetZoom = endZoneDistance < 31 ? 1.28 : endZoneDistance < 42 ? 1.14 : 1;
  const goalSide = ball.x >= WORLD.width / 2 ? 1 : -1;
  const targetX = ball.x + goalSide * (targetZoom > 1.2 ? 2.2 : targetZoom > 1 ? 1.2 : 0);
  const targetY = ball.y * 0.92 + (WORLD.height / 2) * 0.08;
  const ease = clamp(dt * (targetZoom > match.camera.zoom ? 5.4 : 2.8), 0, 1);
  match.camera.zoom += (targetZoom - match.camera.zoom) * ease;
  match.camera.centerX += (targetX - match.camera.centerX) * ease;
  match.camera.centerY += (targetY - match.camera.centerY) * ease;
}

function updateWeather(match, dt) {
  match.weather.time += dt;
  match.weather.intensity = clamp(match.weather.base + Math.sin(match.weather.time * 0.19) * 0.24 + Math.sin(match.weather.time * 0.047) * 0.16, 0.45, 1.62);
  if (match.weather.time > match.weather.nextLightning) {
    match.weather.lightning = 0.24 + match.rng() * 0.28;
    match.weather.nextLightning = match.weather.time + match.weather.lightningEvery * (0.72 + match.rng() * 0.7);
  }
  match.weather.lightning = Math.max(0, match.weather.lightning - dt * 0.7);
  match.shake = Math.max(0, match.shake - dt * 1.8);
}

export function updateMatch(match, input, dt) {
  const step = clamp(dt, 0, 0.05);
  match.time += step;
  updateWeather(match, step);
  if (!match.directorLock) updateTacticalCamera(match, step);
  updateEvents(match, step);
  updateProgressionTimers(match, step);
  updateSurge(match, step);

  if (match.directorLock) {
    for (const point of match.ball.trail) point.age += step;
    return;
  }
  updateCooldowns(match, step);

  if (match.phase === 'live') {
    if (match.userActive) handleUserActions(match, input, step);
    updateAI(match, step);
    if (match.surge.away.meter >= 88 && match.ball.x < 62) tryActivateSurge(match, 'away');
    integratePlayers(match, step);
    updateOwnedBall(match, step);
    updateFreeBall(match, step);
    resolveTackles(match);
    if (match.pendingOffside) {
      const receiver = match.players.find((player) => player.id === match.pendingOffside.receiverId);
      match.pendingOffside = null;
      if (receiver) callOffside(match, receiver);
    }
    checkBoundariesAndGoals(match);
  } else {
    for (const point of match.ball.trail) point.age += step;
  }
  updateClockAndPauses(match, step);
}

export function exposeDebug(match) {
  const selected = selectedPlayer(match);
  return {
    clock: formatClock(match.clock),
    score: `${match.score.home}-${match.score.away}`,
    phase: match.phase,
    owner: ballOwner(match)?.name ?? 'free',
    selected: selected ? { name: selected.name, x: selected.x, y: selected.y, stamina: selected.stamina } : null,
    ball: { x: match.ball.x, y: match.ball.y, z: match.ball.z },
    surge: { meter: Math.round(match.surge.home.meter), active: Number(match.surge.home.active.toFixed(2)), chain: match.surge.home.chain },
    stats: { ...match.stats.home },
  };
}
