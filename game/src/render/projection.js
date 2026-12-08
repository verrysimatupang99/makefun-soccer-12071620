import { VIEW, WORLD } from '../config.js';
import { clamp } from '../math.js';

const camera = {
  centerX: WORLD.width / 2,
  centerY: WORLD.height / 2,
  zoom: 1,
};

export function setMatchCamera(centerX, centerY, zoom = 1) {
  camera.zoom = clamp(zoom, 1, 2.05);
  const visibleWidth = WORLD.width / camera.zoom;
  const visibleHeight = WORLD.height / camera.zoom;
  camera.centerX = clamp(centerX, visibleWidth / 2, WORLD.width - visibleWidth / 2);
  camera.centerY = clamp(centerY, visibleHeight / 2, WORLD.height - visibleHeight / 2);
}

export function resetMatchCamera() {
  setMatchCamera(WORLD.width / 2, WORLD.height / 2, 1);
}

export function cameraState() {
  return { ...camera };
}

export function worldToScreen(x, y, z = 0) {
  const visibleWidth = WORLD.width / camera.zoom;
  const visibleHeight = WORLD.height / camera.zoom;
  const left = camera.centerX - visibleWidth / 2;
  const top = camera.centerY - visibleHeight / 2;
  return {
    x: VIEW.pitchLeft + ((x - left) / visibleWidth) * VIEW.pitchWidth,
    y: VIEW.pitchTop + ((y - top) / visibleHeight) * VIEW.pitchHeight - z * 5.6 * camera.zoom,
  };
}

export function screenToWorld(x, y) {
  const visibleWidth = WORLD.width / camera.zoom;
  const visibleHeight = WORLD.height / camera.zoom;
  const left = camera.centerX - visibleWidth / 2;
  const top = camera.centerY - visibleHeight / 2;
  return {
    x: left + ((x - VIEW.pitchLeft) / VIEW.pitchWidth) * visibleWidth,
    y: top + ((y - VIEW.pitchTop) / VIEW.pitchHeight) * visibleHeight,
  };
}

export function worldScaleX(value) {
  return (value / (WORLD.width / camera.zoom)) * VIEW.pitchWidth;
}

export function worldScaleY(value) {
  return (value / (WORLD.height / camera.zoom)) * VIEW.pitchHeight;
}

export function pitchFrame() {
  return {
    x: VIEW.pitchLeft,
    y: VIEW.pitchTop,
    w: VIEW.pitchWidth,
    h: VIEW.pitchHeight,
  };
}
