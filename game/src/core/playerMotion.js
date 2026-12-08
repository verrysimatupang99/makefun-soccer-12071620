import { WORLD } from '../config.js';
import { clamp } from '../math.js';
import { slipMultiplierFor, staminaDrainMultiplierFor } from '../traits.js';
import { noteHydroplane } from '../progression.js';
import { burst, pushEvent, spawnEffect } from '../events.js';
import { puddleAt } from './ballPhysics.js';

export function integratePlayers(match, dt) {
  for (const player of match.players) {
    if (!player.active || player.redCard) continue;
    if (player.tackleTimer > 0) {
      player.vx += player.slideX * 11 * dt;
      player.vy += player.slideY * 11 * dt;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    const drag = player.tackleTimer > 0 ? 0.48 : 0.16;
    player.vx *= Math.pow(drag, dt);
    player.vy *= Math.pow(drag, dt);
    player.x = clamp(player.x, 1.3, WORLD.width - 1.3);
    player.y = clamp(player.y, 1.4, WORLD.height - 1.4);

    const travelled = Math.hypot(player.vx, player.vy);
    const puddle = travelled > 5.8 ? puddleAt(match, player.x, player.y) : null;
    const slipChance = dt * (0.32 + (puddle?.depth ?? 0) * 0.35) * match.weather.slip * slipMultiplierFor(player);
    if (puddle && puddle.depth > 0.48 && player.slipCooldown <= 0 && match.rng() < slipChance) {
      player.slipTimer = 0.44;
      player.slipCooldown = 3.5;
      player.stamina = clamp(player.stamina - 3.5, 0, 100);
      player.vx *= 1.18;
      player.vy *= 1.18;
      burst(match, player.x, player.y, '#b9eee8', 9, 4.8, 0.55);
      spawnEffect(match, 'savetext', player.x, player.y - 1.2, { text: 'HYDROPLANE', color: '#a9eee2', life: 0.65, size: 0.55 });
      noteHydroplane(match, player);
      if (player.team === 'home') pushEvent(match, `${player.name} hydroplanes through a deep puddle`, 'hydration', 3.2);
    }
    const workRate = clamp(travelled / Math.max(1, player.baseSpeed), 0, 1.45);
    const weatherStamina = match.weather.stamina * staminaDrainMultiplierFor(player);
    if (travelled > 1.2) {
      player.stamina = clamp(player.stamina - dt * (0.22 + workRate * 0.42) * weatherStamina, 0, 100);
    } else {
      player.stamina = clamp(player.stamina + dt * 0.42, 0, 100);
    }
  }

  for (let i = 0; i < match.players.length; i++) {
    const a = match.players[i];
    if (!a.active || a.redCard) continue;
    for (let j = i + 1; j < match.players.length; j++) {
      const b = match.players[j];
      if (!b.active || b.redCard) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minimum = a.radius + b.radius;
      if (dist > 0.001 && dist < minimum) {
        const push = (minimum - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
