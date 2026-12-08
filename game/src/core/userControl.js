import { VIEW, WORLD } from '../config.js';
import { clamp } from '../math.js';
import {
  performPass,
  performShoot,
  selectedPlayer,
  setTactic,
  startTackle,
  switchSelectedPlayer,
  triggerKeeperRush,
} from '../actions.js';
import { noteKeeperRush, noteSprint, noteTacticUsed } from '../progression.js';
import { surgeSpeedMultiplier, tryActivateSurge } from '../surge.js';
import {
  tryCallOverlap,
  tryHighLineTrap,
  tryManualSubstitution,
  tryOneTwo,
  tryPressureTrap,
  tryStepOverFeint,
} from './teamMoves.js';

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

export function handleUserActions(match, input, dt) {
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
  if (input.anyPressed('Digit4')) tryHighLineTrap(match, 'home');
  if (input.anyPressed('Digit5')) tryCallOverlap(match, 'home');
  if (input.anyPressed('Digit6')) tryPressureTrap(match, 'home');
  if (input.anyPressed('KeyU')) tryManualSubstitution(match, 'home');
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
  if (ownsBall && input.anyPressed('KeyT')) tryOneTwo(match, player);
  if (ownsBall && input.anyPressed('KeyG')) tryStepOverFeint(match, player, aim);

  if (ownsBall && (input.anyDown('KeyK', 'KeyC') || input.mouse.rightDown)) {
    match.shotCharge = clamp(match.shotCharge + dt * 1.35, 0.18, 1);
  }
  if (ownsBall && (input.anyReleased('KeyK', 'KeyC') || input.mouse.rightReleased)) {
    performShoot(match, player, match.shotCharge || 0.36, aim);
    match.shotCharge = 0;
  }
  if (!ownsBall) match.shotCharge = 0;
}
