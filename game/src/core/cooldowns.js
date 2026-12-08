import { updateSetPiece } from './setPieces.js';

export function updateCooldowns(match, dt) {
  updateSetPiece(match, dt);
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
