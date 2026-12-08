import { MATCH, WORLD } from '../config.js';
import { clamp, formatClock } from '../math.js';
import { teamOf } from '../actions.js';
import { activePlayers } from '../teams.js';
import { noteGoalScored, noteOpponentGoal, noteRestartApplied } from '../progression.js';
import { noteSurgeGoal } from '../surge.js';
import { burst, pushEvent } from '../events.js';
import { takePossession } from './possession.js';
import { arrangeSetPiece } from './setPieces.js';

export function applyRestart(match) {
  const restart = match.restart;
  if (!restart) return;
  const player = match.players.find((candidate) => candidate.id === restart.playerId && candidate.active) ?? activePlayers(teamOf(match, restart.team))[0];
  if (!player) return;
  player.x = clamp(restart.x, 3, WORLD.width - 3);
  player.y = clamp(restart.y, 3, WORLD.height - 3);
  player.vx = 0;
  player.vy = 0;
  match.ball.owner = null;
  match.ball.x = player.x + teamOf(match, restart.team).attackDirection * 0.8;
  match.ball.y = player.y;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  if (restart.type === 'penalty' || restart.type === 'free-kick') arrangeSetPiece(match, restart, player);
  takePossession(match, player);
  noteRestartApplied(match);
  match.restart = null;
}

export function scoreGoal(match, scoringSide) {
  const wasTrailing = scoringSide === 'home' && match.score.home < match.score.away;
  const kickMeta = match.ball.kickMeta;
  const scorer = match.players.find((player) => player.id === (kickMeta?.type === 'shot' ? kickMeta.playerId : match.ball.lastTouch))
    ?? match.players.find((player) => player.id === match.ball.lastTouch);
  match.score[scoringSide] += 1;
  if (scoringSide === 'home') noteGoalScored(match, scorer, kickMeta, wasTrailing);
  else noteOpponentGoal(match);
  noteSurgeGoal(match, scoringSide);
  match.shake = Math.max(match.shake, 0.42);
  match.crowdPulse = 1.15;
  const team = teamOf(match, scoringSide);
  match.replayEvidence = {
    pass: match.attackTrace?.pass ?? null,
    shot: match.attackTrace?.shot ?? null,
    goalX: match.ball.x,
    goalY: match.ball.y,
    scorerName: scorer?.name ?? team.club.short,
    scorerId: scorer?.id ?? null,
    quality: kickMeta?.quality ?? match.attackTrace?.shot?.quality ?? null,
    age: 0,
  };
  match.phase = 'goal';
  match.phaseTime = 0;
  match.kickoffTeam = scoringSide === 'home' ? 'away' : 'home';
  match.banner = {
    title: `GOAL — ${team.club.short}`,
    subtitle: `${team.club.name} make the flooded net ripple`,
    color: team.club.colors.primary,
    age: 0,
    ttl: MATCH.goalPause,
  };
  pushEvent(match, `${formatClock(match.clock)} GOAL ${team.club.name}: ${match.score.home}-${match.score.away}`, 'goal', 6);
  burst(match, match.ball.x, match.ball.y, team.club.colors.primary, 28, 8, 1.25);
  burst(match, match.ball.x, match.ball.y, '#e8fff7', 18, 5, 0.9);
  match.soundQueue.push({ name: 'goal', intensity: 1.25 });
  match.weather.lightning = Math.max(match.weather.lightning, 0.22);
}

export function restartOutOfBounds(match, kind) {
  const ball = match.ball;
  const lastTeam = ball.lastTouchTeam ?? 'home';
  const centerY = WORLD.height / 2;
  let restartType = kind === 'sideline' ? 'throw-in' : 'goal-kick';
  let restartTeam = lastTeam === 'home' ? 'away' : 'home';
  let x = clamp(ball.x, 4, WORLD.width - 4);
  let y = clamp(ball.y, 3, WORLD.height - 3);

  if (kind === 'goal-line') {
    const rightEnd = ball.x > WORLD.width / 2;
    const defendingSide = (match.teams.home.attackDirection === (rightEnd ? -1 : 1)) ? 'home' : 'away';
    const attackingSide = defendingSide === 'home' ? 'away' : 'home';
    const goalX = rightEnd ? WORLD.width : 0;
    if (lastTeam === attackingSide) {
      restartTeam = defendingSide;
      restartType = 'goal-kick';
      x = goalX + teamOf(match, restartTeam).attackDirection * 5.6;
      y = centerY + (ball.y < centerY ? -4.2 : 4.2);
    } else {
      restartTeam = attackingSide;
      restartType = 'corner';
      x = goalX - teamOf(match, restartTeam).attackDirection * 1.55;
      y = ball.y < centerY ? 1.45 : WORLD.height - 1.45;
    }
  } else {
    y = ball.y < centerY ? 1.35 : WORLD.height - 1.35;
  }

  const candidates = activePlayers(teamOf(match, restartTeam))
    .filter((player) => player.role !== 'GK' || restartType === 'goal-kick')
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
  const player = candidates[0];
  if (!player) return;
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.stamina = Math.max(24, player.stamina - 1.5);
  ball.x = x + teamOf(match, restartTeam).attackDirection * 0.55;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  takePossession(match, player);

  if (restartType === 'corner') {
    const team = teamOf(match, restartTeam);
    const inward = -team.attackDirection;
    const nearPostY = ball.y < centerY ? centerY - WORLD.goalWidth / 2 + 1.2 : centerY + WORLD.goalWidth / 2 - 1.2;
    const target = activePlayers(team)
      .filter((candidate) => candidate.id !== player.id && candidate.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - (ball.x + inward * 8), a.y - nearPostY) - Math.hypot(b.x - (ball.x + inward * 8), b.y - nearPostY))[0];
    if (target) {
      target.x = ball.x + inward * 8.2;
      target.y = nearPostY;
      target.dirX = inward;
      target.dirY = ball.y < centerY ? 0.45 : -0.45;
      match.passLane = {
        x1: ball.x,
        y1: ball.y,
        x2: target.x,
        y2: target.y,
        targetId: target.id,
        type: 'cross',
        quality: { percent: 61, hint: 'NEAR POST' },
        age: 0,
        ttl: 4.5,
      };
    }
  }

  const label = restartType === 'corner'
    ? 'Corner restart — near-post lane marked'
    : restartType === 'throw-in'
      ? 'Wet throw-in — touchline possession'
      : 'Goal kick — keeper resets the flooded box';
  pushEvent(match, label, restartType === 'corner' ? 'lane' : 'info', 2.8);
}

export function checkBoundariesAndGoals(match) {
  const ball = match.ball;
  if (ball.owner) return;
  const centerY = WORLD.height / 2;
  const inGoalMouth = Math.abs(ball.y - centerY) < WORLD.goalWidth / 2;
  if (ball.x < 0) {
    if (inGoalMouth && ball.z < 5.4) {
      scoreGoal(match, match.teams.home.attackDirection === -1 ? 'home' : 'away');
      return;
    }
    if (ball.x < -1.2) restartOutOfBounds(match, 'goal-line');
  } else if (ball.x > WORLD.width) {
    if (inGoalMouth && ball.z < 5.4) {
      scoreGoal(match, match.teams.home.attackDirection === 1 ? 'home' : 'away');
      return;
    }
    if (ball.x > WORLD.width + 1.2) restartOutOfBounds(match, 'goal-line');
  }
  if ((ball.y < -0.65 || ball.y > WORLD.height + 0.65) && match.phase === 'live') {
    restartOutOfBounds(match, 'sideline');
  }
}
