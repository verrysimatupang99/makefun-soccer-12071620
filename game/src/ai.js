import { ROLE_BASE, TACTICS, WORLD } from './config.js';
import { absoluteX, clamp, normalize, orientedX } from './math.js';
import { activePlayers, goalkeeper } from './teams.js';
import { ballOwner, choosePassTarget, opponentsOf, ownGoalX, performPass, performShoot, startTackle, teamOf } from './actions.js';
import { recoveryUrgencyBonusFor } from './traits.js';
import { surgeSpeedMultiplier } from './surge.js';

export function steerPlayer(player, targetX, targetY, dt, urgency = 1, speedScale = 1) {
  const desired = normalize(targetX - player.x, targetY - player.y);
  if (desired.len < 0.18) {
    player.vx *= Math.pow(0.02, dt);
    player.vy *= Math.pow(0.02, dt);
    return;
  }
  const fatigue = 0.62 + clamp(player.stamina, 0, 100) / 260;
  const traction = player.slipTimer > 0 ? 0.38 : 1;
  const reaction = player.feintedTimer > 0 ? 0.48 : 1;
  const maxSpeed = player.baseSpeed * fatigue * speedScale * clamp(urgency, 0.45, 1.35) * reaction;
  const accel = 24 * urgency * traction * reaction;
  player.vx += desired.x * accel * dt;
  player.vy += desired.y * accel * dt;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > maxSpeed) {
    player.vx = (player.vx / speed) * maxSpeed;
    player.vy = (player.vy / speed) * maxSpeed;
  }
  if (speed > 0.8) {
    player.dirX = player.vx / speed;
    player.dirY = player.vy / speed;
  }
}

function laneY(role, laneIndex, ballY, widthScale) {
  const lanes = ROLE_BASE[role].lanes;
  const baseLane = lanes[laneIndex % lanes.length];
  const widthCenter = 0.5 + (baseLane - 0.5) * widthScale;
  return clamp((widthCenter * 0.68 + (ballY / WORLD.height) * 0.32) * WORLD.height, 4, WORLD.height - 4);
}

function anchorFor(match, team, player, possessionSide) {
  const tactic = TACTICS[team.tacticIndex];
  const direction = team.attackDirection;
  const ballU = clamp(orientedX(match.ball.x, direction, WORLD.width), 0, 1);
  const roleU = ROLE_BASE[player.role].u;
  let teamShape = tactic.line;
  if (possessionSide === team.side) teamShape += 0.09;
  if (possessionSide && possessionSide !== team.side) teamShape -= 0.08;
  if (!possessionSide) teamShape -= 0.02;
  let u = roleU * 0.56 + teamShape * 0.28 + ballU * 0.16;
  if (possessionSide === team.side && player.role === 'FW') u += 0.1;
  if (possessionSide !== team.side && player.role === 'FW') u -= 0.05;
  u = clamp(u, player.role === 'GK' ? 0.025 : 0.08, player.role === 'GK' ? 0.1 : 0.9);
  return {
    x: absoluteX(u, direction, WORLD.width),
    y: laneY(player.role, player.laneIndex, match.ball.y, tactic.width),
  };
}

function nearestToBall(teamPlayers, ball, excludeGk = false) {
  const sorted = teamPlayers
    .filter((player) => player.active && !player.redCard && (!excludeGk || player.role !== 'GK'))
    .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  return sorted;
}

function updateGoalkeeper(match, team, keeper, dt) {
  const ownX = ownGoalX(team);
  const ballDistance = Math.hypot(match.ball.x - ownX, match.ball.y - WORLD.height / 2);
  const rush = team.keeperRushTimer > 0 || ballDistance < 15;
  const advance = rush ? clamp(4.5 + (1.85 - Math.max(0, team.keeperRushTimer)) * 3, 4.5, 10) : 1.1;
  const targetX = clamp(ownX + team.attackDirection * advance, Math.min(ownX, ownX + team.attackDirection * 11), Math.max(ownX, ownX + team.attackDirection * 11));
  const lateral = clamp((match.ball.y - WORLD.height / 2) * 0.62, -WORLD.goalWidth * 0.42, WORLD.goalWidth * 0.42);
  const targetY = WORLD.height / 2 + lateral;
  steerPlayer(keeper, targetX, targetY, dt, rush ? 1.18 : 0.72, (rush ? 1.0 : 0.76) * surgeSpeedMultiplier(match, team.side));
  if (match.ball.owner === keeper.id) {
    team.aiDecisionTimer -= dt;
    if (team.aiDecisionTimer <= 0) {
      performPass(match, keeper, match.rng() > 0.68 ? 'cross' : 'short', null);
      team.aiDecisionTimer = 1.1 + match.rng() * 0.7;
    }
  }
}

function decideWithBall(match, player, dt) {
  const team = teamOf(match, player.team);
  team.aiDecisionTimer -= dt;
  const direction = team.attackDirection;
  const goalDistance = Math.hypot(player.x - (direction === 1 ? WORLD.width : 0), player.y - WORLD.height / 2);
  const pressure = nearestToBall(activePlayers(opponentsOf(match, player.team)), player, false)[0];
  const pressureDistance = pressure ? Math.hypot(pressure.x - player.x, pressure.y - player.y) : 99;

  if (goalDistance < 23 && team.aiDecisionTimer <= 0) {
    performShoot(match, player, clamp(0.54 + match.rng() * 0.42 + (23 - goalDistance) * 0.01, 0.5, 1));
    team.aiDecisionTimer = 0.8 + match.rng() * 0.7;
    return;
  }
  if ((team.aiDecisionTimer <= 0 || pressureDistance < 2.1) && player.passCooldown <= 0) {
    const typeRoll = match.rng();
    const type = typeRoll > 0.86 ? 'cross' : typeRoll > 0.66 ? 'through' : 'short';
    const target = choosePassTarget(match, player, type, null);
    if (target && performPass(match, player, type, null, target)) {
      team.aiDecisionTimer = 0.7 + match.rng() * 0.85;
      return;
    }
  }

  const sidelineBias = player.y < WORLD.height * 0.5 ? -5 : 5;
  const targetX = clamp(player.x + direction * (7 + match.rng() * 3), 3, WORLD.width - 3);
  const targetY = clamp(WORLD.height / 2 + sidelineBias + Math.sin(match.time * 0.7 + player.squadIndex) * 5, 4, WORLD.height - 4);
  steerPlayer(player, targetX, targetY, dt, 1.0, 0.9);
}

export function updateTeamAI(match, team, dt) {
  const opponentSide = team.side === 'home' ? 'away' : 'home';
  const opponent = teamOf(match, opponentSide);
  const owner = ballOwner(match);
  const possessionSide = owner?.team ?? null;
  const players = activePlayers(team);
  const keeper = goalkeeper(team);
  if (keeper) updateGoalkeeper(match, team, keeper, dt);

  const userControlled = team.side === 'home' && match.userActive ? players.find((player) => player.controlled) : null;
  const moves = match.teamMoves?.[team.side];
  const trapActive = (moves?.pressureTrapTimer ?? 0) > 0 && possessionSide === opponentSide;
  const basePressCount = possessionSide === opponentSide ? (TACTICS[team.tacticIndex].pressing > 1 ? 2 : 1) : 1;
  const pressers = nearestToBall(players, match.ball, true).slice(0, trapActive ? 2 : basePressCount);

  for (const player of players) {
    if (player.role === 'GK') continue;
    if (userControlled?.id === player.id) continue;
    if (owner?.id === player.id) {
      if (team.side === 'away' || !match.userActive) decideWithBall(match, player, dt);
      continue;
    }

    if (player.runCommand) {
      const commandBoost = player.runCommand.type === 'overlap' ? 1.18 : 1.08;
      steerPlayer(player, player.runCommand.targetX, player.runCommand.targetY, dt, commandBoost, 1.04 * surgeSpeedMultiplier(match, team.side));
      continue;
    }

    const anchor = anchorFor(match, team, player, possessionSide);
    let targetX = anchor.x;
    let targetY = anchor.y;
    let urgency = 0.68;
    let speedScale = 0.92;
    if (possessionSide === opponentSide) urgency += recoveryUrgencyBonusFor(player);

    const shouldPress = pressers.some((presser) => presser.id === player.id) && possessionSide !== team.side;
    if (shouldPress) {
      targetX = match.ball.x - team.attackDirection * 0.55;
      targetY = match.ball.y;
      urgency = 1.18 * TACTICS[team.tacticIndex].pressing * (trapActive ? 1.18 : 1);
      speedScale = trapActive ? 1.08 : 1.0;
      if (Math.hypot(player.x - match.ball.x, player.y - match.ball.y) < 2.0 && owner?.team === opponentSide && player.tackleCooldown <= 0) {
        startTackle(match, player);
      }
    } else if (!owner) {
      const nearest = nearestToBall(players, match.ball, true)[0];
      if (nearest?.id === player.id) {
        targetX = match.ball.x;
        targetY = match.ball.y;
        urgency = 1.25;
        speedScale = 1.04;
      }
    } else if (owner.team === team.side) {
      const ownerU = orientedX(owner.x, team.attackDirection, WORLD.width);
      const playerU = orientedX(player.x, team.attackDirection, WORLD.width);
      if (player.role === 'FW' && playerU > ownerU - 0.02) {
        targetX += team.attackDirection * 7;
        urgency = 0.95;
      }
      if (player.role === 'MF') targetY += Math.sin(match.time * 0.9 + player.laneIndex * 2.4) * 4.2;
    }

    if (!shouldPress && possessionSide !== team.side && (moves?.highLineTimer ?? 0) > 0 && player.role !== 'FW') {
      targetX += team.attackDirection * (player.role === 'DF' ? 7.2 : 3.8);
      urgency = Math.max(urgency, 0.98);
      speedScale = Math.max(speedScale, 1.01);
    }

    steerPlayer(player, targetX, targetY, dt, urgency, speedScale * surgeSpeedMultiplier(match, team.side));
  }
}

export function updateAI(match, dt) {
  updateTeamAI(match, match.teams.home, dt);
  updateTeamAI(match, match.teams.away, dt);
}
