import { VIEW, WORLD } from '../config.js';
import { clamp } from '../math.js';

const camera = {
  centerX: WORLD.width / 2,
  centerY: WORLD.height / 2,
  zoom: 1,
};

const defaultViewport = {
  x: VIEW.pitchLeft,
  y: VIEW.pitchTop,
  w: VIEW.pitchWidth,
  h: VIEW.pitchHeight,
};

let viewport = { ...defaultViewport };
const renderFrameStack = [];

export function setMatchCamera(centerX, centerY, zoom = 1, boundaryPadding = 0) {
  camera.zoom = clamp(zoom, 1, 4.8);
  const visibleWidth = WORLD.width / camera.zoom;
  const visibleHeight = WORLD.height / camera.zoom;
  camera.centerX = clamp(centerX, visibleWidth / 2 - boundaryPadding, WORLD.width - visibleWidth / 2 + boundaryPadding);
  camera.centerY = clamp(centerY, visibleHeight / 2 - boundaryPadding, WORLD.height - visibleHeight / 2 + boundaryPadding);
}

export function pushRenderFrame(centerX, centerY, zoom, x, y, w, h, boundaryPadding = 0) {
  renderFrameStack.push({ camera: { ...camera }, viewport: { ...viewport } });
  viewport = { x, y, w, h };
  setMatchCamera(centerX, centerY, zoom, boundaryPadding);
}

export function popRenderFrame() {
  const previous = renderFrameStack.pop();
  if (!previous) return;
  camera.centerX = previous.camera.centerX;
  camera.centerY = previous.camera.centerY;
  camera.zoom = previous.camera.zoom;
  viewport = previous.viewport;
}

export function resetMatchCamera() {
  renderFrameStack.length = 0;
  viewport = { ...defaultViewport };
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
    x: viewport.x + ((x - left) / visibleWidth) * viewport.w,
    y: viewport.y + ((y - top) / visibleHeight) * viewport.h - z * 5.6 * camera.zoom,
  };
}

export function screenToWorld(x, y) {
  const visibleWidth = WORLD.width / camera.zoom;
  const visibleHeight = WORLD.height / camera.zoom;
  const left = camera.centerX - visibleWidth / 2;
  const top = camera.centerY - visibleHeight / 2;
  return {
    x: left + ((x - viewport.x) / viewport.w) * visibleWidth,
    y: top + ((y - viewport.y) / viewport.h) * visibleHeight,
  };
}

export function worldScaleX(value) {
  return (value / (WORLD.width / camera.zoom)) * viewport.w;
}

export function worldScaleY(value) {
  return (value / (WORLD.height / camera.zoom)) * viewport.h;
}

export function pitchFrame() {
  return { ...viewport };
}
