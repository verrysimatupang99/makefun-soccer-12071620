import { WORLD } from '../config.js';
import { pitchFrame, worldScaleX, worldScaleY, worldToScreen } from './projection.js';

function hash01(index, salt) {
  const x = Math.sin(index * 91.17 + salt * 271.91) * 43758.5453;
  return x - Math.floor(x);
}

export function drawTurf(ctx, match) {
  const frame = pitchFrame();
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame.x, frame.y, frame.w, frame.h);
  ctx.clip();

  const turf = ctx.createLinearGradient(frame.x, frame.y, frame.x + frame.w, frame.y + frame.h);
  turf.addColorStop(0, '#315c39');
  turf.addColorStop(0.4, '#244a2f');
  turf.addColorStop(0.72, '#3b6137');
  turf.addColorStop(1, '#203b29');
  ctx.fillStyle = turf;
  ctx.fillRect(frame.x, frame.y, frame.w, frame.h);

  for (let i = 0; i < 12; i++) {
    const stripeWidth = WORLD.width / 12;
    const x1 = worldToScreen(i * stripeWidth, 0).x;
    const x2 = worldToScreen((i + 1) * stripeWidth, 0).x;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(x1, frame.y, x2 - x1, frame.h);
  }

  ctx.fillStyle = 'rgba(78,54,31,0.22)';
  for (let i = 0; i < 34; i++) {
    const wx = 3 + hash01(i, 1) * (WORLD.width - 6);
    const wy = 3 + hash01(i, 2) * (WORLD.height - 6);
    const p = worldToScreen(wx, wy);
    const rx = worldScaleX(1.6 + hash01(i, 3) * 4.6);
    const ry = worldScaleY(0.42 + hash01(i, 4) * 1.15);
    if (p.x + rx < frame.x || p.x - rx > frame.x + frame.w || p.y + ry < frame.y || p.y - ry > frame.y + frame.h) continue;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, (hash01(i, 5) - 0.5) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  const sheen = ctx.createLinearGradient(frame.x, frame.y, frame.x, frame.y + frame.h);
  sheen.addColorStop(0, 'rgba(190,255,236,0.08)');
  sheen.addColorStop(0.45, 'rgba(190,255,236,0.015)');
  sheen.addColorStop(1, 'rgba(12,18,14,0.1)');
  ctx.fillStyle = sheen;
  ctx.fillRect(frame.x, frame.y, frame.w, frame.h);

  for (const pool of [
    { x: 0.3, y: 0.38, r: 0.52, a: 0.075 },
    { x: 0.72, y: 0.62, r: 0.55, a: 0.065 },
    { x: 0.5, y: 0.5, r: 0.72, a: 0.05 },
  ]) {
    const cx = frame.x + frame.w * pool.x;
    const cy = frame.y + frame.h * pool.y;
    const radius = frame.w * pool.r;
    const light = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    light.addColorStop(0, `rgba(255,244,198,${pool.a})`);
    light.addColorStop(0.55, `rgba(255,244,198,${pool.a * 0.42})`);
    light.addColorStop(1, 'rgba(255,244,198,0)');
    ctx.fillStyle = light;
    ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
  }

  for (const puddle of match.weather.puddles) {
    const p = worldToScreen(puddle.x, puddle.y);
    const rx = worldScaleX(puddle.rx);
    const ry = worldScaleY(puddle.ry);
    const alpha = 0.14 + puddle.depth * 0.13;
    const water = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rx);
    water.addColorStop(0, `rgba(148,210,205,${alpha})`);
    water.addColorStop(0.65, `rgba(64,103,93,${alpha * 0.7})`);
    water.addColorStop(1, 'rgba(31,59,45,0)');
    ctx.fillStyle = water;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(210,255,246,${alpha * 0.65})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(p.x - rx * 0.1, p.y - ry * 0.2, rx * 0.55, ry * 0.42, -0.1, 0, Math.PI * 1.5);
    ctx.stroke();
  }
  ctx.restore();
}
