import { TACTICS, WORLD } from './config.js';
import { clamp, orientedX } from './math.js';
import { activePlayers } from './teams.js';

function teamOf(match, side) {
  return match.teams[side];
}

function opponentsOf(match, side) {
  return teamOf(match, side === 'home' ? 'away' : 'home');
}

function attackingGoalX(team) {
  return team.attackDirection === 1 ? WORLD.width : 0;
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < 0.0001) return Math.hypot(px - x1, py - y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lengthSq, 0, 1);
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

export function calculateShotWindow(match, player) {
  const team = teamOf(match, player.team);
  const goalX = attackingGoalX(team);
  const distance = Math.max(4, Math.abs(goalX - player.x));
  const centerOffset = Math.abs(player.y - WORLD.height / 2) / (WORLD.height / 2);
  const distanceScore = clamp(1 - (distance - 9) / 38, 0, 1);
  const angleScore = clamp(1 - centerOffset * 0.66, 0, 1);
  const defending = opponentsOf(match, player.team);
  const keeper = defending.players.find((candidate) => candidate.role === 'GK' && candidate.active && !candidate.redCard);
  const keeperShadow = keeper ? clamp(1 - Math.abs(keeper.y - player.y) / 15, 0, 1) * 0.18 : 0;
  const closeBodies = activePlayers(defending)
    .filter((candidate) => candidate.role !== 'GK' && Math.hypot(candidate.x - player.x, candidate.y - player.y) < 7)
    .length;
  const bodyPenalty = Math.min(0.18, closeBodies * 0.055);
  const surgeBonus = match.surge?.[player.team]?.active > 0 ? 0.055 : 0;
  const score = clamp(distanceScore * 0.58 + angleScore * 0.38 - keeperShadow - bodyPenalty + 0.08 + surgeBonus, 0.04, 0.96);
  return {
    score,
    percent: Math.round(score * 100),
    goalX,
    topY: WORLD.height / 2 - WORLD.goalWidth / 2,
    bottomY: WORLD.height / 2 + WORLD.goalWidth / 2,
    distance,
    closeBodies,
  };
}

export function calculatePassLane(match, player, target, type = 'short', targetX = target?.x, targetY = target?.y) {
  if (!target) return { score: 0, percent: 0, hint: 'NO LANE', nearestLane: 99, pressure: 99, offsideRisk: false };
  const team = teamOf(match, player.team);
  const opponents = activePlayers(opponentsOf(match, player.team));
  const distance = Math.hypot(targetX - player.x, targetY - player.y);
  let nearestLane = 99;
  let nearestPressure = 99;
  for (const opponent of opponents) {
    nearestLane = Math.min(nearestLane, distanceToSegment(opponent.x, opponent.y, player.x, player.y, targetX, targetY));
    nearestPressure = Math.min(nearestPressure, Math.hypot(opponent.x - player.x, opponent.y - player.y));
  }

  const playerU = orientedX(player.x, team.attackDirection, WORLD.width);
  const targetU = orientedX(target.x, team.attackDirection, WORLD.width);
  const advance = targetU - playerU;
  const idealDistance = type === 'short' ? 15 : type === 'through' ? 23 : 27;
  const distanceScore = clamp(1 - Math.abs(distance - idealDistance) / (type === 'short' ? 27 : 36), 0.2, 1);
  const laneScore = clamp((nearestLane - 0.7) / 3.2, 0, 1);
  const pressurePenalty = nearestPressure < 2.2 ? (2.2 - nearestPressure) * 0.075 : 0;
  const advanceBonus = clamp(advance * 0.45, -0.12, type === 'through' ? 0.18 : 0.08);
  const typeBonus = type === 'short' ? 0.08 : type === 'cross' ? -0.01 : -0.04;
  const rainPenalty = clamp((match.weather.intensity - 0.8) * 0.035, 0, 0.05);
  const surgeBonus = match.surge?.[player.team]?.active > 0 ? 0.05 : 0;

  const defenders = opponents
    .map((opponent) => orientedX(opponent.x, team.attackDirection, WORLD.width))
    .sort((a, b) => b - a);
  const lineU = defenders[1] ?? 1;
  const ballU = orientedX(match.ball.x, team.attackDirection, WORLD.width);
  const offsideRisk = type !== 'cross' && targetU > 0.5 && targetU > lineU + 0.012 && targetU > ballU + 0.01;
  const offsidePenalty = offsideRisk ? 0.32 : 0;

  const score = clamp(
    0.2 + distanceScore * 0.34 + laneScore * 0.34 + advanceBonus + typeBonus + surgeBonus - pressurePenalty - rainPenalty - offsidePenalty,
    0.04,
    0.97,
  );
  let hint = 'LANE OPEN';
  if (offsideRisk) hint = 'HOLD RUN · OFFSIDE LIGHT';
  else if (nearestLane < 1.15) hint = 'LANE BLOCKED · SWITCH WIDE';
  else if (nearestPressure < 2.0) hint = 'PRESS CLOSE · FIRST-TIME';
  else if (type === 'through') hint = 'RUNNER FREE';
  return { score, percent: Math.round(score * 100), hint, nearestLane, pressure: nearestPressure, offsideRisk, lineU };
}

export function calculateTackleDanger(match, tackler, owner) {
  if (!owner || tackler.team === owner.team) return { chance: 0, percent: 0, label: 'LOW' };
  const approachX = owner.x - tackler.x;
  const approachY = owner.y - tackler.y;
  const len = Math.hypot(approachX, approachY) || 1;
  const frontness = (approachX / len) * tackler.slideX + (approachY / len) * tackler.slideY;
  const tacticRisk = TACTICS[teamOf(match, tackler.team).tacticIndex].risk;
  const chance = clamp(0.2 + (1 - frontness) * 0.25 + tacticRisk * 0.2 + (owner.role === 'GK' ? 0.18 : 0), 0.08, 0.78);
  return {
    chance,
    percent: Math.round(chance * 100),
    label: chance > 0.55 ? 'HIGH' : chance > 0.32 ? 'MED' : 'LOW',
    frontness,
  };
}
