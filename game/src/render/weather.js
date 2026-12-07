import { VIEW } from '../config.js';
import { pitchFrame } from './projection.js';

function hash01(index, salt) {
  const x = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function drawWeather(ctx, match, foreground = true) {
  const frame = pitchFrame();
  const intensity = match.weather.intensity;
  const time = match.weather.time;
  ctx.save();

  if (!foreground) {
    const mist = ctx.createLinearGradient(0, frame.y, 0, frame.y + frame.h);
    mist.addColorStop(0, 'rgba(149,200,191,0.04)');
    mist.addColorStop(0.5, 'rgba(149,200,191,0.09)');
    mist.addColorStop(1, 'rgba(8,16,13,0.12)');
    ctx.fillStyle = mist;
    ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
    ctx.restore();
    return;
  }

  const drops = Math.floor(120 + intensity * 100);
  ctx.lineCap = 'round';
  for (let i = 0; i < drops; i++) {
    const baseX = hash01(i, 1) * (VIEW.width + 220) - 110;
    const baseY = hash01(i, 2) * (VIEW.height + 180) - 90;
    const speed = 260 + hash01(i, 3) * 270 * intensity;
    const wind = -75 - intensity * 28;
    const x = (baseX + wind * time + VIEW.width * 2) % (VIEW.width + 160) - 80;
    const y = (baseY + speed * time) % (VIEW.height + 130) - 65;
    const len = 9 + hash01(i, 4) * 16 * intensity;
    const alpha = 0.13 + hash01(i, 5) * 0.24;
    ctx.strokeStyle = `rgba(178,225,222,${alpha})`;
    ctx.lineWidth = hash01(i, 6) > 0.82 ? 1.6 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.28, y + len);
    ctx.stroke();
  }

  for (let i = 0; i < 34; i++) {
    const x = frame.x + hash01(i, 8) * frame.w;
    const y = frame.y + hash01(i, 9) * frame.h;
    const phase = (time * (0.7 + hash01(i, 10)) + hash01(i, 11)) % 1;
    if (phase > 0.2) continue;
    const r = 2 + phase * 22;
    ctx.strokeStyle = `rgba(202,245,238,${(0.2 - phase) * 1.8})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (match.weather.lightning > 0) {
    ctx.fillStyle = `rgba(220,244,255,${match.weather.lightning * 0.35})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.strokeStyle = `rgba(238,255,255,${match.weather.lightning})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const boltX = 90 + hash01(Math.floor(time), 13) * 1100;
    ctx.moveTo(boltX, 0);
    ctx.lineTo(boltX + 18, 28);
    ctx.lineTo(boltX - 6, 57);
    ctx.lineTo(boltX + 14, 88);
    ctx.stroke();
  }

  const vignette = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 180, VIEW.width / 2, VIEW.height / 2, 720);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
}
