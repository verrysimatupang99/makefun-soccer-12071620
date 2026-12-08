import { WORLD } from '../config.js';
import { clamp } from '../math.js';

export function updateTacticalCamera(match, dt) {
  if (match.phase === 'fulltime') {
    match.camera.zoom += (1 - match.camera.zoom) * clamp(dt * 4, 0, 1);
    match.camera.centerX += (WORLD.width / 2 - match.camera.centerX) * clamp(dt * 4, 0, 1);
    match.camera.centerY += (WORLD.height / 2 - match.camera.centerY) * clamp(dt * 4, 0, 1);
    return;
  }
  const ball = match.ball;
  const endZoneDistance = Math.min(ball.x, WORLD.width - ball.x);
  const targetZoom = endZoneDistance < 31 ? 1.28 : endZoneDistance < 42 ? 1.14 : 1;
  const goalSide = ball.x >= WORLD.width / 2 ? 1 : -1;
  const targetX = ball.x + goalSide * (targetZoom > 1.2 ? 2.2 : targetZoom > 1 ? 1.2 : 0);
  const targetY = ball.y * 0.92 + (WORLD.height / 2) * 0.08;
  const ease = clamp(dt * (targetZoom > match.camera.zoom ? 5.4 : 2.8), 0, 1);
  match.camera.zoom += (targetZoom - match.camera.zoom) * ease;
  match.camera.centerX += (targetX - match.camera.centerX) * ease;
  match.camera.centerY += (targetY - match.camera.centerY) * ease;
}

export function updateWeather(match, dt) {
  match.weather.time += dt;
  match.weather.intensity = clamp(match.weather.base + Math.sin(match.weather.time * 0.19) * 0.24 + Math.sin(match.weather.time * 0.047) * 0.16, 0.45, 1.62);
  if (match.weather.time > match.weather.nextLightning) {
    match.weather.lightning = 0.24 + match.rng() * 0.28;
    match.weather.nextLightning = match.weather.time + match.weather.lightningEvery * (0.72 + match.rng() * 0.7);
  }
  match.weather.lightning = Math.max(0, match.weather.lightning - dt * 0.7);
  match.shake = Math.max(0, match.shake - dt * 1.8);
  match.crowdPulse = Math.max(0, (match.crowdPulse ?? 0) - dt * 0.46);
}
