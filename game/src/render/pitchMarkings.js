import { WORLD } from '../config.js';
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

export function drawGoals(ctx) {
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
    ctx.strokeStyle = 'rgba(240,255,248,0.22)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      ctx.beginPath();
      ctx.moveTo(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      ctx.lineTo(d.x + (c.x - d.x) * t, d.y + (c.y - d.y) * t);
      ctx.stroke();
    }
    ctx.fillStyle = '#f3f7e9';
    ctx.fillRect(a.x - 2, a.y - 2, 4, d.y - a.y + 4);
    ctx.restore();
  }
}
