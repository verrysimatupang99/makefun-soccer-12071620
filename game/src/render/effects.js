import { clamp } from '../math.js';
import { worldToScreen } from './projection.js';

function drawVerdictEffect(ctx, effect, p, t, alpha) {
  ctx.globalAlpha = alpha;
  const titleSize = Math.round(13 * effect.size);
  ctx.font = `900 ${titleSize}px Trebuchet MS, sans-serif`;
  const titleWidth = ctx.measureText(effect.text).width;
  ctx.font = `800 ${Math.max(7, Math.round(8.5 * effect.size))}px Trebuchet MS, sans-serif`;
  const detailWidth = effect.detail ? ctx.measureText(effect.detail).width : 0;
  const width = Math.max(titleWidth, detailWidth) + 20;
  const height = effect.detail ? 34 * effect.size : 22 * effect.size;
  const y = p.y - 42 - t * 20;
  ctx.fillStyle = 'rgba(3,13,10,0.86)';
  ctx.strokeStyle = effect.color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(p.x - width / 2, y, width, height, 7);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = effect.color;
  ctx.font = `900 ${titleSize}px Trebuchet MS, sans-serif`;
  ctx.fillText(effect.text, p.x, y + 14 * effect.size);
  if (effect.detail) {
    ctx.fillStyle = '#d6eee1';
    ctx.font = `800 ${Math.max(7, Math.round(8.5 * effect.size))}px Trebuchet MS, sans-serif`;
    ctx.fillText(effect.detail, p.x, y + 26 * effect.size);
  }
}

export function drawEffects(ctx, match) {
  for (const effect of match.effects) {
    const p = worldToScreen(effect.x, effect.y);
    const t = clamp(effect.age / effect.life, 0, 1);
    const alpha = 1 - t;
    ctx.save();
    if (effect.type === 'drop') {
      ctx.fillStyle = effect.color.replace(')', `,${alpha})`).replace('rgb(', 'rgba(');
      if (!effect.color.startsWith('rgb')) ctx.fillStyle = effect.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, effect.size * 2.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect.type === 'splashring' || effect.type === 'touchring' || effect.type === 'switchring') {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = effect.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, (8 + t * 22) * effect.size, (3 + t * 9) * effect.size, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (effect.type === 'card') {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = effect.color;
      ctx.fillRect(p.x - 5 * effect.size, p.y - 28 - t * 10, 10 * effect.size, 15 * effect.size);
      ctx.strokeStyle = '#211606';
      ctx.strokeRect(p.x - 5 * effect.size, p.y - 28 - t * 10, 10 * effect.size, 15 * effect.size);
    } else if (effect.type === 'verdict') {
      drawVerdictEffect(ctx, effect, p, t, alpha);
    } else if (effect.type === 'savetext') {
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(18 * effect.size)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = effect.color;
      ctx.fillText(effect.text, p.x, p.y - 20 - t * 22);
    }
    ctx.restore();
  }
}
