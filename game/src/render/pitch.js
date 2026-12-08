import { VIEW, WORLD } from '../config.js';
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

function drawRainCrowd(ctx, frame, time) {
  const ponchos = ['#f2c230', '#e97642', '#31b8c6', '#d84232', '#e8df91'];
  for (const row of [
    { y: frame.y - 20, flip: 1 },
    { y: frame.y + frame.h + 20, flip: -1 },
  ]) {
    for (let i = 0; i < 42; i++) {
      const x = frame.x - 12 + i * 28 + ((i * 17) % 9);
      const bob = Math.sin(time * 3 + i * 1.7) * 1.2;
      const color = ponchos[(i * 7 + (row.flip > 0 ? 0 : 2)) % ponchos.length];
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(x, row.y + bob, 7.5, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#25140c';
      ctx.beginPath();
      ctx.arc(x, row.y + 3 * row.flip + bob, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(x - 3, row.y + 5 * row.flip + bob, 6, 7 * row.flip);
    }
  }

  ctx.save();
  ctx.fillStyle = 'rgba(215,192,115,0.68)';
  ctx.font = '900 9px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  const boards = [
    { x: 20, y: 178, text: 'KOPI' },
    { x: 20, y: 262, text: 'HUJAN' },
    { x: 20, y: 346, text: 'REBANA' },
    { x: 1260, y: 218, text: 'SATE' },
    { x: 1260, y: 302, text: 'BANJIR' },
    { x: 1260, y: 386, text: 'LIGA' },
  ];
  for (const board of boards) {
    ctx.save();
    ctx.translate(board.x, board.y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(board.text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function drawKampungDetail(ctx, frame, time) {
  const flags = ['#f2c230', '#82ddd2', '#e97642', '#e8df91', '#d84232'];
  ctx.save();
  for (const rope of [
    { y: frame.y - 7, drop: 5 },
    { y: frame.y + frame.h + 7, drop: -5 },
  ]) {
    ctx.strokeStyle = 'rgba(226,207,139,0.46)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(frame.x + 2, rope.y);
    for (let x = frame.x + 2; x < frame.x + frame.w - 2; x += 48) {
      ctx.quadraticCurveTo(x + 24, rope.y + rope.drop, x + 48, rope.y);
    }
    ctx.stroke();
    for (let i = 0; i < 25; i++) {
      const x = frame.x + 18 + i * 46;
      const sway = Math.sin(time * 2.2 + i) * 1.2;
      ctx.fillStyle = flags[(i * 3) % flags.length];
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(x, rope.y + 1);
      ctx.lineTo(x + 10, rope.y + 1);
      ctx.lineTo(x + 5 + sway, rope.y + rope.drop + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  for (const row of [frame.y - 25, frame.y + frame.h + 14]) {
    for (let i = 3; i < 42; i += 6) {
      const x = frame.x - 12 + i * 28 + ((i * 17) % 9);
      const color = flags[(i + 1) % flags.length];
      ctx.strokeStyle = 'rgba(232,223,145,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, row + 1);
      ctx.lineTo(x, row + 12);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(x, row + 2, 10, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  const stalls = [
    { x: frame.x + frame.w - 90, y: frame.y - 47, sign: 'SATE' },
    { x: frame.x + 22, y: frame.y + frame.h + 1, sign: 'KOPI' },
  ];
  for (const stall of stalls) {
    ctx.fillStyle = '#3b1d12';
    ctx.fillRect(stall.x, stall.y + 12, 62, 17);
    ctx.fillStyle = '#e97642';
    ctx.beginPath();
    ctx.moveTo(stall.x - 5, stall.y + 13);
    ctx.lineTo(stall.x + 31, stall.y - 1);
    ctx.lineTo(stall.x + 67, stall.y + 13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2c230';
    ctx.font = '900 7px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(stall.sign, stall.x + 31, stall.y + 24);
    ctx.fillStyle = 'rgba(255,218,125,0.32)';
    ctx.fillRect(stall.x + 8, stall.y + 15, 46, 4);
  }
  ctx.restore();
}

function drawCommunityFrame(ctx, time) {
  const frame = pitchFrame();
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#07110f');
  sky.addColorStop(0.52, '#0a1b15');
  sky.addColorStop(1, '#030907');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  ctx.fillStyle = '#04100c';
  for (let i = 0; i < 24; i++) {
    const x = i * 58 + ((i * 37) % 29);
    const h = 26 + ((i * 19) % 34);
    ctx.beginPath();
    ctx.moveTo(x, frame.y - 12);
    ctx.lineTo(x + 18, frame.y - h - 18);
    ctx.lineTo(x + 38, frame.y - 12);
    ctx.closePath();
    ctx.fill();
  }

  for (const light of [
    { x: 36, y: 74, flip: 1 }, { x: 1244, y: 74, flip: -1 },
    { x: 36, y: 720, flip: 1 }, { x: 1244, y: 720, flip: -1 },
  ]) {
    ctx.strokeStyle = '#182a24';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(light.x, light.y + 18);
    ctx.lineTo(light.x + light.flip * 10, light.y - 24);
    ctx.stroke();
    const glow = ctx.createRadialGradient(light.x, light.y - 25, 0, light.x, light.y - 25, 170);
    glow.addColorStop(0, 'rgba(238,255,220,0.18)');
    glow.addColorStop(1, 'rgba(238,255,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(light.x - 170, light.y - 195, 340, 340);
    ctx.fillStyle = '#e8f2ca';
    for (let i = 0; i < 4; i++) ctx.fillRect(light.x - 13 + i * 7, light.y - 31, 4, 5);
  }

  ctx.fillStyle = '#13271f';
  ctx.fillRect(frame.x - 30, frame.y - 28, frame.w + 60, 18);
  ctx.fillRect(frame.x - 30, frame.y + frame.h + 10, frame.w + 60, 18);
  drawRainCrowd(ctx, frame, time);
  drawKampungDetail(ctx, frame, time);
  ctx.fillStyle = '#d7c073';
  ctx.font = '700 10px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  const banner = 'MONSOON LIGA · KAMPUNG NIGHT FOOTBALL · 4 CLUBS · 40 PLAYERS · 12 ACTIONS · 8-MINUTE SEASONS';
  ctx.fillText(banner, VIEW.width / 2, frame.y - 15);
  ctx.fillText('RAIN-SAFE FOOTBALL · COMMUNITY PITCH · NO REPLAY NEEDED', VIEW.width / 2, frame.y + frame.h + 23);
  ctx.restore();
}

function drawTurf(ctx, match) {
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

function drawMarkings(ctx) {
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

function drawGoals(ctx) {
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

export function drawPitchSurface(ctx, match) {
  drawTurf(ctx, match);
  drawMarkings(ctx);
  drawGoals(ctx);

  const frame = pitchFrame();
  ctx.strokeStyle = 'rgba(4,9,7,0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);
}

export function drawPitch(ctx, match) {
  drawCommunityFrame(ctx, match.time);
  drawPitchSurface(ctx, match);
}
