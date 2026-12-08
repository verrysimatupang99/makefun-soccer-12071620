import { WORLD } from '../config.js';
import { absoluteX, clamp, orientedX, pulse } from '../math.js';
import { ballOwner, teamOf } from '../actions.js';
import { activePlayers } from '../teams.js';
import { worldToScreen } from './projection.js';

export function drawArrow(ctx, x1, y1, x2, y2, color, width = 3) {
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

export function drawPassLane(ctx, match) {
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
  if (!(match.renderLensActive && !match.renderInsideLens)) {
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    ctx.font = '800 11px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(5,18,14,0.78)';
    const baseLabel = lane.type === 'through' ? 'THROUGH LANE' : lane.type === 'cross' ? 'CROSS' : 'PASS LANE';
    const label = lane.quality ? `${baseLabel} ${lane.quality.percent}%` : baseLabel;
    const width = ctx.measureText(label).width + 14;
    ctx.fillRect(midX - width / 2, midY - 18, width, 17);
    ctx.fillStyle = lane.type === 'through' ? '#f6d56a' : '#a8eee4';
    ctx.fillText(label, midX, midY - 5);
  }
  ctx.restore();
}

export function drawSurgeChains(ctx, match) {
  let latestHomeLink = null;
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of ['home', 'away']) {
    const surge = match.surge?.[side];
    const links = surge?.links ?? [];
    for (const link of links) {
      const a = worldToScreen(link.x1, link.y1, 0.12);
      const b = worldToScreen(link.x2, link.y2, 0.12);
      const fade = clamp(1 - link.age / link.ttl, 0, 1);
      const activeBoost = surge.active > 0 ? 0.24 : 0;
      const alpha = clamp(0.18 + fade * 0.48 + activeBoost, 0, 0.82);
      const color = side === 'home' ? `rgba(242,194,48,${alpha})` : `rgba(130,221,210,${alpha * 0.72})`;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy) || 1;
      const arc = (link.chain % 2 === 0 ? 1 : -1) * Math.min(18, length * 0.13);
      const cx = midX - (dy / length) * arc;
      const cy = midY + (dx / length) * arc;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.7 + Math.min(3, link.chain * 0.45);
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -match.time * (24 + link.chain * 4);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(cx, cy, b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      for (const p of [a, b]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.2 + link.chain * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      if (side === 'home') latestHomeLink = { a, b, link, alpha };
    }
  }
  if (latestHomeLink && latestHomeLink.link.chain >= 2 && !(match.renderLensActive && !match.renderInsideLens) && (match.camera.attackDepth ?? 0) <= 0.55) {
    const { a, b, link } = latestHomeLink;
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2 - 15;
    const label = `PASS CHAIN ×${link.chain} · SPEED +${Math.min(5, Math.max(0, link.chain - 1) * 1.3).toFixed(1)}%`;
    ctx.font = '900 9px Trebuchet MS, sans-serif';
    const width = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(4,14,10,0.82)';
    ctx.strokeStyle = 'rgba(242,194,48,0.82)';
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - 10, width, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f6d56a';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + 2);
  }
  ctx.restore();
}

export function drawOffsideLightLine(ctx, match) {
  if (match.renderInsideLens) return;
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
