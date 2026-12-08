import { drawPitch } from './pitch.js';
import { drawEntities } from './entities.js';
import { drawWeather } from './weather.js';
import { drawHud } from './hud.js';
import { drawClubhouse, drawFulltime, drawPauseRibbon } from './screens.js';
import { drawHalftime } from './halftime.js';
import { attackLensState, drawAttackLens } from './attackLens.js';
import { resetMatchCamera, setMatchCamera } from './projection.js';

export function renderGame(ctx, match, ui) {
  ctx.clearRect(0, 0, 1280, 800);
  match.renderLensActive = attackLensState(match).active;
  match.renderInsideLens = false;
  ctx.save();
  if (match.shake > 0) {
    ctx.translate(Math.sin(match.time * 91) * match.shake * 5, Math.cos(match.time * 77) * match.shake * 3);
  }
  setMatchCamera(match.camera.centerX, match.camera.centerY, match.camera.zoom, 6.2);
  drawPitch(ctx, match);
  drawWeather(ctx, match, false);
  drawEntities(ctx, match);
  drawWeather(ctx, match, true);
  drawAttackLens(ctx, match);
  resetMatchCamera();
  ctx.restore();
  drawHud(ctx, match, ui.clubhouseOpen);
  if (match.phase === 'halftime') drawHalftime(ctx, match);
  if (match.phase === 'fulltime') drawFulltime(ctx, match);
  if (ui.clubhouseOpen) {
    drawClubhouse(ctx, match, ui);
    drawPauseRibbon(ctx);
  }
}
