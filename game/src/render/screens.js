import { ACTION_LIST, CLUBS, SEASON_FIXTURES, TACTICS, UI_COPY, WEATHER_FRONTS } from '../config.js';
import { formatClock } from '../math.js';
import { featCount, latestUnlockedFeats, FEATS } from '../progression.js';
import { traitInfo, traitsForPlayer } from '../traits.js';
import { drawClubCrest, panel } from './branding.js';

function text(ctx, value, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px Trebuchet MS, Segoe UI, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

export function clubhouseLayout() {
  const regions = [];
  const panelX = 92;
  const panelY = 106;
  const cardW = 244;
  const cardH = 156;
  for (let i = 0; i < CLUBS.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = panelX + 30 + col * (cardW + 22);
    const y = panelY + 112 + row * (cardH + 20);
    regions.push({ type: 'club', index: i, x, y, w: cardW, h: cardH });
  }
  const tacticX = 680;
  for (let i = 0; i < TACTICS.length; i++) {
    regions.push({ type: 'tactic', index: i, x: tacticX, y: panelY + 116 + i * 100, w: 470, h: 82 });
  }
  regions.push({ type: 'start', index: 0, x: tacticX, y: 626, w: 470, h: 64 });
  regions.push({ type: 'close', index: 0, x: 1124, y: panelY + 18, w: 40, h: 34 });
  return { x: panelX, y: panelY, w: 1096, h: 612, regions };
}

function drawStatBar(ctx, label, value, x, y, color) {
  text(ctx, label, x, y, 9, '#9fc8ba', 'left', 900);
  ctx.fillStyle = 'rgba(5,12,9,0.9)';
  ctx.fillRect(x + 46, y - 8, 90, 7);
  ctx.fillStyle = color;
  ctx.fillRect(x + 46, y - 8, 90 * (value / 100), 7);
  text(ctx, String(value), x + 142, y, 9, '#e5f5eb', 'left', 900);
}

export function drawClubhouse(ctx, match, ui) {
  const layout = clubhouseLayout();
  ctx.save();
  ctx.fillStyle = 'rgba(1,7,5,0.66)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, layout.x, layout.y, layout.w, layout.h, 0.95);

  text(ctx, UI_COPY.title, layout.x + 34, layout.y + 52, 39, '#f2c230', 'left', 900);
  text(ctx, '4 clubs · 56 players · 18 actions · 42 feats · 12 traits', layout.x + 36, layout.y + 76, 14, '#a8ddd0', 'left', 900);
  text(ctx, '6 storm fronts · two 4:00 halves · choose a club and a rain-proof shape — every card is playable', layout.x + 36, layout.y + 97, 11, '#6f9e90', 'left', 700);
  text(ctx, '×', layout.x + layout.w - 34, layout.y + 47, 30, '#c9e7dc', 'center', 900);

  for (const region of layout.regions.filter((item) => item.type === 'club')) {
    const club = CLUBS[region.index];
    const selected = ui.selectedClubIndex === region.index;
    ctx.fillStyle = selected ? 'rgba(242,194,48,0.16)' : 'rgba(12,33,26,0.78)';
    ctx.strokeStyle = selected ? '#f2c230' : 'rgba(98,151,132,0.5)';
    ctx.lineWidth = selected ? 2.5 : 1.3;
    ctx.beginPath();
    ctx.roundRect(region.x, region.y, region.w, region.h, 14);
    ctx.fill();
    ctx.stroke();
    drawClubCrest(ctx, club, region.x + 40, region.y + 42, 26);
    text(ctx, club.name.toUpperCase(), region.x + 78, region.y + 36, 17, club.colors.primary, 'left', 900);
    text(ctx, `${club.city} · “${club.shortMotto ?? club.motto}”`, region.x + 78, region.y + 55, 10, '#b7d7c9', 'left', 700);
    text(ctx, club.pattern.toUpperCase() + ' KIT', region.x + 17, region.y + 84, 9, club.colors.trim, 'left', 900);
    drawStatBar(ctx, 'ATT', club.stats.attack, region.x + 18, region.y + 108, club.colors.primary);
    drawStatBar(ctx, 'PRESS', club.stats.press, region.x + 18, region.y + 127, '#82ddd2');
    drawStatBar(ctx, 'PACE', club.stats.pace, region.x + 18, region.y + 146, '#e8df91');
    if (selected) text(ctx, 'SELECTED', region.x + region.w - 17, region.y + 23, 10, '#f2c230', 'right', 900);
  }

  const chosen = CLUBS[ui.selectedClubIndex];
  panel(ctx, 122, 574, 510, 122, 0.72);
  text(ctx, `${chosen.short} MATCHDAY SQUAD — 7 STARTERS + 7 RAIN RESERVES`, 140, 598, 12, chosen.colors.primary, 'left', 900);
  chosen.squad.forEach(([name, number, role], index) => {
    const col = index % 5;
    const row = Math.floor(index / 5);
    const x = 140 + col * 96;
    const y = 618 + row * 29;
    const traits = traitsForPlayer(role, number, ui.selectedClubIndex, index).map((id) => traitInfo(id).short).join('/');
    text(ctx, `${number} ${name.split(' ')[0]}`, x, y, 8.7, '#d6eee1', 'left', 800);
    text(ctx, `${role} · ${traits}`, x, y + 11, 7.2, '#e8df91', 'left', 900);
  });
  text(ctx, `Bench: ${chosen.bench.map(([name, number]) => `${number} ${name.split(' ')[0]}`).join(' · ')}`, 140, 676, 8.7, '#9fc8ba', 'left', 800);
  text(ctx, 'SYSTEMS: stamina · auto subs · keeper dives · offside-light · cards · penalties/free kicks · corners · wet skid · traits', 140, 690, 8.2, '#f2c230', 'left', 900);

  panel(ctx, 680, 522, 470, 88, 0.64);
  text(ctx, '6-FIXTURE STORM SLATE', 700, 545, 12, '#82ddd2', 'left', 900);
  WEATHER_FRONTS.forEach((front, index) => {
    const x = 700 + (index % 2) * 218;
    const y = 568 + Math.floor(index / 2) * 15;
    text(ctx, `${index + 1}`, x, y, 8.5, front.color, 'left', 900);
    text(ctx, front.short.toUpperCase(), x + 16, y, 8.4, '#d6eee1', 'left', 900);
  });
  text(ctx, 'two 4:00 halves · cards · instant kickoff · wind/skid/stamina shift by front', 700, 606, 8.1, '#9fc8ba', 'left', 800);

  text(ctx, '3 TACTICAL PRESETS', 680, layout.y + 88, 15, '#82ddd2', 'left', 900);
  for (const region of layout.regions.filter((item) => item.type === 'tactic')) {
    const tactic = TACTICS[region.index];
    const selected = ui.selectedTacticIndex === region.index;
    ctx.fillStyle = selected ? 'rgba(130,221,210,0.15)' : 'rgba(12,33,26,0.74)';
    ctx.strokeStyle = selected ? tactic.color : 'rgba(98,151,132,0.48)';
    ctx.lineWidth = selected ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.roundRect(region.x, region.y, region.w, region.h, 13);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${region.index + 1}`, region.x + 22, region.y + 34, 24, tactic.color, 'center', 900);
    text(ctx, tactic.name.toUpperCase(), region.x + 52, region.y + 30, 17, tactic.color, 'left', 900);
    text(ctx, tactic.description, region.x + 52, region.y + 53, 11, '#c5e2d4', 'left', 700);
    text(ctx, `line ${Math.round(tactic.line * 100)} · press ${Math.round(tactic.pressing * 100)} · risk ${Math.round(tactic.risk * 100)}`, region.x + 52, region.y + 70, 9, '#789f91', 'left', 800);
  }

  const start = layout.regions.find((item) => item.type === 'start');
  ctx.fillStyle = '#f2c230';
  ctx.beginPath();
  ctx.roundRect(start.x, start.y, start.w, start.h, 15);
  ctx.fill();
  text(ctx, 'KICK OFF THE 6-FIXTURE SEASON', start.x + start.w / 2, start.y + 31, 19, '#07120e', 'center', 900);
  text(ctx, `${CLUBS[ui.selectedClubIndex].name} · ${TACTICS[ui.selectedTacticIndex].name} · Enter / click`, start.x + start.w / 2, start.y + 50, 11, '#294132', 'center', 900);

  text(ctx, `${ACTION_LIST.length} actions: pass, charged shot, slide, sprint, switch, through, cross, 3 shapes, keeper rush, surge, one-two, feint, high line, overlap, pressure trap, rain-reserve sub`, 96, 756, 10.2, '#8fc4b7', 'left', 900);
  text(ctx, 'Mouse selects cards · keyboard controls the match', 1184, 756, 11, '#6f9e90', 'right', 800);
  ctx.restore();
  return layout;
}

export function hitTestClubhouse(x, y) {
  return clubhouseLayout().regions.find((region) => x >= region.x && x <= region.x + region.w && y >= region.y && y <= region.y + region.h) ?? null;
}

function drawComparisonRow(ctx, label, home, away, x, y) {
  text(ctx, label, x, y, 10, '#89b4a5', 'left', 900);
  text(ctx, String(home), x + 118, y, 11, '#f2c230', 'right', 900);
  text(ctx, String(away), x + 158, y, 11, '#82ddd2', 'left', 900);
}

export function drawFulltime(ctx, match) {
  const home = match.teams.home.club;
  const away = match.teams.away.club;
  const result = match.score.home > match.score.away ? 'WIN' : match.score.home < match.score.away ? 'LOSS' : 'DRAW';
  ctx.save();
  ctx.fillStyle = 'rgba(1,7,5,0.62)';
  ctx.fillRect(0, 0, 1280, 800);
  panel(ctx, 156, 100, 968, 610, 0.95);
  const resultColor = result === 'WIN' ? '#f2c230' : result === 'DRAW' ? '#82ddd2' : '#e97642';
  text(ctx, `FULL TIME — ${result}`, 640, 154, 38, resultColor, 'center', 900);
  text(ctx, `${home.name} ${match.score.home} — ${match.score.away} ${away.name}`, 640, 190, 21, '#f4f0d5', 'center', 900);
  text(ctx, `${formatClock(match.clock)} final · immediate season table update · ${SEASON_FIXTURES[match.season.fixtureIndex]?.label ?? 'Season complete'}`, 640, 216, 12, '#8fc4b7', 'center', 800);

  panel(ctx, 198, 246, 390, 178, 0.72);
  text(ctx, 'MATCH SYSTEMS THAT FIRED', 222, 276, 14, '#f2c230', 'left', 900);
  drawComparisonRow(ctx, 'SHOTS', match.stats.home.shots, match.stats.away.shots, 222, 306);
  drawComparisonRow(ctx, 'PASS %', Math.round((match.stats.home.passesCompleted / Math.max(1, match.stats.home.passes)) * 100), Math.round((match.stats.away.passesCompleted / Math.max(1, match.stats.away.passes)) * 100), 222, 331);
  drawComparisonRow(ctx, 'LANES WON', match.stats.home.interceptions + match.stats.home.tackles, match.stats.away.interceptions + match.stats.away.tackles, 222, 356);
  drawComparisonRow(ctx, 'FOULS', match.stats.home.fouls, match.stats.away.fouls, 222, 381);
  drawComparisonRow(ctx, 'CARDS Y/R', `${match.stats.home.yellow ?? 0}/${match.stats.home.red ?? 0}`, `${match.stats.away.yellow ?? 0}/${match.stats.away.red ?? 0}`, 222, 402);
  drawComparisonRow(ctx, 'SAVE/BLK', `${match.stats.home.saves}/${match.stats.home.blocks ?? 0}`, `${match.stats.away.saves}/${match.stats.away.blocks ?? 0}`, 222, 420);
  text(ctx, `set pieces ${match.stats.home.setPieces ?? 0}-${match.stats.away.setPieces ?? 0} · penalties ${match.stats.home.penalties ?? 0}-${match.stats.away.penalties ?? 0} · home gold / away cyan`, 222, 438, 8.4, '#688f81', 'left', 800);

  panel(ctx, 198, 440, 390, 122, 0.66);
  text(ctx, `SEASON FEATS ${featCount(match.season)}/${FEATS.length}`, 222, 466, 12, '#f2c230', 'left', 900);
  const latest = latestUnlockedFeats(match.season, 4);
  latest.forEach((feat, index) => {
    const y = 489 + index * 17;
    text(ctx, '◆', 222, y, 9, '#f2c230', 'left', 900);
    text(ctx, feat.name.toUpperCase(), 238, y, 8.8, '#d6eee1', 'left', 900);
    text(ctx, feat.detail.length > 34 ? `${feat.detail.slice(0, 33)}…` : feat.detail, 370, y, 7.4, '#8fc4b7', 'left', 700);
  });
  if (latest.length === 0) {
    text(ctx, 'No feats yet — pass, tackle, sprint, shoot and rotate shapes to unlock them.', 222, 492, 9, '#9fc8ba', 'left', 800);
    text(ctx, `${FEATS.slice(0, 4).map((feat) => feat.name).join(' · ')}…`, 222, 515, 8, '#e8df91', 'left', 800);
  }
  const counters = match.season.progression.counters;
  text(ctx, `${counters.passesCompleted} passes · ${counters.cleanTackles} clean tackles · ${counters.saves} saves · ${counters.substitutions} subs`, 222, 552, 8.2, '#82ddd2', 'left', 900);

  panel(ctx, 640, 246, 420, 316, 0.72);
  text(ctx, 'MONSOON LIGA TABLE — 4 CLUBS', 668, 276, 15, '#82ddd2', 'left', 900);
  const rows = [...match.season.table].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga));
  rows.forEach((row, index) => {
    const club = CLUBS[row.clubIndex];
    const y = 310 + index * 48;
    const user = row.clubIndex === match.season.userClubIndex;
    ctx.fillStyle = user ? 'rgba(242,194,48,0.14)' : 'rgba(7,20,15,0.45)';
    ctx.fillRect(664, y - 23, 360, 36);
    drawClubCrest(ctx, club, 686, y - 5, 14);
    text(ctx, `${index + 1}. ${club.name}`, 708, y, 13, club.colors.primary, 'left', 900);
    text(ctx, `${row.wins}W ${row.draws}D ${row.losses}L`, 850, y, 10, '#b7d7c9', 'left', 800);
    text(ctx, `${row.points} PTS`, 1002, y, 13, user ? '#f2c230' : '#e5f2e9', 'right', 900);
  });

  text(ctx, `STORM FRONT — ${match.weather.frontName.toUpperCase()}`, 668, 486, 10, match.weather.frontColor, 'left', 900);
  text(ctx, WEATHER_FRONTS[match.season.fixtureIndex % WEATHER_FRONTS.length]?.description ?? 'Rain-shaped football.', 668, 503, 8.4, '#9fc8ba', 'left', 800);
  const timeline = match.timeline.slice(-3);
  timeline.forEach((item, index) => {
    const y = 525 + index * 13;
    text(ctx, item.clock, 668, y, 7.8, '#82ddd2', 'left', 900);
    text(ctx, item.text.length > 52 ? `${item.text.slice(0, 51)}…` : item.text, 707, y, 7.7, '#d6eee1', 'left', 800);
  });
  if (timeline.length === 0) text(ctx, 'No whistles: a clean monsoon chess match.', 668, 525, 8, '#9fc8ba', 'left', 800);

  if (match.season.complete) {
    const champion = CLUBS[match.season.championIndex ?? match.season.userClubIndex];
    text(ctx, `SEASON COMPLETE — ${champion.name.toUpperCase()} LIFT THE RAIN JUG`, 640, 608, 22, '#f2c230', 'center', 900);
    text(ctx, 'Six compressed fixtures and six storm fronts decide the community title.', 640, 634, 12, '#bde4d7', 'center', 800);
  } else {
    text(ctx, `PRESS ENTER FOR FIXTURE ${match.season.fixtureIndex + 2}/6`, 640, 612, 20, '#f2c230', 'center', 900);
    text(ctx, `${SEASON_FIXTURES[match.season.fixtureIndex + 1]?.label ?? 'Season finale'} brings a new storm front and a reversed rivalry.`, 640, 638, 12, '#bde4d7', 'center', 800);
  }
  text(ctx, 'WIN / DRAW / LOSS STATE · SUBSTITUTIONS · CARDS · GOALKEEPER SAVES · OFFSIDE-LIGHT', 640, 680, 11, '#7ea898', 'center', 900);
  ctx.restore();
}

export function drawPauseRibbon(ctx) {
  ctx.save();
  panel(ctx, 486, 86, 308, 38, 0.84);
  text(ctx, 'CLUBHOUSE OPEN — MATCH PAUSED', 640, 111, 13, '#f2c230', 'center', 900);
  ctx.restore();
}
