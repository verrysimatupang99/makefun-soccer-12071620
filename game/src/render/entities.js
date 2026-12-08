import { pitchFrame } from './projection.js';
import { drawMatchAnalysisBehind, drawMatchAnalysisFront } from './analysis.js';
import { drawPlayerFigure } from './playerSprites.js';
import { drawReplayEvidence } from './replay.js';
import { drawOffsideLightLine, drawPassLane, drawSurgeChains } from './teamLanes.js';
import { drawPressureCues } from './pressureCues.js';
import { drawBall } from './matchBall.js';
import { drawEffects } from './effects.js';
import { drawSetPieceCue } from './setPieceCue.js';
import { drawTeamMoveCues } from './teamMoveCues.js';

export function drawEntities(ctx, match) {
  const frame = pitchFrame();
  ctx.save();
  ctx.beginPath();
  ctx.rect(frame.x - 28, frame.y - 8, frame.w + 56, frame.h + 16);
  ctx.clip();
  drawMatchAnalysisBehind(ctx, match);
  drawOffsideLightLine(ctx, match);
  drawPassLane(ctx, match);
  drawSurgeChains(ctx, match);
  drawPressureCues(ctx, match);
  drawSetPieceCue(ctx, match);
  drawTeamMoveCues(ctx, match);
  const players = match.players
    .filter((player) => player.active && !player.redCard)
    .sort((a, b) => a.y - b.y);
  for (const player of players) drawPlayerFigure(ctx, match, player);
  drawBall(ctx, match);
  drawEffects(ctx, match);
  drawReplayEvidence(ctx, match);
  drawMatchAnalysisFront(ctx, match);
  ctx.restore();
}
