import { drawPitch } from './pitch.js';
import { drawEntities } from './entities.js';
import { drawWeather } from './weather.js';
import { drawHud } from './hud.js';
import { drawClubhouse, drawFulltime, drawPauseRibbon } from './screens.js';

export function renderGame(ctx, match, ui) {
  ctx.clearRect(0, 0, 1280, 800);
  drawPitch(ctx, match);
  drawWeather(ctx, match, false);
  drawEntities(ctx, match);
  drawWeather(ctx, match, true);
  drawHud(ctx, match, ui.clubhouseOpen);
  if (match.phase === 'fulltime') drawFulltime(ctx, match);
  if (ui.clubhouseOpen) {
    drawClubhouse(ctx, match, ui);
    drawPauseRibbon(ctx);
  }
}
