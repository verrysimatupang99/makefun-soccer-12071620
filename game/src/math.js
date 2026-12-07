export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function length(x, y) {
  return Math.hypot(x, y);
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function normalize(x, y) {
  const len = Math.hypot(x, y);
  if (len < 0.0001) return { x: 0, y: 0, len: 0 };
  return { x: x / len, y: y / len, len };
}

export function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function choose(random, items) {
  return items[Math.floor(random() * items.length) % items.length];
}

export function orientedX(x, direction, width) {
  return direction === 1 ? x / width : (width - x) / width;
}

export function absoluteX(u, direction, width) {
  return direction === 1 ? u * width : width - u * width;
}

export function easeOutCubic(t) {
  const p = clamp(t, 0, 1) - 1;
  return p * p * p + 1;
}

export function pulse(time, speed = 1) {
  return 0.5 + 0.5 * Math.sin(time * speed * Math.PI * 2);
}

export function formatClock(virtualSeconds) {
  const total = Math.max(0, Math.floor(virtualSeconds));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
