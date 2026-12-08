import { pitchFrame, worldScaleX, worldScaleY, worldToScreen } from './projection.js';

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
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(frame.x + (frame.w / 12) * i, frame.y, frame.w / 12, frame.h);
  }

  ctx.fillStyle = 'rgba(78,54,31,0.22)';
  for (let i = 0; i < 28; i++) {
    const x = frame.x + ((i * 173) % frame.w);
    const y = frame.y + ((i * 97) % frame.h);
    const w = 35 + ((i * 29) % 75);
    const h = 8 + ((i * 11) % 20);
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, ((i * 13) % 10) / 10, 0, Math.PI * 2);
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
