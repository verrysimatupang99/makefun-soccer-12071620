import { pitchFrame } from './projection.js';
import { drawCommunityFrame } from './kampungFrame.js';
import { drawTurf } from './turf.js';
import { drawGoals, drawMarkings } from './pitchMarkings.js';

export function drawPitchSurface(ctx, match) {
  drawTurf(ctx, match);
  drawMarkings(ctx);
  drawGoals(ctx, match);

  const frame = pitchFrame();
  ctx.strokeStyle = 'rgba(4,9,7,0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(frame.x, frame.y, frame.w, frame.h);
}

export function drawPitch(ctx, match) {
  drawCommunityFrame(ctx, match);
  drawPitchSurface(ctx, match);
}
