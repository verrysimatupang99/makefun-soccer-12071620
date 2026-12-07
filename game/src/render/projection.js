import { VIEW, WORLD } from '../config.js';

export function worldToScreen(x, y, z = 0) {
  return {
    x: VIEW.pitchLeft + (x / WORLD.width) * VIEW.pitchWidth,
    y: VIEW.pitchTop + (y / WORLD.height) * VIEW.pitchHeight - z * 5.6,
  };
}

export function worldScaleX(value) {
  return (value / WORLD.width) * VIEW.pitchWidth;
}

export function worldScaleY(value) {
  return (value / WORLD.height) * VIEW.pitchHeight;
}

export function pitchFrame() {
  return {
    x: VIEW.pitchLeft,
    y: VIEW.pitchTop,
    w: VIEW.pitchWidth,
    h: VIEW.pitchHeight,
  };
}
