import { TACTICS, WORLD } from '../config.js';
import { absoluteX, clamp, orientedX, pulse } from '../math.js';
import { ballOwner, teamOf } from '../actions.js';
import { activePlayers } from '../teams.js';
import { pitchFrame, worldScaleX, worldScaleY, worldToScreen } from './projection.js';
import { drawMatchAnalysisBehind, drawMatchAnalysisFront } from './analysis.js';

function drawArrow(ctx, x1, y1, x2, y2, color, width = 3) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - Math.cos(angle - 0.55) * 13, y2 - Math.sin(angle - 0.55) * 13);
  ctx.lineTo(x2 - Math.cos(angle + 0.55) * 13, y2 - Math.sin(angle + 0.55) * 13);
  ctx.closePath();
  ctx.fill();
}

function drawPassLane(ctx, match) {
  if (!match.passLane) return;
  const lane = match.passLane;
  const a = worldToScreen(lane.x1, lane.y1, 0.15);
  const b = worldToScreen(lane.x2, lane.y2, 0.15);
  const fade = clamp(1 - lane.age / lane.ttl, 0, 1);
  const color = lane.type === 'through' ? `rgba(242,194,48,${0.58 + fade * 0.34})` : `rgba(130,221,210,${0.5 + fade * 0.34})`;
  ctx.save();
  ctx.setLineDash(lane.type === 'through' ? [14, 8] : [9, 7]);
  ctx.lineDashOffset = -match.time * 38;
  drawArrow(ctx, a.x, a.y, b.x, b.y, color, lane.type === 'through' ? 4.2 : 3.2);
  ctx.setLineDash([]);
  if (lane.targetId) {
    const target = match.players.find((player) => player.id === lane.targetId);
    if (target) {
      const p = worldToScreen(target.x, target.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15 + pulse(match.time, 0.9) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const midX = (a.x + b.x) / 2;
  const midY = (a.y + b.y) / 2;
  ctx.font = '800 11px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(5,18,14,0.78)';
  const label = lane.type === 'through' ? 'THROUGH LANE' : lane.type === 'cross' ? 'CROSS' : 'PASS LANE';
  const width = ctx.measureText(label).width + 14;
  ctx.fillRect(midX - width / 2, midY - 18, width, 17);
  ctx.fillStyle = lane.type === 'through' ? '#f6d56a' : '#a8eee4';
  ctx.fillText(label, midX, midY - 5);
  ctx.restore();
}

function drawOffsideLightLine(ctx, match) {
  const owner = ballOwner(match);
  const attackingSide = owner?.team ?? match.ball.lastTouchTeam ?? 'home';
  const attackingTeam = teamOf(match, attackingSide);
  const defendingTeam = teamOf(match, attackingSide === 'home' ? 'away' : 'home');
  const defenders = activePlayers(defendingTeam);
  if (defenders.length < 2) return;
  const us = defenders
    .map((player) => orientedX(player.x, attackingTeam.attackDirection, WORLD.width))
    .sort((a, b) => b - a);
  const lineU = us[1] ?? 1;
  if (lineU < 0.48) return;
  const x = absoluteX(lineU, attackingTeam.attackDirection, WORLD.width);
  const top = worldToScreen(x, 2);
  const bottom = worldToScreen(x, WORLD.height - 2);
  ctx.save();
  ctx.strokeStyle = 'rgba(233,103,65,0.38)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(233,103,65,0.78)';
  ctx.font = '800 10px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OFFSIDE-LIGHT', (top.x + bottom.x) / 2, top.y + 13);
  ctx.restore();
}

function drawPlayerShadow(ctx, player, z = 0) {
  const p = worldToScreen(player.x, player.y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 5, worldScaleX(player.radius) * 0.95, worldScaleY(player.radius) * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(164,226,211,0.08)';
  ctx.beginPath();
  ctx.ellipse(p.x + 1, p.y + 9 + z * 2, worldScaleX(player.radius) * 0.9, worldScaleY(player.radius) * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
}

function kitPatternLocal(ctx, club, r) {
  const { primary, secondary, trim } = club.colors;
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.9, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.9, r * 0.72, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = secondary;
  if (club.pattern === 'sash') {
    ctx.save();
    ctx.rotate(-0.58);
    ctx.fillRect(-r * 1.25, -r * 0.16, r * 2.5, r * 0.32);
    ctx.restore();
  } else if (club.pattern === 'stripes') {
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * r * 0.42 - r * 0.1, -r * 0.72, r * 0.2, r * 1.44);
  } else if (club.pattern === 'hoops') {
    for (let i = -1; i <= 1; i++) ctx.fillRect(-r * 1.05, i * r * 0.38 - r * 0.08, r * 2.1, r * 0.16);
  } else if (club.pattern === 'halves') {
    ctx.fillRect(0, -r * 0.72, r * 1.05, r * 1.44);
    ctx.fillStyle = trim;
    ctx.fillRect(-r * 0.09, -r * 0.72, r * 0.18, r * 1.44);
  }
  ctx.restore();

  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.9, r * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawMotionSpray(ctx, match, player, p, r) {
  const speed = Math.hypot(player.vx, player.vy);
  if (speed < 2.1 || player.role === 'GK') return;
  const angle = Math.atan2(player.vy, player.vx);
  const length = clamp(speed * 2.4, 7, 19);
  const shimmer = pulse(match.time + player.number * 0.13, 1.7);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(210,245,235,${0.12 + clamp(speed / 10, 0, 1) * 0.18})`;
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, side * r * 0.32);
    ctx.lineTo(-r * 0.55 - length * (0.75 + shimmer * 0.25), side * (r * 0.32 + 2.5));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(232,250,244,0.32)';
  ctx.beginPath();
  ctx.arc(-r * 0.8 - length * 0.55, -r * 0.42, 1.2, 0, Math.PI * 2);
  ctx.arc(-r * 0.8 - length * 0.38, r * 0.48, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, match, player) {
  const club = teamOf(match, player.team).club;
  const p = worldToScreen(player.x, player.y);
  const r = worldScaleX(player.radius) * 1.03;
  const angle = Math.atan2(player.dirY, player.dirX);
  drawPlayerShadow(ctx, player);
  drawMotionSpray(ctx, match, player, p, r);

  if (player.selected) {
    const ring = r + 7 + pulse(match.time, 0.7) * 2.2;
    ctx.strokeStyle = '#f2c230';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(p.x, p.y, ring, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f2c230';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - ring - 10);
    ctx.lineTo(p.x - 7, p.y - ring - 2);
    ctx.lineTo(p.x + 7, p.y - ring - 2);
    ctx.closePath();
    ctx.fill();
  } else if (player.team === 'home') {
    ctx.strokeStyle = 'rgba(242,194,48,0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);

  ctx.fillStyle = club.colors.socks;
  ctx.beginPath();
  ctx.ellipse(-r * 0.62, -r * 0.43, r * 0.34, r * 0.18, -0.12, 0, Math.PI * 2);
  ctx.ellipse(-r * 0.62, r * 0.43, r * 0.34, r * 0.18, 0.12, 0, Math.PI * 2);
  ctx.fill();

  const skin = ['#8b5a36', '#9f653a', '#74462d', '#ad7146'][(player.clubIndex + player.number) % 4];
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(-r * 0.02, -r * 0.78, r * 0.27, r * 0.17, 0, 0, Math.PI * 2);
  ctx.ellipse(-r * 0.02, r * 0.78, r * 0.27, r * 0.17, 0, 0, Math.PI * 2);
  ctx.fill();

  kitPatternLocal(ctx, club, r);

  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(r * 0.83, 0, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#11100d';
  ctx.beginPath();
  ctx.arc(r * 0.92, -r * 0.05, r * 0.2, Math.PI * 1.1, Math.PI * 1.9);
  ctx.fill();
  ctx.fillStyle = club.colors.trim;
  ctx.beginPath();
  ctx.arc(r * 1.02, 0, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = `900 ${clamp(r * 0.52, 7.5, 9.5)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = club.pattern === 'halves' || club.pattern === 'hoops' ? '#07120e' : club.colors.trim;
  ctx.fillText(String(player.number), p.x, p.y + 2.5);

  if (player.tackleTimer > 0 || player.slipTimer > 0) {
    ctx.strokeStyle = player.slipTimer > 0 ? 'rgba(130,221,210,0.9)' : 'rgba(190,244,235,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 6 + Math.max(player.tackleTimer, player.slipTimer) * 15, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (player.selected || player.stamina < 38) {
    const w = 32;
    const stamina = clamp(player.stamina / 100, 0, 1);
    ctx.fillStyle = 'rgba(2,10,8,0.75)';
    ctx.fillRect(p.x - w / 2, p.y + r + 8, w, 4);
    ctx.fillStyle = stamina > 0.55 ? '#8be28b' : stamina > 0.28 ? '#f2c230' : '#e84f3d';
    ctx.fillRect(p.x - w / 2, p.y + r + 8, w * stamina, 4);
  }

  if (player.yellowCards > 0) {
    ctx.fillStyle = '#f4c22e';
    ctx.fillRect(p.x + r + 3, p.y - r - 2, 5, 8);
  }
}

function drawBall(ctx, match) {
  const ball = match.ball;
  ctx.save();
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    const p = worldToScreen(point.x, point.y, point.z);
    const alpha = clamp((i / ball.trail.length) * 0.25 - point.age * 0.05, 0, 0.22);
    if (alpha <= 0) continue;
    ctx.fillStyle = `rgba(220,255,244,${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3 + i * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  const ground = worldToScreen(ball.x, ball.y, 0);
  const p = worldToScreen(ball.x, ball.y, ball.z);
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(ground.x + 3, ground.y + 4, 6 + ball.z * 1.2, 3 + ball.z * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();

  const radius = 5.9 + ball.z * 0.34;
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

function drawEffects(ctx, match) {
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

function drawPressureCues(ctx, match) {
  const owner = ballOwner(match);
  if (!owner) return;
  const defendingSide = owner.team === 'home' ? 'away' : 'home';
  const tactic = TACTICS[teamOf(match, defendingSide).tacticIndex];
  const defenders = activePlayers(teamOf(match, defendingSide))
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - owner.x, a.y - owner.y) - Math.hypot(b.x - owner.x, b.y - owner.y))
    .slice(0, 2);
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.lineDashOffset = match.time * 20;
  for (const defender of defenders) {
    const a = worldToScreen(defender.x, defender.y);
    const b = worldToScreen(owner.x, owner.y);
    const endX = a.x + (b.x - a.x) * 0.76;
    const endY = a.y + (b.y - a.y) * 0.76;
    const color = defendingSide === 'away' ? 'rgba(233,103,65,0.72)' : 'rgba(242,194,48,0.58)';
    drawArrow(ctx, a.x, a.y, endX, endY, color, 2.2);
  }
  ctx.setLineDash([]);
  if (defenders.length && tactic.pressing > 1) {
    const p = worldToScreen(defenders[0].x, defenders[0].y);
    ctx.fillStyle = 'rgba(233,103,65,0.94)';
    ctx.font = '900 9px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS', p.x, p.y - 20);
  }
  ctx.restore();
}

export function drawEntities(ctx, match) {
  const frame = pitchFrame();
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame.x - 28, frame.y - 8, frame.w + 56, frame.h + 16);
  ctx.clip();
  drawMatchAnalysisBehind(ctx, match);
  drawOffsideLightLine(ctx, match);
  drawPassLane(ctx, match);
  drawPressureCues(ctx, match);
  const players = match.players
    .filter((player) => player.active && !player.redCard)
    .sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayer(ctx, match, player);
  drawBall(ctx, match);
  drawEffects(ctx, match);
  drawMatchAnalysisFront(ctx, match);
  ctx.restore();
}
