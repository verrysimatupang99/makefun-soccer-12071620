import { WORLD } from '../config.js';
import { clamp } from '../math.js';
import { attackingGoalX, teamOf } from '../actions.js';
import { activePlayers, goalkeeper } from '../teams.js';
import { calculateShotWindow } from '../quality.js';
import { pushEvent } from '../events.js';
import { awardFeat } from '../progression.js';

export function foulWinsPenalty(match, victim) {
  const attacking = teamOf(match, victim.team);
  const direction = attacking.attackDirection;
  const deepEnough = direction === 1 ? victim.x > WORLD.width - WORLD.boxWidth : victim.x < WORLD.boxWidth;
  const insideWidth = Math.abs(victim.y - WORLD.height / 2) < WORLD.boxHeight / 2;
  return deepEnough && insideWidth;
}

function placeOutfieldRing(match, team, goalX, direction, takerId, defending) {
  const centerY = WORLD.height / 2;
  const edgeX = goalX - direction * (WORLD.boxWidth + 3.2);
  const players = activePlayers(team)
    .filter((player) => player.role !== 'GK' && player.id !== takerId)
    .slice(0, 6);
  players.forEach((player, index) => {
    const side = index % 2 === 0 ? -1 : 1;
    const rank = Math.floor(index / 2);
    player.x = edgeX - direction * (rank * 1.2 + (defending ? 0.8 : 0));
    player.y = clamp(centerY + side * (8.8 + rank * 4.6), 5, WORLD.height - 5);
    player.vx = 0;
    player.vy = 0;
    player.dirX = direction;
    player.dirY = side * 0.2;
  });
}

export function arrangeSetPiece(match, restart, taker) {
  const attacking = teamOf(match, restart.team);
  const defending = teamOf(match, restart.team === 'home' ? 'away' : 'home');
  const direction = attacking.attackDirection;
  const goalX = attackingGoalX(attacking);
  const centerY = WORLD.height / 2;

  if (restart.type === 'penalty') {
    const spotX = goalX - direction * 10.8;
    taker.x = spotX - direction * 1.65;
    taker.y = centerY + 0.35;
    taker.dirX = direction;
    taker.dirY = -0.04;
    const keeper = goalkeeper(defending);
    if (keeper) {
      keeper.x = goalX - direction * 1.15;
      keeper.y = centerY;
      keeper.vx = 0;
      keeper.vy = 0;
      keeper.dirX = -direction;
      keeper.dirY = 0;
    }
    placeOutfieldRing(match, attacking, goalX, direction, taker.id, false);
    placeOutfieldRing(match, defending, goalX, direction, null, true);
    match.ball.x = spotX;
    match.ball.y = centerY;
    match.ball.z = 0;
    match.setPiece = {
      type: 'penalty',
      takerId: taker.id,
      team: restart.team,
      x: spotX,
      y: centerY,
      goalX,
      age: 0,
      ttl: 8,
      quality: calculateShotWindow(match, taker),
    };
    pushEvent(match, `Penalty in the rain — ${taker.name} against the keeper`, 'foul', 4.8);
    if (restart.team === 'home') awardFeat(match, 'dead-ball-call');
    return;
  }

  const ballX = clamp(restart.x, 8, WORLD.width - 8);
  const ballY = clamp(restart.y, 5, WORLD.height - 5);
  taker.x = ballX - direction * 1.25;
  taker.y = ballY + 0.25;
  taker.dirX = direction;
  taker.dirY = 0;
  const wallCenterX = ballX + direction * 7.1;
  const wall = activePlayers(defending)
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - wallCenterX, a.y - ballY) - Math.hypot(b.x - wallCenterX, b.y - ballY))
    .slice(0, 3);
  wall.forEach((player, index) => {
    player.x = wallCenterX;
    player.y = clamp(ballY + (index - 1) * 1.55, 4, WORLD.height - 4);
    player.vx = 0;
    player.vy = 0;
    player.dirX = direction;
    player.dirY = 0;
  });
  const keeper = goalkeeper(defending);
  if (keeper) {
    keeper.x = goalX - direction * 1.5;
    keeper.y = centerY + clamp((ballY - centerY) * 0.24, -2.4, 2.4);
    keeper.dirX = -direction;
  }
  match.ball.x = ballX;
  match.ball.y = ballY;
  match.ball.z = 0;
  match.setPiece = {
    type: 'free-kick',
    takerId: taker.id,
    team: restart.team,
    x: ballX,
    y: ballY,
    wallX: wallCenterX,
    wallCount: wall.length,
    goalX,
    age: 0,
    ttl: 9,
    quality: calculateShotWindow(match, taker),
  };
  pushEvent(match, `Direct free kick — ${wall.length}-man wet wall, K drives or F bends it`, 'lane', 4.8);
  if (restart.team === 'home') awardFeat(match, 'dead-ball-call');
}

export function noteSetPieceKick(match) {
  if (!match.setPiece || !match.ball.kickMeta) return;
  match.ball.kickMeta.setPieceType = match.setPiece.type;
}

export function updateSetPiece(match, dt) {
  if (!match.setPiece) return;
  match.setPiece.age += dt;
  const shotAway = match.ball.kickMeta?.type === 'shot' && match.setPiece.age > 0.35;
  if (match.setPiece.age > match.setPiece.ttl || shotAway) match.setPiece = null;
}
