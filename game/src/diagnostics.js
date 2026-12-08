import { spawnEffect } from './events.js';

export function showVerdict(match, x, y, title, detail = '', color = '#f2c230', life = 1.15, size = 1) {
  spawnEffect(match, 'verdict', x, y, {
    text: title,
    detail,
    color,
    life,
    size,
  });
}

export function passVerdict(match, player, quality, type) {
  const label = type === 'through' ? 'THROUGH' : type === 'cross' ? 'CROSS' : 'PASS';
  const color = quality.percent >= 68 ? '#8be28b' : quality.percent >= 42 ? '#f2c230' : '#ff8d64';
  showVerdict(match, player.x, player.y - 1.4, `${label} ${quality.percent}%`, quality.hint, color, 1.05, 0.82);
}

export function shotVerdict(match, player, quality, power) {
  const color = quality.percent >= 58 ? '#f2c230' : quality.percent >= 36 ? '#e8df91' : '#ff8d64';
  showVerdict(match, player.x, player.y - 1.6, `SHOT ${quality.percent}%`, `power ${Math.round(power * 100)} · keeper reads`, color, 1.2, 0.9);
}

export function tackleVerdict(match, tackler, danger) {
  if (!danger || danger.percent <= 0) return;
  const color = danger.label === 'HIGH' ? '#ff8d64' : danger.label === 'MED' ? '#f2c230' : '#8be28b';
  showVerdict(match, tackler.x, tackler.y - 1.35, `FOUL RISK ${danger.percent}%`, danger.label === 'HIGH' ? 'late lane · pull out' : 'front-foot tackle', color, 0.85, 0.7);
}

export function outcomeVerdict(match, x, y, title, detail, color = '#dff4e9') {
  showVerdict(match, x, y, title, detail, color, 1.35, 0.95);
}
