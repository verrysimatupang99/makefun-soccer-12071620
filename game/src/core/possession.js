import { clamp } from '../math.js';
import { ballOwner, finishOffsideIfNeeded, selectedPlayer, switchSelectedPlayer } from '../actions.js';
import { noteCompletedPass, noteUserPossession } from '../progression.js';
import { notePossessionSurge } from '../surge.js';
import { spawnEffect } from '../events.js';
import { outcomeVerdict } from '../diagnostics.js';

export function takePossession(match, player) {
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

export function updateOwnedBall(match, dt) {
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
