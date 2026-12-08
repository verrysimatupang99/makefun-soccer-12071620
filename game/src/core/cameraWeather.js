import { WORLD } from '../config.js';
import { clamp, orientedX } from '../math.js';
import { ballOwner, selectedPlayer, teamOf } from '../actions.js';

function cameraAttackDirection(match) {
  const owner = ballOwner(match);
  if (owner) return teamOf(match, owner.team).attackDirection;
  if (match.ball.lastTouchTeam) return teamOf(match, match.ball.lastTouchTeam).attackDirection;
  return match.ball.x >= WORLD.width / 2 ? 1 : -1;
}

function updateFulltimeCamera(match, dt) {
  const ease = clamp(dt * 4, 0, 1);
  match.camera.zoom += (1 - match.camera.zoom) * ease;
  match.camera.centerX += (WORLD.width / 2 - match.camera.centerX) * ease;
  match.camera.centerY += (WORLD.height / 2 - match.camera.centerY) * ease;
  match.camera.attackDepth = 0;
}

export function updateTacticalCamera(match, dt) {
  if (match.phase === 'fulltime') {
    updateFulltimeCamera(match, dt);
    return;
  }

  const ball = match.ball;
  const owner = ballOwner(match);
  const selected = selectedPlayer(match);
  const direction = cameraAttackDirection(match);
  const ballU = orientedX(ball.x, direction, WORLD.width);
  const ownerU = owner ? orientedX(owner.x, direction, WORLD.width) : ballU;
  const attackU = Math.max(ballU, ownerU);
  const finalThird = clamp((attackU - 0.47) / 0.4, 0, 1);
  const deadBall = match.setPiece ? 0.16 : 0;
  const charge = clamp(match.shotCharge, 0, 1) * 0.16;
  const goalEvidence = match.phase === 'goal' ? 0.34 : 0;
  const halftime = match.phase === 'halftime' ? -0.34 : 0;
  const targetZoom = clamp(1.36 + finalThird * 0.72 + deadBall + charge + goalEvidence + halftime, 1.22, 2.28);

  const goalX = direction === 1 ? WORLD.width + WORLD.goalDepth * 0.55 : -WORLD.goalDepth * 0.55;
  const actor = owner ?? selected;
  const actorX = actor ? actor.x : ball.x;
  const actorY = actor ? actor.y : ball.y;
  const goalWeight = 0.08 + finalThird * 0.16;
  const ballWeight = 0.58 - finalThird * 0.08;
  const actorWeight = Math.max(0, 1 - goalWeight - ballWeight);
  const lookAhead = direction * (1.4 + finalThird * 2.8 + (match.phase === 'goal' ? 1.2 : 0));
  const targetX = ball.x * ballWeight + actorX * actorWeight + goalX * goalWeight + lookAhead;
  const targetY = ball.y * 0.52 + actorY * 0.22 + (WORLD.height / 2) * 0.26;

  const ease = clamp(dt * (targetZoom > match.camera.zoom ? 4.7 : 2.65), 0, 1);
  match.camera.zoom += (targetZoom - match.camera.zoom) * ease;
  match.camera.centerX += (targetX - match.camera.centerX) * ease;
  match.camera.centerY += (targetY - match.camera.centerY) * ease;
  match.camera.attackDepth = finalThird;
}

export function updateWeather(match, dt) {
  match.weather.time += dt;
  match.weather.intensity = clamp(match.weather.base + Math.sin(match.weather.time * 0.19) * 0.24 + Math.sin(match.weather.time * 0.047) * 0.16, 0.45, 1.62);
  if (match.weather.time > match.weather.nextLightning) {
    match.weather.lightning = 0.24 + match.rng() * 0.28;
    match.weather.nextLightning = match.weather.time + match.weather.lightningEvery * (0.72 + match.rng() * 0.7);
  }
  match.weather.lightning = Math.max(0, match.weather.lightning - dt * 0.7);
  match.shake = Math.max(0, match.shake - dt * 1.8);
  match.crowdPulse = Math.max(0, (match.crowdPulse ?? 0) - dt * 0.46);
}
