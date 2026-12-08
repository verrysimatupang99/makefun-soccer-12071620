import { clamp, pulse } from '../math.js';
import { teamOf } from '../actions.js';
import { worldScaleX, worldToScreen } from './projection.js';

function skinTone(player) {
  return ['#8b5a36', '#9f653a', '#74462d', '#ad7146'][(player.clubIndex + player.number) % 4];
}

function keeperClubFor(player, club) {
  if (player.role !== 'GK') return club;
  return {
    ...club,
    pattern: 'keeper',
    colors: {
      primary: player.team === 'home' ? '#31b8c6' : '#e8df91',
      secondary: club.colors.primary,
      trim: '#07120e',
      socks: '#101918',
      number: '#07120e',
    },
  };
}

function roundedTorsoPath(ctx, width, height) {
  const w = width;
  const h = height;
  ctx.beginPath();
  ctx.moveTo(-w * 0.43, -h * 0.52);
  ctx.quadraticCurveTo(0, -h * 0.64, w * 0.43, -h * 0.52);
  ctx.lineTo(w * 0.5, h * 0.34);
  ctx.quadraticCurveTo(w * 0.28, h * 0.55, 0, h * 0.55);
  ctx.quadraticCurveTo(-w * 0.28, h * 0.55, -w * 0.5, h * 0.34);
  ctx.closePath();
}

function fillKitTorso(ctx, club, width, height) {
  const { primary, secondary, trim } = club.colors;
  roundedTorsoPath(ctx, width, height);
  ctx.fillStyle = primary;
  ctx.fill();

  ctx.save();
  roundedTorsoPath(ctx, width, height);
  ctx.clip();
  ctx.fillStyle = secondary;
  if (club.pattern === 'sash') {
    ctx.save();
    ctx.rotate(-0.5);
    ctx.fillRect(-width * 0.9, -height * 0.1, width * 1.8, height * 0.22);
    ctx.restore();
  } else if (club.pattern === 'stripes') {
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(i * width * 0.23 - width * 0.055, -height * 0.6, width * 0.11, height * 1.2);
    }
  } else if (club.pattern === 'hoops') {
    for (let i = -1; i <= 1; i++) {
      ctx.fillRect(-width * 0.58, i * height * 0.24 - height * 0.045, width * 1.16, height * 0.09);
    }
  } else if (club.pattern === 'halves') {
    ctx.fillRect(0, -height * 0.62, width * 0.58, height * 1.24);
    ctx.fillStyle = trim;
    ctx.fillRect(-width * 0.045, -height * 0.62, width * 0.09, height * 1.24);
  } else if (club.pattern === 'keeper') {
    ctx.fillRect(-width * 0.58, -height * 0.18, width * 1.16, height * 0.18);
    ctx.fillRect(-width * 0.58, height * 0.2, width * 1.16, height * 0.08);
  }
  ctx.restore();

  roundedTorsoPath(ctx, width, height);
  ctx.strokeStyle = trim;
  ctx.lineWidth = Math.max(1.2, width * 0.055);
  ctx.stroke();
}

function drawGroundRing(ctx, match, player, p, r) {
  if (player.selected) {
    const ring = r + 8 + pulse(match.time, 0.7) * 2.2;
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, ring, ring * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f2c230';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r * 3.25 - 9);
    ctx.lineTo(p.x - 8, p.y - r * 3.25 + 1);
    ctx.lineTo(p.x + 8, p.y - r * 3.25 + 1);
    ctx.closePath();
    ctx.fill();
  } else if (player.team === 'home') {
    ctx.strokeStyle = 'rgba(242,194,48,0.24)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, r + 3.5, (r + 3.5) * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShadowAndSpray(ctx, match, player, p, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 5, r * 1.05, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(164,226,211,0.09)';
  ctx.beginPath();
  ctx.ellipse(p.x + 1, p.y + 8, r * 0.95, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  const speed = Math.hypot(player.vx, player.vy);
  if (speed < 2.1 || player.role === 'GK') return;
  const angle = Math.atan2(player.vy, player.vx);
  const length = clamp(speed * 2.7, 8, 24);
  const shimmer = pulse(match.time + player.number * 0.13, 1.7);
  ctx.save();
  ctx.translate(p.x, p.y + 2);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(210,245,235,${0.16 + clamp(speed / 10, 0, 1) * 0.2})`;
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, side * r * 0.23);
    ctx.lineTo(-r * 0.42 - length * (0.75 + shimmer * 0.25), side * (r * 0.23 + 2.7));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232,250,244,0.38)';
  ctx.beginPath();
  ctx.arc(-r * 0.72 - length * 0.55, -r * 0.28, 1.45, 0, Math.PI * 2);
  ctx.arc(-r * 0.72 - length * 0.38, r * 0.34, 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSlidingFigure(ctx, match, player, club, r, angle) {
  const skin = skinTone(player);
  ctx.save();
  ctx.rotate(angle);
  ctx.translate(0, -r * 0.2);

  ctx.strokeStyle = club.colors.socks;
  ctx.lineWidth = r * 0.25;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.35, -r * 0.12);
  ctx.lineTo(-r * 1.35, -r * 0.42);
  ctx.moveTo(-r * 0.25, r * 0.12);
  ctx.lineTo(-r * 1.18, r * 0.43);
  ctx.stroke();

  ctx.save();
  ctx.translate(r * 0.1, 0);
  ctx.rotate(Math.PI / 2);
  fillKitTorso(ctx, club, r * 1.12, r * 1.42);
  ctx.restore();

  ctx.strokeStyle = skin;
  ctx.lineWidth = r * 0.18;
  ctx.beginPath();
  ctx.moveTo(r * 0.15, -r * 0.42);
  ctx.lineTo(r * 0.82, -r * 0.8);
  ctx.moveTo(r * 0.1, r * 0.42);
  ctx.lineTo(r * 0.68, r * 0.74);
  ctx.stroke();

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(r * 0.98, 0, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#11100d';
  ctx.beginPath();
  ctx.arc(r * 1.06, -r * 0.07, r * 0.2, Math.PI * 1.1, Math.PI * 1.9);
  ctx.fill();
  ctx.restore();
}

function drawUprightFigure(ctx, match, player, club, r) {
  const skin = skinTone(player);
  const speed = Math.hypot(player.vx, player.vy);
  const run = clamp(speed / 9, 0, 1);
  const phase = match.time * (8.5 + run * 4.8) + player.number * 1.37;
  const stride = Math.sin(phase) * run;
  const bob = Math.abs(Math.cos(phase)) * r * 0.08 * run;
  const angle = Math.atan2(player.dirY, player.dirX);
  const forwardX = Math.cos(angle);
  const forwardY = Math.sin(angle) * 0.45;
  const perpX = -Math.sin(angle);
  const perpY = Math.cos(angle) * 0.45;
  const hipY = -r * 0.82 - bob;
  const torsoY = -r * 1.55 - bob;
  const headY = -r * 2.52 - bob;
  const forwardLean = clamp(player.vx / 9, -1, 1) * 0.12;
  if (Math.abs(forwardLean) > 0.01) ctx.transform(1, 0, -forwardLean, 1, 0, 0);

  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const swing = stride * side;
    const footX = perpX * side * r * 0.38 + forwardX * swing * r * 0.46;
    const footY = perpY * side * r * 0.38 + forwardY * swing * r * 0.46 + r * 0.02;
    const kneeX = perpX * side * r * 0.25 + forwardX * swing * r * 0.18;
    const kneeY = hipY + r * 0.43 + perpY * side * r * 0.1;
    ctx.strokeStyle = club.colors.socks;
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(perpX * side * r * 0.18, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.stroke();
    ctx.fillStyle = '#090c0a';
    ctx.beginPath();
    ctx.ellipse(footX + forwardX * r * 0.1, footY + 1, r * 0.22, r * 0.1, angle * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.fillStyle = club.colors.secondary;
  ctx.strokeStyle = club.colors.trim;
  ctx.lineWidth = Math.max(1, r * 0.055);
  ctx.beginPath();
  ctx.moveTo(-r * 0.43, hipY - r * 0.04);
  ctx.lineTo(r * 0.43, hipY - r * 0.04);
  ctx.lineTo(r * 0.34, hipY + r * 0.36);
  ctx.lineTo(r * 0.08, hipY + r * 0.32);
  ctx.lineTo(0, hipY + r * 0.12);
  ctx.lineTo(-r * 0.08, hipY + r * 0.32);
  ctx.lineTo(-r * 0.34, hipY + r * 0.36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  for (const side of [-1, 1]) {
    const swing = -stride * side;
    const shoulderX = perpX * side * r * 0.54;
    const shoulderY = torsoY - r * 0.3;
    const handX = perpX * side * r * 0.72 + forwardX * swing * r * 0.34;
    const handY = torsoY + r * 0.42 + forwardY * swing * r * 0.22;
    ctx.strokeStyle = club.colors.primary;
    ctx.lineWidth = r * 0.18;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    ctx.fillStyle = player.role === 'GK' ? '#e8df91' : skin;
    ctx.beginPath();
    ctx.arc(handX, handY, r * (player.role === 'GK' ? 0.18 : 0.13), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(forwardX * r * 0.05 * run, torsoY);
  ctx.rotate(clamp(forwardX * run * 0.08 + player.vy * 0.004, -0.13, 0.13));
  fillKitTorso(ctx, club, r * 1.18, r * 1.38);
  ctx.fillStyle = club.colors.number ?? '#07120e';
  ctx.font = `900 ${Math.max(9, r * 0.52)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), 0, r * 0.02);
  ctx.restore();

  const headX = forwardX * r * 0.13 * (0.4 + run);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(headX, headY, r * 0.39, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#11100d';
  ctx.beginPath();
  ctx.arc(headX - forwardX * r * 0.06, headY - r * 0.12, r * 0.39, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.fillStyle = '#07120e';
  ctx.beginPath();
  ctx.arc(headX + forwardX * r * 0.18 - perpX * r * 0.09, headY - r * 0.02, r * 0.035, 0, Math.PI * 2);
  ctx.arc(headX + forwardX * r * 0.18 + perpX * r * 0.09, headY - r * 0.02, r * 0.035, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPlayerFigure(ctx, match, player) {
  const club = keeperClubFor(player, teamOf(match, player.team).club);
  const p = worldToScreen(player.x, player.y);
  const cameraScale = worldScaleX(player.radius);
  const r = cameraScale * 1.3;
  const angle = Math.atan2(player.dirY, player.dirX);
  drawShadowAndSpray(ctx, match, player, p, r);
  drawGroundRing(ctx, match, player, p, r);

  const surge = match.surge?.[player.team];
  if (surge?.active > 0) {
    const pulseWidth = 1 + pulse(match.time + player.number * 0.07, 1.4) * 0.35;
    ctx.strokeStyle = player.team === 'home' ? 'rgba(246,213,106,0.72)' : 'rgba(130,221,210,0.52)';
    ctx.lineWidth = 2.4 * pulseWidth;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, r * 1.55, r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = player.team === 'home' ? 'rgba(246,213,106,0.16)' : 'rgba(130,221,210,0.11)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - r * 1.25, r * 0.95, r * 1.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  if (player.tackleTimer > 0 || player.slipTimer > 0 || player.diveTimer > 0) {
    drawSlidingFigure(ctx, match, player, club, r, angle);
  } else {
    drawUprightFigure(ctx, match, player, club, r);
  }
  ctx.restore();

  if (match.phase === 'goal' && match.replayEvidence?.scorerId === player.id) {
    const wave = Math.sin(match.time * 10) * 3;
    ctx.strokeStyle = 'rgba(255,223,104,0.92)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.5, p.y - r * 1.2);
    ctx.lineTo(p.x - r * 1.15 - wave, p.y - r * 2.65);
    ctx.moveTo(p.x + r * 0.5, p.y - r * 1.2);
    ctx.lineTo(p.x + r * 1.15 + wave, p.y - r * 2.65);
    ctx.stroke();
    ctx.strokeStyle = `rgba(242,194,48,${0.46 + pulse(match.time, 1.2) * 0.28})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, r * 1.9, r * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffdf68';
    ctx.font = `900 ${Math.max(9, r * 0.55)}px Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('GOAL', p.x, p.y - r * 3.1);
  }

  if (player.tackleTimer > 0 || player.slipTimer > 0 || player.diveTimer > 0) {
    ctx.strokeStyle = player.slipTimer > 0 ? 'rgba(130,221,210,0.9)' : 'rgba(190,244,235,0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, r + 7 + Math.max(player.tackleTimer, player.slipTimer, player.diveTimer) * 15, (r + 7) * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (player.selected || player.stamina < 38) {
    const w = 38;
    const stamina = clamp(player.stamina / 100, 0, 1);
    ctx.fillStyle = 'rgba(2,10,8,0.78)';
    ctx.fillRect(p.x - w / 2, p.y + r * 0.62 + 9, w, 5);
    ctx.fillStyle = stamina > 0.55 ? '#8be28b' : stamina > 0.28 ? '#f2c230' : '#e84f3d';
    ctx.fillRect(p.x - w / 2, p.y + r * 0.62 + 9, w * stamina, 5);
  }

  if (player.yellowCards > 0) {
    ctx.fillStyle = '#f4c22e';
    ctx.fillRect(p.x + r * 0.72, p.y - r * 2.7, 6, 9);
    ctx.strokeStyle = '#211606';
    ctx.strokeRect(p.x + r * 0.72, p.y - r * 2.7, 6, 9);
  }
}
