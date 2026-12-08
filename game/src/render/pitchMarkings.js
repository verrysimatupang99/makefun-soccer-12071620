import { MATCH, WORLD } from '../config.js';
import { pitchFrame, worldScaleX, worldScaleY, worldToScreen } from './projection.js';

function line(ctx, x1, y1, x2, y2) {
  const a = worldToScreen(x1, y1);
  const b = worldToScreen(x2, y2);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
}

function strokeWorldRect(ctx, x, y, w, h) {
  line(ctx, x, y, x + w, y);
  line(ctx, x + w, y, x + w, y + h);
  line(ctx, x + w, y + h, x, y + h);
  line(ctx, x, y + h, x, y);
}

function drawWorldEllipse(ctx, x, y, rx, ry, fill = false) {
  const p = worldToScreen(x, y);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, worldScaleX(rx), worldScaleY(ry), 0, 0, Math.PI * 2);
  if (fill) ctx.fill();
  else ctx.stroke();
}

export function drawMarkings(ctx) {
  const frame = pitchFrame();
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame.x, frame.y, frame.w, frame.h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(235,244,219,0.82)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  strokeWorldRect(ctx, 0, 0, WORLD.width, WORLD.height);
  line(ctx, WORLD.width / 2, 0, WORLD.width / 2, WORLD.height);
  ctx.stroke();

  ctx.lineWidth = 1.8;
  ctx.beginPath();
  const leftBoxX = 0;
  const rightBoxX = WORLD.width - WORLD.boxWidth;
  const boxY = (WORLD.height - WORLD.boxHeight) / 2;
  strokeWorldRect(ctx, leftBoxX, boxY, WORLD.boxWidth, WORLD.boxHeight);
  strokeWorldRect(ctx, rightBoxX, boxY, WORLD.boxWidth, WORLD.boxHeight);
  const sixY = (WORLD.height - WORLD.sixHeight) / 2;
  strokeWorldRect(ctx, 0, sixY, WORLD.sixWidth, WORLD.sixHeight);
  strokeWorldRect(ctx, WORLD.width - WORLD.sixWidth, sixY, WORLD.sixWidth, WORLD.sixHeight);
  ctx.stroke();

  drawWorldEllipse(ctx, WORLD.width / 2, WORLD.height / 2, WORLD.centerRadius, WORLD.centerRadius);
  const center = worldToScreen(WORLD.width / 2, WORLD.height / 2);
  ctx.beginPath();
  ctx.arc(center.x, center.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(235,244,219,0.82)';
  ctx.fill();

  for (const penaltyX of [10.8, WORLD.width - 10.8]) {
    const p = worldToScreen(penaltyX, WORLD.height / 2);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawGoals(ctx, match = null) {
  const centerY = WORLD.height / 2;
  for (const side of [-1, 1]) {
    const goalLineX = side === -1 ? 0 : WORLD.width;
    const backX = goalLineX + side * WORLD.goalDepth;
    const top = centerY - WORLD.goalWidth / 2;
    const bottom = centerY + WORLD.goalWidth / 2;
    const a = worldToScreen(goalLineX, top);
    const b = worldToScreen(backX, top);
    const c = worldToScreen(backX, bottom);
    const d = worldToScreen(goalLineX, bottom);
    const rippleActive = match?.phase === 'goal' && Math.sign(match.ball.x - WORLD.width / 2) === side;
    const ripple = rippleActive ? Math.max(0, 1 - match.phaseTime / MATCH.goalPause) : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(210,240,232,0.12)';
    ctx.strokeStyle = 'rgba(240,255,248,0.78)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.stroke();
    ctx.fill();

    ctx.strokeStyle = `rgba(240,255,248,${0.22 + ripple * 0.34})`;
    ctx.lineWidth = 1 + ripple * 0.8;
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      const wave = Math.sin(match?.time ? match.time * 18 + i : i) * ripple * 4.5;
      ctx.beginPath();
      ctx.moveTo(a.x + (b.x - a.x) * t + wave * 0.2, a.y + (b.y - a.y) * t);
      ctx.quadraticCurveTo(
        (a.x + d.x) / 2 + (b.x - a.x) * t + wave,
        (a.y + d.y) / 2,
        d.x + (c.x - d.x) * t + wave * 0.2,
        d.y + (c.y - d.y) * t,
      );
      ctx.stroke();
    }
    for (let j = 1; j < 6; j++) {
      const t = j / 6;
      const wave = Math.sin((match?.time ?? 0) * 20 + j * 1.4) * ripple * 5;
      ctx.beginPath();
      ctx.moveTo(a.x + (d.x - a.x) * t, a.y + (d.y - a.y) * t);
      ctx.quadraticCurveTo(
        (a.x + b.x) / 2 + wave,
        a.y + (d.y - a.y) * t,
        b.x + (c.x - b.x) * t,
        b.y + (c.y - b.y) * t,
      );
      ctx.stroke();
    }
    if (ripple > 0) {
      const p = worldToScreen(match.ball.x, match.ball.y, Math.min(1.4, match.ball.z));
      ctx.strokeStyle = `rgba(246,213,106,${0.42 * ripple})`;
      ctx.lineWidth = 2.2;
      for (let ring = 0; ring < 3; ring++) {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 12 + ring * 9 + (1 - ripple) * 14, 5 + ring * 4 + (1 - ripple) * 7, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#f3f7e9';
    ctx.fillRect(a.x - 2, a.y - 2, 4, d.y - a.y + 4);
    ctx.restore();
  }
}
