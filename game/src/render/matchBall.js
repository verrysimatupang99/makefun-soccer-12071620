import { clamp } from '../math.js';
import { cameraState, worldToScreen } from './projection.js';

export function drawBall(ctx, match) {
  const ball = match.ball;
  const zoom = cameraState().zoom;
  const zoomBoost = 0.82 + zoom * 0.18;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 1; i < ball.trail.length; i++) {
    const previous = worldToScreen(ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z);
    const point = worldToScreen(ball.trail[i].x, ball.trail[i].y, ball.trail[i].z);
    const alpha = clamp((i / ball.trail.length) * 0.24 - ball.trail[i].age * 0.04, 0, 0.24);
    if (alpha <= 0) continue;
    ctx.strokeStyle = `rgba(164,226,211,${alpha})`;
    ctx.lineWidth = (1.2 + i * 0.22) * zoomBoost;
    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const p = worldToScreen(point.x, point.y, point.z);
    const alpha = clamp((i / ball.trail.length) * 0.3 - point.age * 0.05, 0, 0.3);
    if (alpha <= 0) continue;
    ctx.fillStyle = `rgba(220,255,244,${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, (2.7 + i * 0.2) * zoomBoost, 0, Math.PI * 2);
    ctx.fill();
  }

  const ground = worldToScreen(ball.x, ball.y, 0);
  const p = worldToScreen(ball.x, ball.y, ball.z);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(ground.x + 3, ground.y + 4, (6 + ball.z * 1.2) * zoomBoost, (3 + ball.z * 0.3) * zoomBoost, 0, 0, Math.PI * 2);
  ctx.fill();

  const radius = (6.6 + ball.z * 0.34) * zoomBoost;
  const halo = ctx.createRadialGradient(p.x, p.y, radius * 0.4, p.x, p.y, radius * 2.6);
  halo.addColorStop(0, 'rgba(240,255,246,0.34)');
  halo.addColorStop(0.55, 'rgba(240,255,246,0.1)');
  halo.addColorStop(1, 'rgba(240,255,246,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const gradient = ctx.createRadialGradient(p.x - 2, p.y - 2, 0, p.x, p.y, radius);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.55, '#e8ead8');
  gradient.addColorStop(1, '#9aa995');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17251f';
  for (let i = 0; i < 5; i++) {
    const angle = match.time * 5 + i * Math.PI * 0.4;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(angle) * radius * 0.45, p.y + Math.sin(angle) * radius * 0.45, radius * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
