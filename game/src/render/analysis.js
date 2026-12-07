import { WORLD } from '../config.js';
import { clamp, orientedX, pulse } from '../math.js';
import { attackingGoalX, ballOwner, selectedPlayer, teamOf } from '../actions.js';
import { activePlayers } from '../teams.js';
import { traitLabels } from '../traits.js';
import { worldToScreen } from './projection.js';

function labelPill(ctx, text, x, y, color, size = 10) {
  ctx.font = `900 ${size}px Trebuchet MS, Segoe UI, sans-serif`;
  ctx.textAlign = 'center';
  const width = ctx.measureText(text).width + 15;
  ctx.fillStyle = 'rgba(4,14,11,0.84)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - size - 5, width, size + 10, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
  return width;
}

export function calculateShotWindow(match, player) {
  const team = teamOf(match, player.team);
  const goalX = attackingGoalX(team);
  const distance = Math.max(4, Math.abs(goalX - player.x));
  const centerOffset = Math.abs(player.y - WORLD.height / 2) / (WORLD.height / 2);
  const distanceScore = clamp(1 - (distance - 9) / 38, 0, 1);
  const angleScore = clamp(1 - centerOffset * 0.66, 0, 1);
  const defending = teamOf(match, player.team === 'home' ? 'away' : 'home');
  const keeper = defending.players.find((candidate) => candidate.role === 'GK' && candidate.active && !candidate.redCard);
  const keeperShadow = keeper ? clamp(1 - Math.abs(keeper.y - player.y) / 15, 0, 1) * 0.18 : 0;
  const closeBodies = activePlayers(defending)
    .filter((candidate) => candidate.role !== 'GK' && Math.hypot(candidate.x - player.x, candidate.y - player.y) < 7)
    .length;
  const bodyPenalty = Math.min(0.18, closeBodies * 0.055);
  const score = clamp(distanceScore * 0.58 + angleScore * 0.38 - keeperShadow - bodyPenalty + 0.08, 0.04, 0.96);
  return {
    score,
    percent: Math.round(score * 100),
    goalX,
    topY: WORLD.height / 2 - WORLD.goalWidth / 2,
    bottomY: WORLD.height / 2 + WORLD.goalWidth / 2,
    distance,
  };
}

function drawShotWindow(ctx, match) {
  const owner = ballOwner(match);
  const selected = selectedPlayer(match);
  if (!owner || !selected || owner.id !== selected.id || owner.team !== 'home') return;
  const team = teamOf(match, owner.team);
  const attackU = orientedX(owner.x, team.attackDirection, WORLD.width);
  if (attackU < 0.55) return;
  const windowInfo = calculateShotWindow(match, owner);
  const origin = worldToScreen(owner.x, owner.y, 0.2);
  const top = worldToScreen(windowInfo.goalX, windowInfo.topY, 0.2);
  const bottom = worldToScreen(windowInfo.goalX, windowInfo.bottomY, 0.2);
  const quality = windowInfo.score;
  const color = quality > 0.58 ? 'rgba(242,194,48,' : quality > 0.34 ? 'rgba(232,223,145,' : 'rgba(233,118,66,';

  ctx.save();
  ctx.fillStyle = `${color}0.09)`;
  ctx.strokeStyle = `${color}0.42)`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(origin.x, origin.y);
  ctx.lineTo(top.x, top.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const labelT = 0.68;
  const labelX = origin.x + (top.x - origin.x) * labelT;
  const labelY = origin.y + ((top.y + bottom.y) / 2 - origin.y) * labelT - 17;
  labelPill(ctx, `SHOT ${windowInfo.percent}% · K/RMB CHARGE`, labelX, labelY, quality > 0.34 ? '#f2c230' : '#ff9c58', 9);
  ctx.restore();
}

function drawAimCue(ctx, match) {
  const selected = selectedPlayer(match);
  if (!selected || !match.aim?.active || match.ball.owner !== selected.id) return;
  const start = worldToScreen(selected.x, selected.y, 0.2);
  const aimLength = 32;
  const endX = start.x + match.aim.x * aimLength;
  const endY = start.y + match.aim.y * aimLength;
  const angle = Math.atan2(endY - start.y, endX - start.x);
  ctx.save();
  ctx.strokeStyle = match.aim.source === 'mouse' ? 'rgba(130,221,210,0.88)' : 'rgba(242,194,48,0.62)';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX - Math.cos(angle - 0.55) * 9, endY - Math.sin(angle - 0.55) * 9);
  ctx.lineTo(endX - Math.cos(angle + 0.55) * 9, endY - Math.sin(angle + 0.55) * 9);
  ctx.closePath();
  ctx.fill();
  if (match.aim.source === 'mouse') labelPill(ctx, 'MOUSE AIM', endX, endY - 12, '#82ddd2', 8.5);
  ctx.restore();
}

function drawTraitChips(ctx, match) {
  const selected = selectedPlayer(match);
  if (!selected) return;
  const names = traitLabels(selected).slice(0, 2);
  if (!names.length) return;
  const p = worldToScreen(selected.x, selected.y);
  const label = names.join(' · ').toUpperCase();
  const y = p.y - (selected.y < 12 ? -35 : 35);
  ctx.save();
  ctx.globalAlpha = 0.9;
  labelPill(ctx, label, p.x - 24, y, '#e8df91', 8.5);
  ctx.restore();
}

function drawPressureReadout(ctx, match) {
  const owner = ballOwner(match);
  if (!owner) return;
  const defendingSide = owner.team === 'home' ? 'away' : 'home';
  const defenders = activePlayers(teamOf(match, defendingSide))
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - owner.x, a.y - owner.y) - Math.hypot(b.x - owner.x, b.y - owner.y))
    .slice(0, 2);
  ctx.save();
  for (const defender of defenders) {
    const distance = Math.hypot(defender.x - owner.x, defender.y - owner.y);
    if (distance > 4.8) continue;
    const p = worldToScreen(defender.x, defender.y);
    const color = distance < 3 ? '#ff8d64' : '#f2c230';
    labelPill(ctx, `${distance.toFixed(1)}m`, p.x, p.y - 25, color, 8.5);
  }
  ctx.restore();
}

function drawShotImpact(ctx, match) {
  if (!match.shotFlash) return;
  const flash = match.shotFlash;
  const t = clamp(flash.age / flash.ttl, 0, 1);
  const alpha = 1 - t;
  const ball = match.ball;
  const p = worldToScreen(ball.x, ball.y, ball.z);
  const speed = Math.hypot(ball.vx, ball.vy);
  const angle = speed > 0.1 ? Math.atan2(ball.vy, ball.vx) : 0;
  const club = teamOf(match, ball.lastTouchTeam ?? 'home').club;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = club.colors.primary;
  ctx.lineWidth = 2.6 + flash.power * 2;
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const spread = i * 0.19;
    const length = 28 + flash.power * 34 - Math.abs(i) * 5;
    ctx.beginPath();
    ctx.moveTo(p.x - Math.cos(angle + spread) * 6, p.y - Math.sin(angle + spread) * 6);
    ctx.lineTo(p.x - Math.cos(angle + spread) * length, p.y - Math.sin(angle + spread) * length);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(235,255,247,${alpha * 0.86})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 9 + t * 26, 0, Math.PI * 2);
  ctx.stroke();
  if (t < 0.55) labelPill(ctx, 'WET-BOOT IMPACT', p.x, p.y - 28, '#f6d56a', 9);
  ctx.restore();
}

function drawFeatFlash(ctx, match) {
  if (!match.featFlash) return;
  const flash = match.featFlash;
  const t = clamp(flash.age / flash.ttl, 0, 1);
  const unlocked = match.season.progression.unlocked.length;
  ctx.save();
  ctx.globalAlpha = clamp(1 - Math.max(0, t - 0.72) / 0.28, 0, 1);
  const y = 132 - Math.sin(t * Math.PI) * 8;
  labelPill(ctx, `FEAT ${unlocked}/24 — ${flash.title.toUpperCase()}`, 640, y, '#f2c230', 14);
  ctx.restore();
}

export function drawMatchAnalysisBehind(ctx, match) {
  drawShotWindow(ctx, match);
  drawAimCue(ctx, match);
}

export function drawMatchAnalysisFront(ctx, match) {
  drawPressureReadout(ctx, match);
  drawTraitChips(ctx, match);
  drawShotImpact(ctx, match);
  drawFeatFlash(ctx, match);
}
