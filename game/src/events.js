import { formatClock } from './math.js';

export function pushEvent(match, text, tone = 'info', ttl = 4.2) {
  match.events.push({ text, tone, ttl, age: 0 });
  if (match.events.length > 5) match.events.shift();
  if (['goal', 'foul', 'hydration', 'result', 'keeper', 'feat'].includes(tone)) {
    match.timeline.push({ clock: formatClock(match.clock), text, tone });
    if (match.timeline.length > 9) match.timeline.shift();
  }
}

export function spawnEffect(match, type, x, y, options = {}) {
  match.effects.push({
    type,
    x,
    y,
    age: 0,
    life: options.life ?? 0.75,
    color: options.color ?? '#d9f4ef',
    size: options.size ?? 1,
    vx: options.vx ?? 0,
    vy: options.vy ?? 0,
    text: options.text ?? '',
    detail: options.detail ?? '',
  });
  if (match.effects.length > 90) match.effects.splice(0, match.effects.length - 90);
}

export function burst(match, x, y, color, count = 12, speed = 5, life = 0.8) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + match.rng() * 0.4;
    const force = speed * (0.45 + match.rng() * 0.8);
    spawnEffect(match, 'drop', x, y, {
      color,
      life: life * (0.7 + match.rng() * 0.5),
      size: 0.6 + match.rng() * 1.2,
      vx: Math.cos(angle) * force,
      vy: Math.sin(angle) * force,
    });
  }
}

export function updateEvents(match, dt) {
  for (const event of match.events) event.age += dt;
  match.events = match.events.filter((event) => event.age < event.ttl);
  for (const effect of match.effects) {
    effect.age += dt;
    effect.x += effect.vx * dt;
    effect.y += effect.vy * dt;
    effect.vx *= Math.pow(0.35, dt);
    effect.vy *= Math.pow(0.35, dt);
  }
  match.effects = match.effects.filter((effect) => effect.age < effect.life);
}
