import { WORLD } from '../config.js';
import { clamp } from '../math.js';
import { goalkeeper } from '../teams.js';
import { attackingGoalX, teamOf } from '../actions.js';
import { keeperCatchBonusFor } from '../traits.js';
import { noteCushionedReception, noteSave, noteShotBlock } from '../progression.js';
import { noteSurgeSave } from '../surge.js';
import { burst, pushEvent, spawnEffect } from '../events.js';
import { outcomeVerdict } from '../diagnostics.js';
import { takePossession } from './possession.js';

export function puddleAt(match, x, y) {
  return match.weather.puddles.find((puddle) => {
    const nx = (x - puddle.x) / puddle.rx;
    const ny = (y - puddle.y) / puddle.ry;
    return nx * nx + ny * ny < 1;
  }) ?? null;
}

function keeperOwnGoalX(match, side) {
  const opponentSide = side === 'home' ? 'away' : 'home';
  return attackingGoalX(teamOf(match, opponentSide));
}

function tryKeeperIntervention(match) {
  if (match.ball.owner) return;
  for (const side of ['home', 'away']) {
    const team = teamOf(match, side);
    const keeper = goalkeeper(team);
    if (!keeper) continue;
    const goalX = keeperOwnGoalX(match, side);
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

function tryShotBlock(match) {
  const ball = match.ball;
  if (ball.lastKickType !== 'shot' || ball.freeTime < 0.08 || ball.z > 3.3) return false;
  const shooter = match.players.find((player) => player.id === (ball.kickMeta?.playerId ?? ball.lastTouch));
  if (!shooter) return false;
  const shotQuality = ball.kickMeta?.quality?.score ?? 0.55;
  for (const defender of match.players) {
    if (!defender.active || defender.redCard || defender.role === 'GK' || defender.team === shooter.team) continue;
    const dist = Math.hypot(defender.x - ball.x, defender.y - ball.y);
    if (dist > 1.05) continue;
    const bravery = defender.tackleTimer > 0 ? 0.24 : defender.role === 'DF' ? 0.12 : 0.02;
    const chance = 0.16 + bravery + (shotQuality < 0.34 ? 0.08 : 0);
    if (match.rng() >= chance) continue;
    ball.vx = -ball.vx * (0.16 + match.rng() * 0.2) + defender.vx * 0.45;
    ball.vy = (match.rng() - 0.5) * 11 + defender.vy * 0.45;
    ball.vz = Math.max(1.4, ball.vz * -0.18 + 1.8);
    ball.spin = (match.rng() - 0.5) * 8;
    ball.lastTouch = defender.id;
    ball.lastTouchTeam = defender.team;
    ball.lastKickType = 'block';
    ball.kickMeta = null;
    ball.lastPass = null;
    match.stats[defender.team].blocks = (match.stats[defender.team].blocks ?? 0) + 1;
    noteShotBlock(match, defender);
    burst(match, ball.x, ball.y, '#d9fff2', 12, 5.2, 0.6);
    outcomeVerdict(match, defender.x, defender.y, `BLOCK ${Math.round((1 - shotQuality) * 100)}%`, 'shot lane closed', '#d9fff2');
    pushEvent(match, `${defender.name} blocks the wet-boot shot`, 'tackle', 3.6);
    match.soundQueue.push({ name: 'splash', intensity: 1 });
    return true;
  }
  return false;
}

function receptionIsControlled(match, player, speed) {
  const ball = match.ball;
  const pass = ball.lastPass;
  if (!pass || pass.targetId !== player.id) return true;
  if (speed < 13.5 || ball.z > 1.6) return true;
  const laneScore = pass.quality?.score ?? 0.62;
  const roleTouch = player.role === 'MF' ? 0.04 : player.role === 'FW' ? 0.02 : 0;
  const controlChance = clamp(
    0.68 + laneScore * 0.32 + player.stamina / 1000 + roleTouch - match.weather.intensity * 0.055 - Math.max(0, speed - 15) * 0.027,
    0.35,
    0.96,
  );
  if (match.rng() < controlChance) {
    if (speed > 15) noteCushionedReception(match, player);
    return true;
  }

  const speedNow = Math.max(5, speed);
  const angle = Math.atan2(ball.vy, ball.vx) + (match.rng() - 0.5) * 1.15;
  ball.vx = Math.cos(angle) * speedNow * 0.42 + player.dirX * 2.1;
  ball.vy = Math.sin(angle) * speedNow * 0.42 + player.dirY * 2.1;
  ball.vz = Math.max(0.8, ball.vz + 1.2);
  ball.freeTime = 0.28;
  ball.lastTouch = player.id;
  ball.lastTouchTeam = player.team;
  ball.lastKickType = 'heavy-touch';
  ball.lastPass = null;
  ball.kickMeta = null;
  match.stats[player.team].heavyTouches = (match.stats[player.team].heavyTouches ?? 0) + 1;
  outcomeVerdict(match, player.x, player.y, `HEAVY TOUCH ${Math.round((1 - controlChance) * 100)}%`, 'wet ball squirts loose', '#ff9c58');
  if (player.team === 'home') pushEvent(match, `${player.name} cannot cushion the wet pass`, 'info', 2.8);
  return false;
}

export function updateFreeBall(match, dt) {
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
      const landingPuddle = puddleAt(match, ball.x, ball.y);
      if (landingPuddle) {
        burst(match, ball.x, ball.y, '#a9ddd5', Math.floor(3 + landingPuddle.depth * 7), 2.5 + landingPuddle.depth * 2, 0.45);
        match.soundQueue.push({ name: 'splash', intensity: landingPuddle.depth });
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
  if (tryShotBlock(match)) return;

  const speed = Math.hypot(ball.vx, ball.vy);
  for (const player of match.players) {
    if (!player.active || player.redCard) continue;
    if (ball.freeTime < 0.22 && player.id === ball.lastTouch) continue;
    const dist = Math.hypot(player.x - ball.x, player.y - ball.y);
    const passTarget = ball.lastPass?.targetId === player.id;
    const trapRadius = passTarget ? 1.85 : player.role === 'GK' ? 1.45 : 1.18;
    const speedLimit = passTarget ? 24 : player.role === 'GK' ? 15 : 10.5;
    if (dist < trapRadius && speed < speedLimit && ball.z < 2.2) {
      if (!receptionIsControlled(match, player, speed)) break;
      takePossession(match, player);
      break;
    }
  }
}
