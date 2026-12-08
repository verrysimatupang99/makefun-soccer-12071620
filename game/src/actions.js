import { TACTICS, WORLD } from './config.js';
import { clamp, normalize, orientedX } from './math.js';
import { activePlayers, playerOpenness } from './teams.js';
import { burst, pushEvent, spawnEffect } from './events.js';
import {
  offsideGraceFor,
  passCooldownMultiplierFor,
  passLiftBonusFor,
  passSpeedMultiplierFor,
  shotLiftBonusFor,
  shotPowerMultiplierFor,
} from './traits.js';
import { surgeKickMultiplier } from './surge.js';
import { calculatePassLane, calculateShotWindow, calculateTackleDanger } from './quality.js';
import { outcomeVerdict, passVerdict, shotVerdict, tackleVerdict } from './diagnostics.js';

export function teamOf(match, side) {
  return match.teams[side];
}

export function opponentsOf(match, side) {
  return teamOf(match, side === 'home' ? 'away' : 'home');
}

export function selectedPlayer(match) {
  return match.players.find((player) => player.selected && player.active && !player.redCard) ?? null;
}

export function ballOwner(match) {
  if (!match.ball.owner) return null;
  return match.players.find((player) => player.id === match.ball.owner && player.active && !player.redCard) ?? null;
}

export function attackingGoalX(team) {
  return team.attackDirection === 1 ? WORLD.width : 0;
}

export function ownGoalX(team) {
  return team.attackDirection === 1 ? 0 : WORLD.width;
}

function passerTeam(match, player) {
  return teamOf(match, player.team);
}

function offsideAtRelease(match, passer, receiver) {
  const attacking = passerTeam(match, passer);
  const defenders = activePlayers(opponentsOf(match, passer.team));
  if (defenders.length < 2) return { offside: false, lineU: 1 };
  const sorted = defenders
    .map((defender) => orientedX(defender.x, attacking.attackDirection, WORLD.width))
    .sort((a, b) => b - a);
  const lineU = sorted[1] ?? 1;
  const receiverU = orientedX(receiver.x, attacking.attackDirection, WORLD.width);
  const ballU = orientedX(match.ball.x, attacking.attackDirection, WORLD.width);
  const grace = offsideGraceFor(receiver);
  const offside = receiverU > 0.5 && receiverU > lineU + 0.012 + grace && receiverU > ballU + 0.01;
  return { offside, lineU };
}

function markPassLane(match, player, targetX, targetY, target, type, quality = null) {
  match.passLane = {
    x1: player.x,
    y1: player.y,
    x2: targetX,
    y2: targetY,
    targetId: target?.id ?? null,
    type,
    quality,
    age: 0,
    ttl: type === 'short' ? 0.75 : 1.05,
  };
}

function qualityAdjustedDirection(match, direction, speed, type, quality) {
  const laneScore = quality?.score ?? 0.62;
  const baseError = type === 'shot' ? 0.17 : type === 'cross' ? 0.105 : 0.075;
  const rainError = clamp((match.weather.intensity - 0.75) * (type === 'shot' ? 0.045 : 0.022), 0, 0.05);
  const rushError = type === 'shot' ? clamp((speed - 25) * 0.0022, 0, 0.035) : 0;
  const error = baseError * (1 - laneScore) + rainError + rushError;
  const signed = (match.rng() * 2 - 1) * error;
  const cos = Math.cos(signed);
  const sin = Math.sin(signed);
  return {
    x: direction.x * cos - direction.y * sin,
    y: direction.x * sin + direction.y * cos,
    len: direction.len,
    errorDegrees: Math.abs(signed) * 180 / Math.PI,
    spinBias: signed * 11,
  };
}

function releaseBall(match, player, targetX, targetY, speed, lift, type, target = null, quality = null) {
  const rawDirection = normalize(targetX - player.x, targetY - player.y);
  if (rawDirection.len < 0.01) return false;
  const direction = qualityAdjustedDirection(match, rawDirection, speed, type, quality);
  match.ball.owner = null;
  match.ball.x = player.x + direction.x * 0.9;
  match.ball.y = player.y + direction.y * 0.9;
  match.ball.z = Math.max(0.08, match.ball.z);
  match.ball.vx = direction.x * speed + player.vx * 0.24;
  match.ball.vy = direction.y * speed + player.vy * 0.24;
  match.ball.vz = lift;
  match.ball.spin = (match.rng() - 0.5) * 5 + direction.spinBias;
  match.ball.lastTouch = player.id;
  match.ball.lastTouchTeam = player.team;
  match.ball.lastKickType = type;
  match.ball.kickMeta = {
    type,
    playerId: player.id,
    x: player.x,
    y: player.y,
    clock: match.clock,
    distanceToGoal: Math.hypot(player.x - attackingGoalX(teamOf(match, player.team)), player.y - WORLD.height / 2),
    quality,
    errorDegrees: direction.errorDegrees,
    setPieceType: match.setPiece?.type ?? null,
  };
  if (type === 'shot') {
    match.attackTrace = {
      ...(match.attackTrace ?? {}),
      shot: { x: player.x, y: player.y, targetX, targetY, quality, clock: match.clock, playerId: player.id },
    };
  } else {
    match.attackTrace = {
      pass: { x1: player.x, y1: player.y, x2: targetX, y2: targetY, type, quality, clock: match.clock, playerId: player.id, targetId: target?.id ?? null },
    };
  }
  if (target) {
    const offside = type === 'short' || type === 'through' ? offsideAtRelease(match, player, target) : { offside: false, lineU: 1 };
    match.ball.lastPass = {
      passerId: player.id,
      targetId: target.id,
      type,
      x1: player.x,
      y1: player.y,
      x2: targetX,
      y2: targetY,
      offside: offside.offside,
      lineU: offside.lineU,
      quality,
      age: 0,
      received: false,
    };
  } else {
    match.ball.lastPass = null;
  }
  markPassLane(match, player, targetX, targetY, target, type, quality);
  spawnEffect(match, 'splashring', match.ball.x, match.ball.y, { color: '#b9eee8', life: 0.45, size: 1.1 });
  match.soundQueue.push({ name: 'kick', intensity: clamp(speed / 28, 0.35, 1.3) });
  return true;
}

export function choosePassTarget(match, player, type = 'short', inputDirection = null) {
  const team = teamOf(match, player.team);
  const opponents = activePlayers(opponentsOf(match, player.team));
  const candidates = activePlayers(team).filter((mate) => mate.id !== player.id && mate.role !== 'GK');
  if (candidates.length === 0) return null;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of candidates) {
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (type === 'short' && (dist < 4 || dist > 30)) continue;
    if (type === 'through' && dist < 7) continue;
    const mateU = orientedX(mate.x, team.attackDirection, WORLD.width);
    const playerU = orientedX(player.x, team.attackDirection, WORLD.width);
    const advance = mateU - playerU;
    const openness = playerOpenness(mate, opponents, match.ball);
    let score = openness * 2.1 + advance * 2.3 - Math.abs(dist - 16) * 0.035;
    if (inputDirection?.active) {
      const passDir = normalize(dx, dy);
      score += (passDir.x * inputDirection.x + passDir.y * inputDirection.y) * 2.8;
    }
    if (type === 'through') score += advance * 3.4 + (mate.role === 'FW' ? 0.8 : 0);
    if (type === 'cross') {
      const goalX = attackingGoalX(team);
      const boxDistance = Math.abs(mate.x - goalX);
      score += (18 - Math.min(18, boxDistance)) * 0.13 + (1 - Math.abs(mate.y - WORLD.height / 2) / 34) * 0.8;
    }
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best ?? candidates[0];
}

export function performPass(match, player, type = 'short', inputDirection = null, targetOverride = null) {
  if (match.ball.owner !== player.id || player.passCooldown > 0) return false;
  const team = teamOf(match, player.team);
  const target = targetOverride ?? choosePassTarget(match, player, type, inputDirection);
  if (!target) return false;
  let targetX = target.x + target.vx * 0.28;
  let targetY = target.y + target.vy * 0.28;
  let speed = 18.5;
  let lift = 0.8;
  if (type === 'through') {
    const lead = 5.5 + match.rng() * 3.5;
    targetX += team.attackDirection * lead;
    targetY += (target.y < WORLD.height / 2 ? -1 : 1) * 1.7;
    speed = 21.5;
    lift = 0.5;
  } else if (type === 'cross') {
    const goalX = attackingGoalX(team);
    targetX = goalX - team.attackDirection * (7.5 + match.rng() * 4);
    targetY = WORLD.height / 2 + (match.rng() - 0.5) * 8;
    speed = 20.5;
    lift = 5.4;
  }
  targetX = clamp(targetX, 1.5, WORLD.width - 1.5);
  targetY = clamp(targetY, 1.5, WORLD.height - 1.5);
  speed *= passSpeedMultiplierFor(player, type) * surgeKickMultiplier(match, player.team);
  lift += passLiftBonusFor(player, type);
  const quality = calculatePassLane(match, player, target, type, targetX, targetY);
  const ok = releaseBall(match, player, targetX, targetY, speed, lift, type, target, quality);
  if (ok && player.team === 'home') passVerdict(match, player, quality, type);
  if (ok) {
    player.passCooldown = (type === 'short' ? 0.34 : 0.55) * passCooldownMultiplierFor(player);
    match.stats[player.team].passes += 1;
    if (player.team === 'home') match.userTeamHint = type;
  }
  return ok;
}

export function performShoot(match, player, power = 0.65, inputDirection = null) {
  if (match.ball.owner !== player.id) return false;
  const team = teamOf(match, player.team);
  const goalX = attackingGoalX(team);
  const keeper = opponentsOf(match, player.team).players.find((candidate) => candidate.role === 'GK' && candidate.active);
  const cornerOffset = player.y < WORLD.height / 2 ? 4.3 : -4.3;
  let targetY = WORLD.height / 2 + cornerOffset * (0.45 + power * 0.55);
  if (keeper) targetY += clamp((WORLD.height / 2 - keeper.y) * 0.18, -2.2, 2.2);
  if (inputDirection?.active) targetY += inputDirection.y * 5.5;
  const targetX = goalX + team.attackDirection * 1.5;
  const charged = clamp(power, 0.22, 1);
  const speed = (22 + charged * 13) * shotPowerMultiplierFor(player) * surgeKickMultiplier(match, player.team);
  const lift = 2.8 + charged * 4.6 + shotLiftBonusFor(player);
  const quality = calculateShotWindow(match, player);
  const ok = releaseBall(match, player, targetX, targetY, speed, lift, 'shot', null, quality);
  if (ok && player.team === 'home') shotVerdict(match, player, quality, charged);
  if (ok) {
    match.stats[player.team].shots += 1;
    match.shotFlash = { playerId: player.id, power: charged, quality, age: 0, ttl: 0.7 };
    burst(match, player.x, player.y, team.club.colors.primary, 8, 4.5, 0.55);
  }
  return ok;
}

export function startTackle(match, player) {
  if (!player.active || player.redCard || player.tackleCooldown > 0) return false;
  const direction = normalize(player.dirX, player.dirY);
  const facing = direction.len > 0.01 ? direction : { x: teamOf(match, player.team).attackDirection, y: 0 };
  player.tackleTimer = 0.26;
  player.tackleCooldown = 0.92;
  player.slideX = facing.x;
  player.slideY = facing.y;
  player.vx += facing.x * 8.5;
  player.vy += facing.y * 8.5;
  spawnEffect(match, 'splashring', player.x, player.y, { color: '#a8e1d9', life: 0.42, size: 1.35 });
  const owner = ballOwner(match);
  if (player.team === 'home' && owner && owner.team !== player.team) {
    tackleVerdict(match, player, calculateTackleDanger(match, player, owner));
  }
  match.soundQueue.push({ name: 'splash', intensity: 0.8 });
  return true;
}

export function switchSelectedPlayer(match) {
  const userTeam = teamOf(match, 'home');
  const candidates = activePlayers(userTeam)
    .sort((a, b) => {
      const da = Math.hypot(a.x - match.ball.x, a.y - match.ball.y) + (a.role === 'GK' ? 14 : 0);
      const db = Math.hypot(b.x - match.ball.x, b.y - match.ball.y) + (b.role === 'GK' ? 14 : 0);
      return da - db;
    });
  if (candidates.length === 0) return null;
  const currentIndex = candidates.findIndex((player) => player.id === match.selectedId);
  const next = candidates[(currentIndex + 1 + candidates.length) % candidates.length] ?? candidates[0];
  for (const player of match.players) {
    player.selected = player.id === next.id;
    player.controlled = player.id === next.id;
  }
  match.selectedId = next.id;
  spawnEffect(match, 'switchring', next.x, next.y, { color: '#f2c230', life: 0.45, size: 1.2 });
  return next;
}

export function setTactic(match, side, tacticIndex) {
  const team = teamOf(match, side);
  if (team.tacticIndex === tacticIndex) return false;
  team.tacticIndex = tacticIndex;
  const tactic = TACTICS[tacticIndex];
  pushEvent(match, `${team.club.short} shape: ${tactic.name}`, side === 'home' ? 'tactic' : 'info');
  match.tacticFlash = { side, index: tacticIndex, age: 0, ttl: 1.15 };
  return true;
}

export function triggerKeeperRush(match, side) {
  const team = teamOf(match, side);
  team.keeperRushTimer = 1.85;
  pushEvent(match, `${team.club.short} keeper rushes the lane`, 'keeper');
  return true;
}

export function finishOffsideIfNeeded(match, receiver) {
  const pass = match.ball.lastPass;
  if (!pass || pass.received || pass.targetId !== receiver.id) return false;
  pass.received = true;
  if (!pass.offside) return false;
  match.pendingOffside = { receiverId: receiver.id, team: receiver.team };
  return true;
}
