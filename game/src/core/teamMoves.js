import { WORLD } from '../config.js';
import { clamp, normalize, orientedX, pulse } from '../math.js';
import { activePlayers, makeSubstitution } from '../teams.js';
import { ballOwner, choosePassTarget, opponentsOf, performPass, teamOf } from '../actions.js';
import { awardFeat } from '../progression.js';
import { burst, pushEvent, spawnEffect } from '../events.js';

function createSideMoveState() {
  return {
    oneTwo: null,
    oneTwoCooldown: 0,
    feintCooldown: 0,
    overlap: null,
    overlapCooldown: 0,
    pressureTrapTimer: 0,
    pressureTrapCooldown: 0,
    pressureTrapStartPossession: null,
    highLineTimer: 0,
    highLineCooldown: 0,
    manualSubCooldown: 0,
  };
}

export function createTeamMoves() {
  return { home: createSideMoveState(), away: createSideMoveState() };
}

function markCommand(match, side, commandId) {
  if (side !== 'home' || !match.progress) return;
  if (!match.progress.teamMovesUsed) match.progress.teamMovesUsed = new Set();
  match.progress.teamMovesUsed.add(commandId);
  if (match.progress.teamMovesUsed.size >= 5) awardFeat(match, 'command-summit');
}

function playerById(match, id) {
  return match.players.find((player) => player.id === id && player.active && !player.redCard) ?? null;
}

export function tryOneTwo(match, player) {
  const state = match.teamMoves?.[player.team];
  if (!state || match.ball.owner !== player.id || state.oneTwoCooldown > 0 || player.passCooldown > 0) return false;
  const wall = choosePassTarget(match, player, 'short', null);
  if (!wall) return false;
  const team = teamOf(match, player.team);
  const originalX = player.x;
  const originalY = player.y;
  if (!performPass(match, player, 'short', null, wall)) return false;

  state.oneTwo = {
    passerId: player.id,
    wallId: wall.id,
    stage: 'out',
    age: 0,
    timer: 2.15,
    x1: originalX,
    y1: originalY,
  };
  state.oneTwoCooldown = 5.8;
  player.runCommand = {
    type: 'one-two-return',
    targetX: clamp(player.x + team.attackDirection * 10.5, 3, WORLD.width - 3),
    targetY: clamp(player.y + (player.y < WORLD.height / 2 ? -3.8 : 3.8), 4, WORLD.height - 4),
    timer: 1.65,
    ttl: 1.65,
  };
  markCommand(match, player.team, 'one-two');
  pushEvent(match, `${player.name} calls the one-two — first return lane is live`, 'lane', 3.2);
  spawnEffect(match, 'verdict', player.x, player.y, { text: 'ONE-TWO CALL', detail: 'run beyond the wall', color: '#f6d56a', life: 0.9, size: 0.76 });
  return true;
}

export function tryStepOverFeint(match, player, axis = null) {
  const state = match.teamMoves?.[player.team];
  if (!state || match.ball.owner !== player.id || state.feintCooldown > 0 || player.stamina < 8) return false;
  const team = teamOf(match, player.team);
  const opponents = activePlayers(opponentsOf(match, player.team));
  const nearest = opponents
    .map((opponent) => ({ opponent, distance: Math.hypot(opponent.x - player.x, opponent.y - player.y) }))
    .sort((a, b) => a.distance - b.distance)[0];
  const facing = normalize(axis?.active ? axis.x : player.dirX, axis?.active ? axis.y : player.dirY);
  const baseX = facing.len > 0.1 ? facing.x : team.attackDirection;
  const baseY = facing.len > 0.1 ? facing.y : 0;
  const perpX = -baseY;
  const perpY = baseX;
  let side = player.y < WORLD.height / 2 ? -1 : 1;
  if (nearest) {
    const opponentSide = (nearest.opponent.x - player.x) * perpX + (nearest.opponent.y - player.y) * perpY;
    side = opponentSide >= 0 ? -1 : 1;
  }

  player.vx += baseX * 4.5 + perpX * side * 12.5;
  player.vy += baseY * 4.5 + perpY * side * 12.5;
  player.dirX = normalize(baseX + perpX * side * 0.7, baseY + perpY * side * 0.7).x;
  player.dirY = normalize(baseX + perpX * side * 0.7, baseY + perpY * side * 0.7).y;
  player.stamina = clamp(player.stamina - 6.5, 0, 100);
  player.feintTimer = 0.54;
  state.feintCooldown = 2.6;

  let beaten = 0;
  for (const opponent of opponents) {
    const distance = Math.hypot(opponent.x - player.x, opponent.y - player.y);
    if (distance > 4.4) continue;
    opponent.feintedTimer = Math.max(opponent.feintedTimer ?? 0, 0.82);
    beaten += 1;
    spawnEffect(match, 'splashring', opponent.x, opponent.y, { color: '#ffdf68', life: 0.5, size: 0.9 });
  }
  burst(match, player.x, player.y, '#f6d56a', 7 + beaten * 3, 4.8, 0.42);
  spawnEffect(match, 'verdict', player.x, player.y, {
    text: beaten ? `STEP OVER — ${beaten} BEATEN` : 'STEP OVER',
    detail: beaten ? 'defender reaction delayed' : 'space created',
    color: '#f6d56a',
    life: 0.95,
    size: 0.78,
  });
  if (beaten) awardFeat(match, 'step-over');
  markCommand(match, player.team, 'feint');
  pushEvent(match, `${player.name} sells a wet-boot step-over`, 'tackle', 2.6);
  match.soundQueue.push({ name: 'splash', intensity: 0.75 });
  return true;
}

export function tryCallOverlap(match, side) {
  const state = match.teamMoves?.[side];
  const owner = ballOwner(match);
  if (!state || !owner || owner.team !== side || state.overlapCooldown > 0) return false;
  const team = teamOf(match, side);
  const candidates = activePlayers(team)
    .filter((player) => player.id !== owner.id && player.role !== 'GK')
    .map((player) => {
      const lateral = Math.abs(player.y - owner.y);
      const advance = orientedX(player.x, team.attackDirection, WORLD.width) - orientedX(owner.x, team.attackDirection, WORLD.width);
      const roleScore = player.role === 'MF' ? 0.7 : player.role === 'FW' ? 0.5 : 0.25;
      return { player, score: lateral * 0.12 + Math.max(0, advance) * 2 + roleScore };
    })
    .sort((a, b) => b.score - a.score);
  const runner = candidates[0]?.player;
  if (!runner) return false;
  const wideY = owner.y < WORLD.height / 2 ? 6.2 : WORLD.height - 6.2;
  const targetX = clamp(owner.x + team.attackDirection * (13 + match.rng() * 5), 4, WORLD.width - 4);
  const targetY = clamp(wideY + (match.rng() - 0.5) * 3.5, 3.5, WORLD.height - 3.5);
  runner.runCommand = { type: 'overlap', targetX, targetY, timer: 3.3, ttl: 3.3 };
  state.overlap = { runnerId: runner.id, targetX, targetY, timer: 3.3, ttl: 3.3 };
  state.overlapCooldown = 7.4;
  markCommand(match, side, 'overlap');
  pushEvent(match, `${runner.name} overlaps outside — hit the wide channel`, 'lane', 3.4);
  spawnEffect(match, 'verdict', runner.x, runner.y, { text: 'OVERLAP RUN', detail: 'wide lane opening', color: '#82ddd2', life: 0.9, size: 0.72 });
  return true;
}

export function tryPressureTrap(match, side) {
  const state = match.teamMoves?.[side];
  if (!state || state.pressureTrapCooldown > 0) return false;
  const owner = ballOwner(match);
  state.pressureTrapTimer = 2.85;
  state.pressureTrapCooldown = 8.2;
  state.pressureTrapStartPossession = owner?.team ?? null;
  markCommand(match, side, 'pressure-trap');
  const team = teamOf(match, side);
  pushEvent(match, `${team.club.short} spring the two-player monsoon trap`, 'tactic', 3.1);
  spawnEffect(match, 'verdict', match.ball.x, match.ball.y, { text: 'PRESSURE TRAP', detail: 'two hunters converge', color: '#ffdf68', life: 0.95, size: 0.78 });
  match.soundQueue.push({ name: 'whistle', intensity: 0.35 });
  return true;
}

export function tryHighLineTrap(match, side) {
  const state = match.teamMoves?.[side];
  if (!state || state.highLineCooldown > 0) return false;
  state.highLineTimer = 2.55;
  state.highLineCooldown = 9.4;
  markCommand(match, side, 'high-line');
  const team = teamOf(match, side);
  pushEvent(match, `${team.club.short} step up — high-line trap for three seconds`, 'tactic', 3.2);
  spawnEffect(match, 'verdict', match.ball.x, match.ball.y, { text: 'HIGH LINE', detail: 'offside-light risk rises', color: '#82ddd2', life: 0.9, size: 0.76 });
  return true;
}

export function tryManualSubstitution(match, side) {
  const state = match.teamMoves?.[side];
  if (!state || state.manualSubCooldown > 0) return false;
  const team = teamOf(match, side);
  const substitution = makeSubstitution(team, match, { force: true });
  state.manualSubCooldown = 2.5;
  if (!substitution) {
    if (side === 'home') pushEvent(match, 'No fresh rain reserve is available', 'info', 2.5);
    return false;
  }
  markCommand(match, side, 'manual-sub');
  pushEvent(match, `${substitution.incoming.name} replaces ${substitution.outgoing.name} — fresh legs in the rain`, 'hydration', 4.2);
  spawnEffect(match, 'verdict', substitution.incoming.x, substitution.incoming.y, { text: 'RAIN RESERVE', detail: `${Math.round(substitution.outgoing.stamina)}% → ${Math.round(substitution.incoming.stamina)}%`, color: '#a9eee2', life: 1.05, size: 0.78 });
  match.soundQueue.push({ name: 'card', intensity: 0.5 });
  return true;
}

function updateOneTwo(match, side, state, dt) {
  const oneTwo = state.oneTwo;
  if (!oneTwo) return;
  oneTwo.age += dt;
  oneTwo.timer -= dt;
  const owner = ballOwner(match);
  const passer = playerById(match, oneTwo.passerId);
  const wall = playerById(match, oneTwo.wallId);
  if (!passer || !wall || oneTwo.timer <= 0 || (owner && owner.team !== side)) {
    state.oneTwo = null;
    return;
  }
  if (oneTwo.stage === 'out' && owner?.id === wall.id && oneTwo.age > 0.28) {
    if (performPass(match, wall, 'short', null, passer)) {
      oneTwo.stage = 'return';
      oneTwo.timer = 1.25;
    } else {
      state.oneTwo = null;
    }
    return;
  }
  if (oneTwo.stage === 'return' && owner?.id === passer.id) {
    awardFeat(match, 'wall-pass');
    spawnEffect(match, 'verdict', passer.x, passer.y, { text: 'ONE-TWO COMPLETE', detail: 'defense split open', color: '#f6d56a', life: 1.0, size: 0.82 });
    pushEvent(match, `${passer.name} collects the return wall pass`, 'lane', 2.6);
    state.oneTwo = null;
  }
}

function updateOverlap(match, side, state, dt) {
  const overlap = state.overlap;
  if (!overlap) return;
  overlap.timer -= dt;
  const owner = ballOwner(match);
  if (owner?.id === overlap.runnerId && owner.team === side) {
    awardFeat(match, 'overlap-runner');
    spawnEffect(match, 'verdict', owner.x, owner.y, { text: 'OVERLAP FOUND', detail: 'wide runner receives', color: '#82ddd2', life: 0.95, size: 0.78 });
    state.overlap = null;
    return;
  }
  if (overlap.timer <= 0) state.overlap = null;
}

function updatePressureTrap(match, side, state) {
  if (state.pressureTrapTimer <= 0) return;
  const owner = ballOwner(match);
  if (owner?.team === side && state.pressureTrapStartPossession && state.pressureTrapStartPossession !== side) {
    awardFeat(match, 'trap-sprung');
    spawnEffect(match, 'verdict', owner.x, owner.y, { text: 'TRAP SPRUNG', detail: 'possession won by the trap', color: '#ffdf68', life: 0.95, size: 0.8 });
    state.pressureTrapTimer = Math.min(state.pressureTrapTimer, 0.45);
    state.pressureTrapStartPossession = null;
  }
}

export function noteOffsideTrapSuccess(match, defenseSide) {
  const state = match.teamMoves?.[defenseSide];
  if (!state || state.highLineTimer <= 0) return;
  awardFeat(match, 'high-line-whistle');
  state.highLineTimer = Math.min(state.highLineTimer, 0.4);
}

export function updateTeamMoves(match, dt) {
  if (!match.teamMoves) return;
  for (const player of match.players) {
    player.feintTimer = Math.max(0, (player.feintTimer ?? 0) - dt);
    player.feintedTimer = Math.max(0, (player.feintedTimer ?? 0) - dt);
    if (player.runCommand) {
      player.runCommand.timer -= dt;
      if (player.runCommand.timer <= 0) player.runCommand = null;
    }
  }
  for (const side of ['home', 'away']) {
    const state = match.teamMoves[side];
    state.oneTwoCooldown = Math.max(0, state.oneTwoCooldown - dt);
    state.feintCooldown = Math.max(0, state.feintCooldown - dt);
    state.overlapCooldown = Math.max(0, state.overlapCooldown - dt);
    state.pressureTrapCooldown = Math.max(0, state.pressureTrapCooldown - dt);
    state.highLineCooldown = Math.max(0, state.highLineCooldown - dt);
    state.manualSubCooldown = Math.max(0, state.manualSubCooldown - dt);
    state.pressureTrapTimer = Math.max(0, state.pressureTrapTimer - dt);
    state.highLineTimer = Math.max(0, state.highLineTimer - dt);
    updateOneTwo(match, side, state, dt);
    updateOverlap(match, side, state, dt);
    updatePressureTrap(match, side, state);
  }
}

export function teamMovePulse(match, side) {
  const state = match.teamMoves?.[side];
  if (!state) return 0;
  return Math.max(state.pressureTrapTimer / 2.85, state.highLineTimer / 2.55) + pulse(match.time, 1.2) * 0.08;
}
