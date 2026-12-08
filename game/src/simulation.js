import { clamp, formatClock } from './math.js';
import { ballOwner, selectedPlayer } from './actions.js';
import { updateAI } from './ai.js';
import { updateEvents } from './events.js';
import { updateProgressionTimers } from './progression.js';
import { tryActivateSurge, updateSurge } from './surge.js';
import { updateCooldowns } from './core/cooldowns.js';
import { handleUserActions } from './core/userControl.js';
import { integratePlayers } from './core/playerMotion.js';
import { updateOwnedBall } from './core/possession.js';
import { updateFreeBall } from './core/ballPhysics.js';
import { callOffside, resolveTackles } from './core/discipline.js';
import { checkBoundariesAndGoals } from './core/restarts.js';
import { updateClockAndPauses } from './core/matchClock.js';
import { updateTacticalCamera, updateWeather } from './core/cameraWeather.js';
import { updateTacticalBattle } from './core/tacticalBattle.js';
import { updateTeamMoves } from './core/teamMoves.js';

export { arrangeAttractAttack, createMatch, createSeason, resetForKickoff } from './core/matchFactory.js';
export { createNextFixture } from './core/matchClock.js';

export function updateMatch(match, input, dt) {
  const step = clamp(dt, 0, 0.05);
  match.time += step;
  updateWeather(match, step);
  if (!match.directorLock) updateTacticalCamera(match, step);
  updateEvents(match, step);
  updateProgressionTimers(match, step);
  if (!match.directorLock) updateSurge(match, step);

  if (match.directorLock) {
    for (const point of match.ball.trail) point.age += step;
    return;
  }
  updateCooldowns(match, step);

  if (match.phase === 'live') {
    if (match.userActive) handleUserActions(match, input, step);
    updateAI(match, step);
    updateTacticalBattle(match, step);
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
    updateTeamMoves(match, step);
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
    camera: { zoom: Number(match.camera.zoom.toFixed(2)), centerX: Number(match.camera.centerX.toFixed(1)), centerY: Number(match.camera.centerY.toFixed(1)), attackDepth: Number((match.camera.attackDepth ?? 0).toFixed(2)) },
    surge: { meter: Math.round(match.surge.home.meter), active: Number(match.surge.home.active.toFixed(2)), chain: match.surge.home.chain },
    stats: { ...match.stats.home },
  };
}
