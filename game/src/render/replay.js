import { clamp } from '../math.js';
import { worldToScreen } from './projection.js';

function drawDottedWorldLine(ctx, x1, y1, x2, y2, color, width, dash) {
  const a = worldToScreen(x1, y1, 0.25);
  const b = worldToScreen(x2, y2, 0.25);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const p of [a, b]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, width + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function replayPill(ctx, text, x, y, color) {
  ctx.font = '900 12px Trebuchet MS, sans-serif';
  const width = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(3,13,10,0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 15, width, 25, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 2);
}

export function drawReplayEvidence(ctx, match) {
  const replay = match.replayEvidence;
  if (!replay || match.phase !== 'goal') return;
  const alpha = clamp(1 - Math.max(0, match.phaseTime - 1.75) / 0.55, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (replay.pass) {
    drawDottedWorldLine(ctx, replay.pass.x1, replay.pass.y1, replay.pass.x2, replay.pass.y2, 'rgba(130,221,210,0.82)', 2.6, [7, 7]);
  }
  if (replay.shot) {
    drawDottedWorldLine(ctx, replay.shot.x, replay.shot.y, replay.goalX, replay.goalY, 'rgba(246,213,106,0.95)', 3.4, [12, 7]);
  }

  const passText = replay.pass?.quality ? `PASS ${replay.pass.quality.percent}%` : 'PASS —';
  const shotText = replay.quality ? `SHOT ${replay.quality.percent}%` : 'SHOT —';
  replayPill(ctx, `REPLAY · ${passText} → ${shotText} → GOAL`, 640, 132, '#f6d56a');
  replayPill(ctx, `${replay.scorerName.toUpperCase()} FINISHES THE MOVE`, 640, 162, '#dff4e9');
  ctx.restore();
}
