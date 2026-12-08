import { TACTICS } from '../config.js';
import { ballOwner, teamOf } from '../actions.js';
import { activePlayers } from '../teams.js';
import { worldToScreen } from './projection.js';
import { drawArrow } from './teamLanes.js';

export function drawPressureCues(ctx, match) {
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
  if (defenders.length && tactic.pressing > 1 && !(match.renderLensActive && !match.renderInsideLens)) {
    const p = worldToScreen(defenders[0].x, defenders[0].y);
    ctx.fillStyle = 'rgba(233,103,65,0.94)';
    ctx.font = '900 9px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PRESS', p.x, p.y - 20);
  }
  ctx.restore();
}
