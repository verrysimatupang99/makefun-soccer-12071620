import { WORLD } from '../config.js';
import { clamp, pulse } from '../math.js';
import { worldToScreen } from './projection.js';

function cuePill(ctx, text, x, y, color) {
  ctx.font = '900 10px Trebuchet MS, sans-serif';
  const width = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(3,13,10,0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 13, width, 20, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 1);
}

export function drawSetPieceCue(ctx, match) {
  const piece = match.setPiece;
  if (!piece) return;
  const centerY = WORLD.height / 2;
  const ball = worldToScreen(piece.x, piece.y, 0.25);
  const goal = worldToScreen(piece.goalX, centerY, 0.25);
  const fade = clamp(1 - Math.max(0, piece.age - piece.ttl + 0.8) / 0.8, 0, 1);
  const color = piece.type === 'penalty' ? '#ffdf68' : '#f2c230';
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.lineCap = 'round';

  if (piece.type === 'penalty') {
    ctx.strokeStyle = 'rgba(255,223,104,0.86)';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -match.time * 42;
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(goal.x, goal.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(255,223,104,${0.42 + pulse(match.time, 1.1) * 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 2, 16, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    const percent = piece.quality?.percent ?? 0;
    cuePill(ctx, `PENALTY · SHOT ${percent}% · K PLACED`, (ball.x + goal.x) / 2, ball.y - 42, color);
  } else {
    const wall = worldToScreen(piece.wallX, piece.y, 0.25);
    ctx.strokeStyle = 'rgba(233,118,66,0.84)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wall.x, wall.y - 22);
    ctx.lineTo(wall.x, wall.y + 22);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = '#ff8d64';
      ctx.beginPath();
      ctx.arc(wall.x, wall.y + i * 15, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(242,194,48,0.82)';
    ctx.lineWidth = 3.1;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -match.time * 36;
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    const bendY = Math.min(ball.y, goal.y) - 34;
    ctx.quadraticCurveTo((ball.x + goal.x) / 2, bendY, goal.x, goal.y - 8);
    ctx.stroke();
    ctx.setLineDash([]);
    const percent = piece.quality?.percent ?? 0;
    cuePill(ctx, `FREE KICK · WALL ${piece.wallCount} · SHOT ${percent}%`, (ball.x + goal.x) / 2, ball.y - 46, color);
    cuePill(ctx, 'K DRIVE · F BEND OVER WALL', wall.x, wall.y + 48, '#ff8d64');
  }
  ctx.restore();
}
