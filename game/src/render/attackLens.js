import { WORLD } from '../config.js';
import { clamp, orientedX, pulse } from '../math.js';
import { ballOwner, teamOf } from '../actions.js';
import { calculateShotWindow } from '../quality.js';
import { drawPitchSurface } from './pitch.js';
import { drawEntities } from './entities.js';
import { popRenderFrame, pushRenderFrame, worldToScreen } from './projection.js';

const LENS_ZOOM = 4.0;
const LENS_WIDTH = 430;
const LENS_HEIGHT = 206;
const LENS_BOUNDARY_PADDING = 4.4;

function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function lensText(ctx, value, x, y, size, color, align = 'left', weight = 900) {
  ctx.font = `${weight} ${size}px Trebuchet MS, Segoe UI, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function attackLensState(match) {
  if (match.phase === 'fulltime' || match.camera.zoom > 1.58) return { active: false };
  const ball = match.ball;
  const owner = ballOwner(match);
  const direction = owner ? teamOf(match, owner.team).attackDirection : ball.x >= WORLD.width / 2 ? 1 : -1;
  const ballU = orientedX(ball.x, direction, WORLD.width);
  const ownerU = owner ? orientedX(owner.x, direction, WORLD.width) : ballU;
  const endDistance = Math.min(ball.x, WORLD.width - ball.x);
  const active = endDistance < 25 || ownerU > 0.68 || match.shotCharge > 0.12 || match.phase === 'goal';
  if (!active) return { active: false };

  const goalX = direction === 1 ? WORLD.width + 0.7 : -0.7;
  const rawFocusX = ball.x * 0.46 + goalX * 0.54;
  const rawFocusY = ball.y * 0.4 + (WORLD.height / 2) * 0.6;
  const halfW = WORLD.width / (LENS_ZOOM * 2);
  const halfH = WORLD.height / (LENS_ZOOM * 2);
  const focusX = clamp(rawFocusX, halfW - LENS_BOUNDARY_PADDING, WORLD.width - halfW + LENS_BOUNDARY_PADDING);
  const focusY = clamp(rawFocusY, halfH - 1.2, WORLD.height - halfH + 1.2);
  const x = direction === 1 ? 342 : 1280 - 342 - LENS_WIDTH;
  const y = 104;
  const inner = { x: x + 10, y: y + 31, w: LENS_WIDTH - 20, h: LENS_HEIGHT - 42 };
  return {
    active: true,
    direction,
    owner,
    x,
    y,
    w: LENS_WIDTH,
    h: LENS_HEIGHT,
    inner,
    focusX,
    focusY,
    zoom: LENS_ZOOM,
    source: {
      x1: focusX - halfW,
      y1: focusY - halfH,
      x2: focusX + halfW,
      y2: focusY + halfH,
    },
  };
}

function drawLensSourceBox(ctx, match, state) {
  const a = worldToScreen(state.source.x1, state.source.y1);
  const b = worldToScreen(state.source.x2, state.source.y2);
  ctx.save();
  ctx.strokeStyle = `rgba(246,213,106,${0.36 + pulse(match.time, 0.8) * 0.18})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  ctx.setLineDash([]);
  ctx.restore();
}

function drawLensShell(ctx, state) {
  const { x, y, w, h } = state;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.58)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = 'rgba(3,12,9,0.91)';
  roundedPath(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(246,213,106,0.9)';
  ctx.lineWidth = 2;
  roundedPath(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(130,221,210,0.25)';
  ctx.lineWidth = 1;
  roundedPath(ctx, x + 3, y + 3, w - 6, h - 6, 11);
  ctx.stroke();
  ctx.fillStyle = 'rgba(242,194,48,0.13)';
  roundedPath(ctx, x + 5, y + 5, w - 10, 24, 9);
  ctx.fill();
  ctx.restore();
}

function drawLensWeather(ctx, match, inner) {
  ctx.save();
  roundedPath(ctx, inner.x, inner.y, inner.w, inner.h, 8);
  ctx.clip();
  ctx.lineCap = 'round';
  for (let i = 0; i < 34; i++) {
    const seed = i * 17.17;
    const x = inner.x + ((seed * 13 + match.weather.time * 43) % (inner.w + 42)) - 21;
    const y = inner.y + ((seed * 29 + match.weather.time * 170) % (inner.h + 36)) - 18;
    const len = 8 + (i % 5) * 2.4;
    ctx.strokeStyle = i % 4 === 0 ? 'rgba(232,255,248,0.34)' : 'rgba(130,221,210,0.2)';
    ctx.lineWidth = i % 6 === 0 ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - len * 0.28, y + len);
    ctx.stroke();
  }
  const sheen = ctx.createLinearGradient(inner.x, inner.y, inner.x, inner.y + inner.h);
  sheen.addColorStop(0, 'rgba(255,255,255,0.08)');
  sheen.addColorStop(0.24, 'rgba(255,255,255,0.015)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = sheen;
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  ctx.restore();
}

function drawLensLabels(ctx, match, state) {
  const { x, y, w, h, inner, owner } = state;
  const shot = owner ? calculateShotWindow(match, owner) : null;
  const title = shot ? `FLOODLIGHT LENS ×${state.zoom.toFixed(1)} · SHOT ${shot.percent}%` : `FLOODLIGHT LENS ×${state.zoom.toFixed(1)}`;
  lensText(ctx, title, x + 16, y + 20, 12, '#f6d56a');
  lensText(ctx, 'LIVE', x + w - 16, y + 20, 10, '#82ddd2', 'right');
  ctx.save();
  ctx.fillStyle = '#e84f3d';
  ctx.beginPath();
  ctx.arc(x + w - 55, y + 16, 3.2 + pulse(match.time, 1.2) * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const footerY = y + h - 9;
  lensText(ctx, 'K CHARGE · E THROUGH', inner.x + 10, footerY, 8.5, '#bfe7da');
  const surge = owner ? match.surge?.[owner.team] : null;
  if (surge?.active > 0) {
    const chain = Math.max(1, surge.chain || 1);
    const label = `SURGE ×${chain}`;
    ctx.font = '900 9px Trebuchet MS, sans-serif';
    const width = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(242,194,48,0.18)';
    ctx.strokeStyle = '#f6d56a';
    ctx.beginPath();
    ctx.roundRect(x + w / 2 - width / 2, footerY - 11, width, 15, 6);
    ctx.fill();
    ctx.stroke();
    lensText(ctx, label, x + w / 2, footerY, 8.5, '#f6d56a', 'center');
  }
  if (owner) {
    lensText(ctx, owner.name.toUpperCase(), inner.x + inner.w - 10, footerY, 8.5, '#f2c230', 'right');
  }
}

export function drawAttackLens(ctx, match) {
  const state = attackLensState(match);
  if (!state.active) return;

  drawLensSourceBox(ctx, match, state);
  drawLensShell(ctx, state);

  const { inner } = state;
  ctx.save();
  roundedPath(ctx, inner.x, inner.y, inner.w, inner.h, 8);
  ctx.clip();
  ctx.fillStyle = '#203b29';
  ctx.fillRect(inner.x, inner.y, inner.w, inner.h);
  pushRenderFrame(state.focusX, state.focusY, state.zoom, inner.x, inner.y, inner.w, inner.h, LENS_BOUNDARY_PADDING);
  drawPitchSurface(ctx, match);
  match.renderInsideLens = true;
  drawEntities(ctx, match);
  match.renderInsideLens = false;
  popRenderFrame();
  ctx.restore();

  drawLensWeather(ctx, match, inner);
  drawLensLabels(ctx, match, state);
}
