import { VIEW } from '../config.js';
import { pitchFrame } from './projection.js';

function drawRainCrowd(ctx, frame, time, celebration = 0) {
  const ponchos = ['#f2c230', '#e97642', '#31b8c6', '#d84232', '#e8df91'];
  for (const row of [
    { y: frame.y - 20, flip: 1 },
    { y: frame.y + frame.h + 20, flip: -1 },
  ]) {
    for (let i = 0; i < 42; i++) {
      const x = frame.x - 12 + i * 28 + ((i * 17) % 9);
      const excitement = 1 + celebration * 4.8;
      const bob = Math.sin(time * (3 + celebration * 6) + i * 1.7) * (1.2 + celebration * 3.6);
      const color = ponchos[(i * 7 + (row.flip > 0 ? 0 : 2)) % ponchos.length];
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.72 + celebration * 0.18;
      ctx.beginPath();
      ctx.arc(x, row.y + bob, 7.5 + celebration * 1.4, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#25140c';
      ctx.beginPath();
      ctx.arc(x, row.y + 3 * row.flip + bob, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(x - 3, row.y + 5 * row.flip + bob, 6, 7 * row.flip);
      if (celebration > 0.06 && i % 3 === 0) {
        const wave = Math.sin(time * 12 + i) * 2.5;
        ctx.strokeStyle = '#f4f0d5';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x - 4, row.y + bob);
        ctx.lineTo(x - 8 - wave, row.y + bob - 8 * excitement * row.flip);
        ctx.moveTo(x + 4, row.y + bob);
        ctx.lineTo(x + 8 + wave, row.y + bob - 8 * excitement * row.flip);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? '#f2c230' : '#82ddd2';
        ctx.beginPath();
        ctx.moveTo(x + 8 + wave, row.y + bob - 8 * excitement * row.flip);
        ctx.lineTo(x + 18 + wave, row.y + bob - 6 * excitement * row.flip);
        ctx.lineTo(x + 8 + wave, row.y + bob - 3 * excitement * row.flip);
        ctx.closePath();
        ctx.fill();
      }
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

export function drawCommunityFrame(ctx, match) {
  const time = match.time;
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
  drawRainCrowd(ctx, frame, time, match.crowdPulse ?? 0);
  drawKampungDetail(ctx, frame, time);
  ctx.fillStyle = '#d7c073';
  ctx.font = '700 10px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  const banner = 'MONSOON LIGA · KAMPUNG NIGHT FOOTBALL · 4 CLUBS · 44 PLAYERS · 12 ACTIONS · 8-MINUTE SEASONS';
  ctx.fillText(banner, VIEW.width / 2, frame.y - 15);
  ctx.fillText('RAIN-SAFE FOOTBALL · COMMUNITY PITCH · NO REPLAY NEEDED', VIEW.width / 2, frame.y + frame.h + 23);
  ctx.restore();
}
