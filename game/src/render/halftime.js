import { MATCH, TACTICS, WEATHER_FRONTS } from '../config.js';
import { clamp, formatClock } from '../math.js';
import { counterHintFor } from '../core/tacticalBattle.js';
import { drawClubCrest, panel } from './branding.js';

function text(ctx, value, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px Trebuchet MS, Segoe UI, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function statLine(ctx, label, home, away, x, y) {
  text(ctx, label, x, y, 10, '#86b3a4', 'left', 900);
  text(ctx, String(home), x + 128, y, 12, '#f2c230', 'right', 900);
  text(ctx, String(away), x + 168, y, 12, '#82ddd2', 'left', 900);
}

function passPercent(stats) {
  return Math.round((stats.passesCompleted / Math.max(1, stats.passes)) * 100);
}

export function drawHalftime(ctx, match) {
  if (match.phase !== 'halftime') return;
  const home = match.teams.home.club;
  const away = match.teams.away.club;
  const remaining = Math.max(0, MATCH.halftimePause - match.phaseTime);
  const homeStats = match.halftimeSnapshot?.stats?.home ?? match.stats.home;
  const awayStats = match.halftimeSnapshot?.stats?.away ?? match.stats.away;
  const secondHalfDirection = match.teams.home.attackDirection === 1 ? 'LEFT' : 'RIGHT';

  ctx.save();
  ctx.fillStyle = 'rgba(1,7,5,0.58)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 180, 148, 920, 474, 0.94);

  text(ctx, 'HALF TIME — MONSOON INTERVAL', 640, 196, 32, '#82ddd2', 'center', 900);
  text(ctx, `${home.name} ${match.score.home} — ${match.score.away} ${away.name}`, 640, 229, 20, '#f4f0d5', 'center', 900);
  text(ctx, `${formatClock(match.clock)} · first half complete · sides switch for the second 4:00`, 640, 253, 11, '#93baad', 'center', 800);

  panel(ctx, 222, 282, 386, 190, 0.68);
  text(ctx, 'FIRST-HALF EVIDENCE', 246, 310, 13, '#f2c230', 'left', 900);
  statLine(ctx, 'SHOTS', homeStats.shots, awayStats.shots, 246, 340);
  statLine(ctx, 'PASS %', passPercent(homeStats), passPercent(awayStats), 246, 366);
  statLine(ctx, 'FOULS', homeStats.fouls, awayStats.fouls, 246, 392);
  statLine(ctx, 'SAVES / BLOCKS', `${homeStats.saves}/${homeStats.blocks ?? 0}`, `${awayStats.saves}/${awayStats.blocks ?? 0}`, 246, 418);
  statLine(ctx, 'SET PIECES', `${homeStats.setPieces ?? 0}/${homeStats.penalties ?? 0} PEN`, `${awayStats.setPieces ?? 0}/${awayStats.penalties ?? 0} PEN`, 246, 444);
  text(ctx, '+11 stamina recovery · bench roles match tired players', 246, 464, 8.5, '#8fc4b7', 'left', 800);

  panel(ctx, 640, 282, 420, 190, 0.68);
  text(ctx, 'SECOND-HALF WEATHER SHIFT', 668, 310, 13, match.weather.frontColor, 'left', 900);
  const front = WEATHER_FRONTS.find((item) => item.id === match.weather.frontId) ?? WEATHER_FRONTS[0];
  text(ctx, front.name.toUpperCase(), 668, 338, 19, front.color, 'left', 900);
  text(ctx, front.description, 668, 360, 9.2, '#c5e2d4', 'left', 700);
  const rainWidth = 210;
  ctx.fillStyle = 'rgba(4,12,9,0.86)';
  ctx.fillRect(668, 382, rainWidth, 10);
  ctx.fillStyle = '#82ddd2';
  ctx.fillRect(668, 382, rainWidth * clamp(match.weather.base / 1.55, 0, 1), 10);
  ctx.strokeStyle = 'rgba(130,221,210,0.5)';
  ctx.strokeRect(668, 382, rainWidth, 10);
  text(ctx, `rain base +10% · wind ${match.weather.windX.toFixed(2)}/${match.weather.windY.toFixed(2)}`, 668, 414, 9, '#9fc8ba', 'left', 800);
  text(ctx, `${home.short} ATTACKS ${secondHalfDirection} AFTER THE RESTART`, 668, 444, 13, '#f2c230', 'left', 900);
  text(ctx, `${match.teams.away.club.short} kickoff · instant compressed restart`, 668, 464, 9.2, '#8fc4b7', 'left', 800);

  text(ctx, 'ADJUST THE SHAPE BEFORE THE WHISTLE', 640, 506, 13, '#f2c230', 'center', 900);
  for (let i = 0; i < TACTICS.length; i++) {
    const tactic = TACTICS[i];
    const x = 238 + i * 278;
    const y = 522;
    const selected = match.teams.home.tacticIndex === i;
    ctx.fillStyle = selected ? 'rgba(242,194,48,0.18)' : 'rgba(12,33,26,0.72)';
    ctx.strokeStyle = selected ? tactic.color : 'rgba(98,151,132,0.48)';
    ctx.lineWidth = selected ? 2.4 : 1.1;
    ctx.beginPath();
    ctx.roundRect(x, y, 252, 64, 12);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${i + 1}`, x + 24, y + 31, 22, tactic.color, 'center', 900);
    text(ctx, tactic.short, x + 50, y + 27, 16, tactic.color, 'left', 900);
    text(ctx, counterHintFor(i), x + 50, y + 47, 8.6, '#bfe0d2', 'left', 800);
  }

  const countdownWidth = 300 * clamp(remaining / MATCH.halftimePause, 0, 1);
  ctx.fillStyle = 'rgba(4,12,9,0.86)';
  ctx.fillRect(490, 604, 300, 8);
  ctx.fillStyle = '#f2c230';
  ctx.fillRect(490, 604, countdownWidth, 8);
  text(ctx, `SECOND HALF IN ${remaining.toFixed(1)}s — PRESS 1/2/3`, 640, 596, 11, '#f2c230', 'center', 900);

  drawClubCrest(ctx, home, 208, 184, 18);
  drawClubCrest(ctx, away, 1072, 184, 18);
  ctx.restore();
}
