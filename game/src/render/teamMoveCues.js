import { WORLD } from '../config.js';
import { clamp, pulse } from '../math.js';
import { activePlayers } from '../teams.js';
import { teamOf } from '../actions.js';
import { worldToScreen } from './projection.js';
import { drawArrow } from './teamLanes.js';

function cueLabel(ctx, label, x, y, color) {
  ctx.save();
  ctx.font = '900 9px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  const width = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(3,13,10,0.84)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x - width / 2, y - 11, width, 16, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(label, x, y + 1);
  ctx.restore();
}

function playerById(match, id) {
  return match.players.find((player) => player.id === id && player.active && !player.redCard) ?? null;
}

function suppressDenseFinalThirdLabels(match) {
  return (match.camera.attackDepth ?? 0) > 0.55 && !match.renderInsideLens;
}

function drawOverlapCue(ctx, match, side, state) {
  const overlap = state.overlap;
  if (!overlap) return;
  const runner = playerById(match, overlap.runnerId);
  if (!runner) return;
  const a = worldToScreen(runner.x, runner.y, 0.1);
  const b = worldToScreen(overlap.targetX, overlap.targetY, 0.1);
  const fade = clamp(overlap.timer / overlap.ttl, 0, 1);
  ctx.save();
  ctx.setLineDash([10, 7]);
  ctx.lineDashOffset = -match.time * 42;
  drawArrow(ctx, a.x, a.y, b.x, b.y, `rgba(130,221,210,${0.3 + fade * 0.48})`, 3.4);
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(130,221,210,${0.34 + fade * 0.34})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y, 16 + pulse(match.time, 1.2) * 4, 8 + pulse(match.time, 1.2) * 2, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (!(match.renderLensActive && !match.renderInsideLens)) cueLabel(ctx, 'OVERLAP RUN', b.x, b.y - 18, '#82ddd2');
  ctx.restore();
}

function drawPressureTrapCue(ctx, match, side, state) {
  if (state.pressureTrapTimer <= 0) return;
  const team = teamOf(match, side);
  const color = side === 'home' ? '255,223,104' : '130,221,210';
  const ball = worldToScreen(match.ball.x, match.ball.y, 0.05);
  const pulseSize = 28 + pulse(match.time, 1.6) * 8;
  ctx.save();
  ctx.strokeStyle = `rgba(${color},0.55)`;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = match.time * 34;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, pulseSize * 1.25, pulseSize * 0.72, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const hunters = activePlayers(team)
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - match.ball.x, a.y - match.ball.y) - Math.hypot(b.x - match.ball.x, b.y - match.ball.y))
    .slice(0, 2);
  for (const hunter of hunters) {
    const p = worldToScreen(hunter.x, hunter.y, 0.08);
    drawArrow(ctx, p.x, p.y, ball.x, ball.y, `rgba(${color},0.42)`, 2.3);
  }
  if (!(match.renderLensActive && !match.renderInsideLens) && !suppressDenseFinalThirdLabels(match)) {
    cueLabel(ctx, `TRAP ${state.pressureTrapTimer.toFixed(1)}s`, ball.x, ball.y - 34, '#ffdf68');
  }
  ctx.restore();
}

function drawHighLineCue(ctx, match, side, state) {
  if (state.highLineTimer <= 0) return;
  const defenders = activePlayers(teamOf(match, side)).filter((player) => player.role === 'DF');
  if (defenders.length === 0) return;
  const lineX = defenders.reduce((sum, player) => sum + player.x, 0) / defenders.length;
  const top = worldToScreen(lineX, 3, 0.05);
  const bottom = worldToScreen(lineX, WORLD.height - 3, 0.05);
  ctx.save();
  ctx.strokeStyle = side === 'home' ? 'rgba(130,221,210,0.62)' : 'rgba(233,118,66,0.52)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([11, 8]);
  ctx.lineDashOffset = -match.time * 45;
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(bottom.x, bottom.y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const y of [12, WORLD.height / 2, WORLD.height - 12]) {
    const p = worldToScreen(lineX, y, 0.06);
    const forward = teamOf(match, side).attackDirection;
    drawArrow(ctx, p.x - forward * 9, p.y, p.x + forward * 12, p.y, 'rgba(130,221,210,0.44)', 2);
  }
  if (!(match.renderLensActive && !match.renderInsideLens)) {
    const labelPoint = worldToScreen(lineX, 7, 0.06);
    cueLabel(ctx, 'HIGH LINE · OFFSIDE-LIGHT', labelPoint.x, labelPoint.y - 9, '#82ddd2');
  }
  ctx.restore();
}

function drawOneTwoCue(ctx, match, state) {
  const oneTwo = state.oneTwo;
  if (!oneTwo) return;
  const passer = playerById(match, oneTwo.passerId);
  const wall = playerById(match, oneTwo.wallId);
  if (!passer || !wall) return;
  const start = worldToScreen(oneTwo.x1, oneTwo.y1, 0.1);
  const wallPoint = worldToScreen(wall.x, wall.y, 0.1);
  const returnPoint = worldToScreen(passer.x, passer.y, 0.1);
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.lineDashOffset = -match.time * 48;
  drawArrow(ctx, start.x, start.y, wallPoint.x, wallPoint.y, 'rgba(246,213,106,0.46)', 2.4);
  if (oneTwo.stage === 'out') drawArrow(ctx, wallPoint.x, wallPoint.y, returnPoint.x, returnPoint.y, 'rgba(246,213,106,0.7)', 3.2);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(246,213,106,0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(wallPoint.x, wallPoint.y, 13 + pulse(match.time, 1.5) * 3, 0, Math.PI * 2);
  ctx.stroke();
  if (!(match.renderLensActive && !match.renderInsideLens)) {
    cueLabel(ctx, oneTwo.stage === 'out' ? 'ONE-TWO · RETURN LIVE' : 'RETURN PASS', wallPoint.x, wallPoint.y - 24, '#f6d56a');
  }
  ctx.restore();
}

function drawFeintCues(ctx, match) {
  ctx.save();
  for (const player of match.players) {
    if (!player.active || player.redCard) continue;
    const p = worldToScreen(player.x, player.y, 0.05);
    if ((player.feintTimer ?? 0) > 0) {
      const speed = Math.hypot(player.vx, player.vy) || 1;
      const backX = -player.vx / speed;
      const backY = -player.vy / speed;
      for (let i = 1; i <= 3; i++) {
        const alpha = (0.25 - i * 0.055) * (player.feintTimer / 0.54);
        ctx.strokeStyle = `rgba(246,213,106,${alpha})`;
        ctx.lineWidth = 5 - i;
        ctx.beginPath();
        ctx.ellipse(p.x + backX * i * 7, p.y + backY * i * 5, 11 - i, 16 - i * 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (!(match.renderLensActive && !match.renderInsideLens) && !suppressDenseFinalThirdLabels(match)) cueLabel(ctx, 'STEP OVER', p.x, p.y - 43, '#f6d56a');
    }
    if ((player.feintedTimer ?? 0) > 0) {
      ctx.strokeStyle = `rgba(255,156,88,${0.34 + player.feintedTimer * 0.28})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 25, 7 + pulse(match.time, 1.8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ff9c58';
      ctx.font = '900 11px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', p.x, p.y - 21);
    }
  }
  ctx.restore();
}

export function drawTeamMoveCues(ctx, match) {
  if (!match.teamMoves) return;
  for (const side of ['home', 'away']) {
    const state = match.teamMoves[side];
    drawHighLineCue(ctx, match, side, state);
    drawPressureTrapCue(ctx, match, side, state);
    drawOverlapCue(ctx, match, side, state);
    if (side === 'home') drawOneTwoCue(ctx, match, state);
  }
  drawFeintCues(ctx, match);
}
