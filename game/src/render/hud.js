import { ACTION_LIST, CLUBS, MATCH, SEASON_FIXTURES, TACTICS, UI_COPY, WORLD } from '../config.js';
import { clamp, formatClock, orientedX, pulse } from '../math.js';
import { ballOwner, selectedPlayer, teamOf } from '../actions.js';
import { activePlayers } from '../teams.js';
import { calculateShotWindow } from '../quality.js';
import { FEATS, featCount } from '../progression.js';
import { traitLabels } from '../traits.js';
import { surgeIsActive } from '../surge.js';
import { drawClubCrest, panel } from './branding.js';
import { counterHintFor } from '../core/tacticalBattle.js';

function text(ctx, value, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px Trebuchet MS, Segoe UI, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

function drawScoreboard(ctx, match) {
  const x = 330;
  const y = 8;
  const w = 620;
  const h = 68;
  panel(ctx, x, y, w, h, 0.9);
  const home = match.teams.home.club;
  const away = match.teams.away.club;

  drawClubCrest(ctx, home, x + 42, y + 35, 23);
  drawClubCrest(ctx, away, x + w - 42, y + 35, 23);
  text(ctx, home.short, x + 76, y + 30, 19, home.colors.primary, 'left', 900);
  text(ctx, away.short, x + w - 76, y + 30, 19, away.colors.primary, 'right', 900);
  text(ctx, home.city.toUpperCase(), x + 76, y + 49, 10, '#8fb7a8', 'left', 800);
  text(ctx, away.city.toUpperCase(), x + w - 76, y + 49, 10, '#8fb7a8', 'right', 800);

  text(ctx, `${match.score.home} — ${match.score.away}`, x + w / 2, y + 34, 31, '#f4f0d5', 'center', 900);
  const clockColor = match.clock >= MATCH.virtualSeconds - 60 && match.phase === 'live' ? '#ff9c58' : '#f2c230';
  text(ctx, formatClock(match.clock), x + w / 2, y + 59, 22, clockColor, 'center', 900);
  text(ctx, '/ 8:00', x + w / 2 + 54, y + 59, 11, '#91b8ad', 'left', 800);
  text(ctx, `H${match.half ?? 1}`, x + w / 2 - 58, y + 59, 11, match.half === 2 ? '#82ddd2' : '#91b8ad', 'right', 900);

  const fixtureIndex = Math.min(match.season.fixtureIndex, SEASON_FIXTURES.length - 1);
  const fixture = SEASON_FIXTURES[fixtureIndex].label;
  text(ctx, `FIXTURE ${fixtureIndex + 1}/${SEASON_FIXTURES.length} · ${fixture.split('·')[1]?.trim().toUpperCase() ?? fixture.toUpperCase()} · ${match.weather.frontShort}`, x + w / 2, y + 12, 8.5, match.weather.frontColor, 'center', 900);

  const rainW = 74;
  ctx.fillStyle = 'rgba(5,10,8,0.8)';
  ctx.fillRect(x + w - 112, y + 12, rainW, 6);
  ctx.fillStyle = '#82ddd2';
  ctx.fillRect(x + w - 112, y + 12, rainW * clamp(match.weather.intensity / 1.55, 0, 1), 6);
  text(ctx, 'RAIN', x + w - 122, y + 18, 8, '#82ddd2', 'right', 900);

  ctx.fillStyle = 'rgba(2,10,8,0.54)';
  ctx.beginPath();
  ctx.roundRect(16, 8, 304, 58, 9);
  ctx.fill();
  const playerCount = CLUBS.reduce((sum, club) => sum + club.squad.length + club.bench.length, 0);
  text(ctx, UI_COPY.title, 28, 30, 21, '#f2c230', 'left', 900);
  text(ctx, `4 CLUBS · ${playerCount} PLAYERS · ${ACTION_LIST.length} ACTIONS`, 28, 46, 9.5, '#8fc4b7', 'left', 900);
  text(ctx, `${FEATS.length} FEATS · 12 TRAITS · 6 STORM FRONTS`, 28, 60, 9.5, '#82ddd2', 'left', 900);
  text(ctx, match.userActive ? `YOU CONTROL ${home.name.toUpperCase()}` : 'LIVE ATTRACT MATCH — ANY KEY TAKES CONTROL', 965, 30, 11, match.userActive ? '#f2c230' : '#b9eee5', 'left', 900);
  text(ctx, 'ESC CLUBHOUSE · M SOUND', 965, 49, 10, '#719a8d', 'left', 800);
}

const SHORT_KEYS = {
  pass: 'J', shoot: 'K', tackle: 'L', sprint: 'SH', switch: 'Q', through: 'E', cross: 'F',
  press: '1', possess: '2', block: '3', keeper: 'R', surge: 'SPC',
  'one-two': 'T', feint: 'G', 'offside-trap': '4', overlap: '5', 'pressure-trap': '6', 'manual-sub': 'U',
};
const SHORT_NAMES = {
  pass: 'PASS', shoot: 'SHOOT', tackle: 'TACKLE', sprint: 'SPRINT', switch: 'SWITCH', through: 'THRU', cross: 'CROSS',
  press: 'PRESS', possess: 'POSS', block: 'BLOCK', keeper: 'GK', surge: 'SURGE',
  'one-two': '1-2', feint: 'FEINT', 'offside-trap': 'TRAP', overlap: 'OVRLP', 'pressure-trap': 'HUNT', 'manual-sub': 'SUB',
};

function drawActionGrid(ctx, match) {
  const x = 28;
  const y = 712;
  const w = 410;
  const h = 80;
  panel(ctx, x, y, w, h, 0.82);
  text(ctx, `${ACTION_LIST.length} TACTICAL ACTIONS`, x + 14, y + 15, 12, '#f2c230', 'left', 900);
  const cols = 6;
  const cellW = (w - 28) / cols;
  for (let i = 0; i < ACTION_LIST.length; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const action = ACTION_LIST[i];
    const cx = x + 14 + col * cellW;
    const cy = y + 31 + row * 19;
    const moves = match.teamMoves?.home;
    const selected = selectedPlayer(match);
    const active =
      (action.id === 'press' && match.teams.home.tacticIndex === 0) ||
      (action.id === 'possess' && match.teams.home.tacticIndex === 1) ||
      (action.id === 'block' && match.teams.home.tacticIndex === 2) ||
      (action.id === 'shoot' && match.shotCharge > 0) ||
      (action.id === 'one-two' && !!moves?.oneTwo) ||
      (action.id === 'feint' && (selected?.feintTimer ?? 0) > 0) ||
      (action.id === 'offside-trap' && (moves?.highLineTimer ?? 0) > 0) ||
      (action.id === 'overlap' && !!moves?.overlap) ||
      (action.id === 'pressure-trap' && (moves?.pressureTrapTimer ?? 0) > 0) ||
      (action.id === 'manual-sub' && (moves?.manualSubCooldown ?? 0) > 0);
    ctx.fillStyle = active ? 'rgba(242,194,48,0.24)' : 'rgba(126,177,159,0.08)';
    ctx.beginPath();
    ctx.roundRect(cx, cy - 10, cellW - 6, 13, 3);
    ctx.fill();
    text(ctx, `${i + 1}`, cx + 3, cy, 6.5, active ? '#f2c230' : '#71998c', 'left', 900);
    text(ctx, SHORT_KEYS[action.id] ?? action.keys, cx + 15, cy, 8.2, active ? '#ffe073' : '#d3eadf', 'left', 900);
    text(ctx, SHORT_NAMES[action.id] ?? action.id.toUpperCase(), cx + 3, cy + 9, 5.8, active ? '#f2c230' : '#7fa89a', 'left', 900);
  }
}

function drawSurgeMeter(ctx, match, x, y, width = 88, labelSize = 8.5) {
  const surge = match.surge?.home;
  const active = surgeIsActive(match, 'home');
  const meter = clamp((surge?.meter ?? 0) / 100, 0, 1);
  const fill = active ? clamp((surge?.active ?? 0) / 4.8, 0, 1) : meter;
  ctx.fillStyle = 'rgba(3,10,8,0.9)';
  ctx.fillRect(x, y, width, 8);
  ctx.fillStyle = active ? '#f6d56a' : meter >= 0.7 ? '#f2c230' : '#82ddd2';
  ctx.fillRect(x, y, width * fill, 8);
  ctx.strokeStyle = active ? '#fff1a8' : 'rgba(130,221,210,0.34)';
  ctx.strokeRect(x, y, width, 8);
  const label = active ? `SURGE ${(surge?.active ?? 0).toFixed(1)}s` : meter >= 0.7 ? 'SPACE SURGE READY' : `SURGE ${Math.round(surge?.meter ?? 0)}%`;
  text(ctx, label, x, y + 19, labelSize, active ? '#f6d56a' : meter >= 0.7 ? '#f2c230' : '#82ddd2', 'left', 900);
}

function drawPlayerPanel(ctx, match) {
  const x = 456;
  const y = 729;
  const w = 370;
  const h = 62;
  panel(ctx, x, y, w, h, 0.84);
  const player = selectedPlayer(match);
  if (!player) return;
  const club = match.teams.home.club;
  drawClubCrest(ctx, club, x + 28, y + 31, 18);
  text(ctx, player.name.toUpperCase(), x + 55, y + 21, 14, '#f4f0d5', 'left', 900);
  const traits = traitLabels(player).join(' · ');
  text(ctx, `${player.role} #${player.number}${player.isSubstitute ? ' · SUB' : ''} · ${traits}`, x + 55, y + 36, 9.5, '#e8df91', 'left', 900);

  const bx = x + 55;
  const by = y + 46;
  const bw = 158;
  ctx.fillStyle = 'rgba(3,10,8,0.9)';
  ctx.fillRect(bx, by, bw, 8);
  const stamina = clamp(player.stamina / 100, 0, 1);
  const staminaColor = stamina > 0.55 ? '#8be28b' : stamina > 0.28 ? '#f2c230' : '#e84f3d';
  ctx.fillStyle = staminaColor;
  ctx.fillRect(bx, by, bw * stamina, 8);
  ctx.strokeStyle = 'rgba(240,255,240,0.3)';
  ctx.strokeRect(bx, by, bw, 8);
  text(ctx, `STAMINA ${Math.round(player.stamina)}`, bx + bw + 8, by + 8, 9, staminaColor, 'left', 900);

  const sx = x + 262;
  if (match.shotCharge > 0) {
    const cy = y + 10;
    ctx.fillStyle = 'rgba(3,10,8,0.9)';
    ctx.fillRect(sx, cy, 88, 8);
    ctx.fillStyle = '#ffdf68';
    ctx.fillRect(sx, cy, 88 * match.shotCharge, 8);
    ctx.strokeStyle = '#fff1a8';
    ctx.strokeRect(sx, cy, 88, 8);
    text(ctx, `SHOT CHARGE ${Math.round(match.shotCharge * 100)}%`, sx, cy + 19, 8.5, '#ffdf68', 'left', 900);
    drawSurgeMeter(ctx, match, sx, y + 35, 88, 7.8);
  } else {
    const owner = ballOwner(match);
    drawSurgeMeter(ctx, match, sx, y + 10, 88, 8.2);
    const risk = TACTICS[match.teams.home.tacticIndex].risk + (owner && owner.team !== 'home' ? 0.12 : 0);
    const riskLabel = risk > 0.72 ? 'HIGH' : risk > 0.45 ? 'MED' : 'LOW';
    const ballText = owner?.team === 'home' ? `BALL: GOLD · RISK ${riskLabel}` : `BALL: PRESS · RISK ${riskLabel}`;
    text(ctx, ballText, sx, y + 47, 8.8, owner?.team === 'home' ? '#f2c230' : '#e97642', 'left', 900);
    text(ctx, 'J PASS · K SHOT · L TACKLE', sx, y + 59, 8.3, '#b8dcd0', 'left', 800);
  }
}

function drawTacticPanel(ctx, match) {
  const x = 842;
  const y = 729;
  const w = 410;
  const h = 62;
  panel(ctx, x, y, w, h, 0.82);
  const tactic = TACTICS[match.teams.home.tacticIndex];
  text(ctx, 'ACTIVE SHAPE', x + 14, y + 16, 10, '#82ddd2', 'left', 900);
  text(ctx, tactic.name.toUpperCase(), x + 14, y + 38, 18, tactic.color, 'left', 900);
  text(ctx, tactic.description, x + 14, y + 54, 8.5, '#a9c9bd', 'left', 700);

  for (let i = 0; i < TACTICS.length; i++) {
    const item = TACTICS[i];
    const px = x + 257 + i * 46;
    ctx.fillStyle = i === match.teams.home.tacticIndex ? item.color : 'rgba(126,177,159,0.13)';
    ctx.beginPath();
    ctx.roundRect(px, y + 16, 40, 30, 7);
    ctx.fill();
    text(ctx, String(i + 1), px + 20, y + 29, 12, i === match.teams.home.tacticIndex ? '#07120e' : '#d4eee3', 'center', 900);
    text(ctx, item.short, px + 20, y + 41, 7, i === match.teams.home.tacticIndex ? '#07120e' : '#9ec9ba', 'center', 900);
  }
  const subText = `${match.teams.home.substitutionsLeft} SUBS · HALF ${match.half ?? 1}/2`;
  text(ctx, subText, x + 260, y + 58, 9, '#8fc4b7', 'left', 900);
}

function drawTicker(ctx, match) {
  if (match.events.length === 0) return;
  const event = match.events[match.events.length - 1];
  const ageFade = clamp(1 - Math.max(0, event.age - event.ttl + 0.55) / 0.55, 0, 1);
  const w = Math.min(760, 210 + event.text.length * 7);
  const x = (1280 - w) / 2;
  const y = 694;
  ctx.save();
  ctx.globalAlpha = ageFade;
  panel(ctx, x, y, w, 28, 0.78);
  const colors = {
    goal: '#f2c230', foul: '#ff8d64', tactic: '#82ddd2', hydration: '#a9eee2', lane: '#f2c230', keeper: '#b7e7ff', tackle: '#d7fff1', result: '#f4f0d5', feat: '#ffe073', info: '#b9d8cc',
  };
  text(ctx, event.text, x + w / 2, y + 19, 13, colors[event.tone] ?? colors.info, 'center', 900);
  ctx.restore();
}

function drawBanner(ctx, match) {
  if (!match.banner) return;
  const banner = match.banner;
  const age = banner.age ?? match.phaseTime;
  const alpha = clamp(1 - Math.max(0, age - banner.ttl + 0.45) / 0.45, 0, 1);
  const scale = 1 + Math.max(0, 0.18 - age) * 2.2;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(640, 306);
  ctx.scale(scale, scale);
  const width = Math.max(390, banner.title.length * 22);
  ctx.fillStyle = 'rgba(4,13,10,0.86)';
  ctx.strokeStyle = banner.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -56, width, 104, 18);
  ctx.fill();
  ctx.stroke();
  text(ctx, banner.title, 0, -10, 34, banner.color, 'center', 900);
  text(ctx, banner.subtitle, 0, 23, 14, '#dff4e9', 'center', 800);
  ctx.restore();
}

function drawDecisionStrip(ctx, match) {
  if (match.phase !== 'live' && match.phase !== 'goal') return;
  const owner = ballOwner(match);
  if (!owner) return;
  const attacking = teamOf(match, owner.team);
  const attackU = orientedX(owner.x, attacking.attackDirection, WORLD.width);
  if (attackU < 0.54 && match.shotCharge < 0.08 && !match.setPiece && match.phase !== 'goal') return;

  const defendingSide = owner.team === 'home' ? 'away' : 'home';
  const defenders = activePlayers(teamOf(match, defendingSide))
    .filter((player) => player.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - owner.x, a.y - owner.y) - Math.hypot(b.x - owner.x, b.y - owner.y));
  const nearest = defenders[0] ? Math.hypot(defenders[0].x - owner.x, defenders[0].y - owner.y) : 99;
  const shot = calculateShotWindow(match, owner);
  const lanePercent = match.passLane?.quality?.percent ?? null;
  const keeperState = (teamOf(match, defendingSide).keeperRushTimer ?? 0) > 0 ? 'GK RUSH' : 'GK SET';

  const x = 424;
  const y = 82;
  const w = 432;
  const h = 42;
  ctx.save();
  panel(ctx, x, y, w, h, 0.74);
  text(ctx, owner.team === 'home' ? 'FINAL-THIRD DECISION' : 'DEFENSIVE DECISION', x + 12, y + 13, 8.5, '#82ddd2', 'left', 900);
  if (owner.team === 'home') {
    text(ctx, `SHOT ${shot.percent}%`, x + 12, y + 32, 13, shot.percent >= 55 ? '#f2c230' : '#ff9c58', 'left', 900);
    text(ctx, `LANE ${lanePercent === null ? '—' : `${lanePercent}%`}`, x + 122, y + 32, 13, lanePercent >= 60 ? '#f6d56a' : '#a8eee4', 'left', 900);
    text(ctx, `PRESS ${nearest.toFixed(1)}m`, x + 232, y + 32, 13, nearest < 3 ? '#ff8d64' : '#f2c230', 'left', 900);
    text(ctx, keeperState, x + 344, y + 32, 13, keeperState === 'GK RUSH' ? '#ffdf68' : '#b7e7ff', 'left', 900);
  } else {
    text(ctx, `CLOSE ${nearest.toFixed(1)}m`, x + 12, y + 32, 13, nearest < 3 ? '#ff8d64' : '#f2c230', 'left', 900);
    text(ctx, 'L SLIDE', x + 142, y + 32, 13, '#d7fff1', 'left', 900);
    text(ctx, 'Q SWITCH', x + 232, y + 32, 13, '#82ddd2', 'left', 900);
    text(ctx, '6 TRAP', x + 344, y + 32, 13, '#f6d56a', 'left', 900);
  }
  ctx.restore();
}

function drawStatChips(ctx, match) {
  const x = 78;
  const y = 82;
  ctx.save();
  ctx.fillStyle = 'rgba(4,13,10,0.62)';
  ctx.strokeStyle = 'rgba(130,221,210,0.22)';
  ctx.beginPath();
  ctx.roundRect(x, y, 336, 32, 8);
  ctx.fill();
  ctx.stroke();
  const shots = `${match.stats.home.shots}-${match.stats.away.shots}`;
  const fouls = `${match.stats.home.fouls}-${match.stats.away.fouls}`;
  const saves = match.stats.home.saves + match.stats.away.saves;
  text(ctx, `SHOTS ${shots} · FOULS ${fouls} · SAVES ${saves}`, x + 12, y + 20, 10, '#c6e2d6', 'left', 900);
  text(ctx, `FEATS ${featCount(match.season)}/${FEATS.length}`, x + 238, y + 20, 10, '#f2c230', 'left', 900);
  ctx.restore();
}

function drawTacticalDuel(ctx, match) {
  const x = 1080;
  const y = 166;
  const w = 136;
  const h = 62;
  const tactic = TACTICS[match.teams.away.tacticIndex];
  panel(ctx, x, y, w, h, 0.68);
  text(ctx, 'RIVAL SHAPE', x + w / 2, y + 13, 8, '#8fc4b7', 'center', 900);
  text(ctx, tactic.short, x + w / 2, y + 30, 16, tactic.color, 'center', 900);
  text(ctx, counterHintFor(match.teams.away.tacticIndex), x + w / 2, y + 44, 7.4, '#f2c230', 'center', 900);
  text(ctx, `${match.tacticalBattle?.awayShifts ?? 0} live reshapes`, x + w / 2, y + 56, 7.2, '#82ddd2', 'center', 800);
}

function drawMiniMap(ctx, match) {
  const x = 1080;
  const y = 82;
  const w = 136;
  const h = 78;
  panel(ctx, x, y, w, h, 0.68);
  const px = x + 9;
  const py = y + 17;
  const pw = w - 18;
  const ph = h - 27;
  const sx = pw / WORLD.width;
  const sy = ph / WORLD.height;
  ctx.save();
  ctx.fillStyle = 'rgba(38,91,61,0.72)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(238,244,218,0.72)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath();
  ctx.moveTo(px + pw / 2, py);
  ctx.lineTo(px + pw / 2, py + ph);
  ctx.stroke();
  ctx.strokeRect(px, py + ph * 0.27, pw * 0.12, ph * 0.46);
  ctx.strokeRect(px + pw * 0.88, py + ph * 0.27, pw * 0.12, ph * 0.46);
  const camera = match.camera;
  const visibleWidth = WORLD.width / camera.zoom;
  const visibleHeight = WORLD.height / camera.zoom;
  ctx.strokeStyle = '#f2c230';
  ctx.globalAlpha = 0.9;
  ctx.strokeRect(px + (camera.centerX - visibleWidth / 2) * sx, py + (camera.centerY - visibleHeight / 2) * sy, visibleWidth * sx, visibleHeight * sy);
  ctx.globalAlpha = 1;
  for (const side of ['home', 'away']) {
    const team = match.teams[side];
    ctx.fillStyle = side === 'home' ? '#f2c230' : '#ff7048';
    for (const player of team.players.filter((p) => !p.isSubstitute)) {
      ctx.beginPath();
      ctx.arc(px + player.x * sx, py + player.y * sy, player.isKeeper ? 2.5 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#f7f0d0';
  ctx.beginPath();
  ctx.arc(px + match.ball.x * sx, py + match.ball.y * sy, 2.5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, camera.zoom > 1.04 ? 'BROADCAST ZOOM' : 'FULL PITCH', x + w / 2, y + 12, 8, '#8fc4b7', 'center', 900);
  ctx.restore();
}

export function drawHud(ctx, match, compact = false) {
  drawScoreboard(ctx, match);
  if (!compact) {
    drawStatChips(ctx, match);
    drawDecisionStrip(ctx, match);
    drawMiniMap(ctx, match);
    drawTacticalDuel(ctx, match);
    drawTicker(ctx, match);
    drawActionGrid(ctx, match);
    drawPlayerPanel(ctx, match);
    drawTacticPanel(ctx, match);
  }
  drawBanner(ctx, match);

  if (!match.userActive && match.attract) {
    const alpha = 0.65 + pulse(match.time, 0.6) * 0.25;
    ctx.save();
    ctx.globalAlpha = alpha;
    text(ctx, `PRESS ANY KEY — TAKE ${match.teams.home.club.name.toUpperCase()} THROUGH THE BOX`, 640, 686, 15, '#f6d56a', 'center', 900);
    ctx.restore();
  }
}
