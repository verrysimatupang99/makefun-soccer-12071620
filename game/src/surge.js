import { clamp } from './math.js';
import { burst, pushEvent, spawnEffect } from './events.js';
import { awardFeat } from './progression.js';

export function createSurgeState() {
  return {
    meter: 24,
    chain: 0,
    chainTimer: 0,
    active: 0,
    cooldown: 0,
    activations: 0,
    links: [],
    lastGain: '',
  };
}

export function surgeState(match, side) {
  return match.surge?.[side] ?? null;
}

export function surgeIsActive(match, side) {
  return (surgeState(match, side)?.active ?? 0) > 0;
}

export function surgeSpeedMultiplier(match, side) {
  const state = surgeState(match, side);
  if (!state) return 1;
  const chainBonus = state.chainTimer > 0 ? Math.min(0.055, Math.max(0, state.chain - 1) * 0.013) : 0;
  return (surgeIsActive(match, side) ? 1.12 : 1) + chainBonus;
}

export function surgeKickMultiplier(match, side) {
  const state = surgeState(match, side);
  const chainBonus = state?.chainTimer > 0 && state.chain >= 3 ? 0.022 : 0;
  return (surgeIsActive(match, side) ? 1.075 : 1) + chainBonus;
}

export function addSurgeMomentum(match, side, amount, reason, x = null, y = null, show = true) {
  const state = surgeState(match, side);
  if (!state) return 0;
  const before = state.meter;
  state.meter = clamp(state.meter + amount, 0, 100);
  state.lastGain = reason;
  const gained = Math.round(state.meter - before);
  if (show && gained >= 4 && x !== null && y !== null) {
    spawnEffect(match, 'savetext', x, y - 1.1, {
      text: `+${gained} SURGE`,
      color: side === 'home' ? '#f2c230' : '#9fd8d3',
      life: 0.72,
      size: 0.62,
    });
  }
  return state.meter;
}

export function notePossessionSurge(match, player, completedPass, priorPass = null) {
  if (!match.surge) return;
  const priorPasser = priorPass ? match.players.find((candidate) => candidate.id === priorPass.passerId) : null;
  if (priorPasser && priorPasser.team !== player.team) {
    const broken = surgeState(match, priorPasser.team);
    if (broken) {
      broken.chain = 0;
      broken.chainTimer = 0;
      broken.links = [];
    }
  }

  if (!completedPass) return;
  const passer = match.players.find((candidate) => candidate.id === completedPass.passerId);
  if (!passer || passer.team !== player.team) return;
  const state = surgeState(match, player.team);
  if (!state) return;
  state.chain += 1;
  state.chainTimer = 5.2;
  if (player.team === 'home' && state.chain >= 4) awardFeat(match, 'chain-lightning');
  state.links = [
    ...(state.links ?? []),
    {
      x1: completedPass.x1 ?? passer.x,
      y1: completedPass.y1 ?? passer.y,
      x2: player.x,
      y2: player.y,
      type: completedPass.type,
      chain: state.chain,
      age: 0,
      ttl: 5.2,
    },
  ].slice(-5);
  const base = completedPass.type === 'through' ? 14 : completedPass.type === 'cross' ? 12 : 9;
  const chainBonus = Math.min(6, Math.max(0, state.chain - 1) * 2);
  addSurgeMomentum(match, player.team, base + chainBonus, `${completedPass.type} chain x${state.chain}`, player.x, player.y, player.team === 'home');
}

export function noteSurgeTackle(match, tackler) {
  addSurgeMomentum(match, tackler.team, 16, 'clean tackle', tackler.x, tackler.y, tackler.team === 'home');
}

export function noteSurgeSave(match, keeper) {
  addSurgeMomentum(match, keeper.team, 14, 'keeper save', keeper.x, keeper.y, keeper.team === 'home');
}

export function noteSurgeGoal(match, side) {
  const state = surgeState(match, side);
  addSurgeMomentum(match, side, 18, 'goal ripple', match.ball.x, match.ball.y, side === 'home');
  if (side === 'home' && state?.active > 0) {
    const counters = match.season?.progression?.counters;
    if (counters) counters.surgeGoals = (counters.surgeGoals ?? 0) + 1;
    awardFeat(match, 'surge-goal');
  }
}

export function tryActivateSurge(match, side = 'home') {
  const state = surgeState(match, side);
  if (!state || state.active > 0 || state.cooldown > 0) return false;
  if (state.meter < 70) {
    if (side === 'home') {
      pushEvent(match, `Surge only ${Math.round(state.meter)}% — complete passes or win clean tackles`, 'info', 2.8);
    }
    return false;
  }

  state.active = 4.8;
  state.cooldown = 8.5;
  state.meter = 24;
  state.chain = 0;
  state.chainTimer = 0;
  state.links = [];
  state.activations += 1;
  if (side === 'home') {
    const counters = match.season?.progression?.counters;
    if (counters) counters.surgeActivations = (counters.surgeActivations ?? 0) + 1;
    awardFeat(match, 'surge-caller');
  }
  const team = match.teams[side];
  pushEvent(match, `${team.club.short} spend the monsoon surge — speed, traction and shot heat up`, 'feat', 4.6);
  for (const player of team.players) {
    if (!player.active || player.redCard) continue;
    burst(match, player.x, player.y, team.club.colors.primary, 5, 4.5, 0.55);
  }
  spawnEffect(match, 'savetext', match.ball.x, match.ball.y - 1.4, {
    text: 'MONSOON SURGE',
    color: '#f6d56a',
    life: 1.1,
    size: 1.25,
  });
  match.weather.lightning = Math.max(match.weather.lightning, 0.18);
  match.soundQueue.push({ name: 'splash', intensity: 1.25 });
  return true;
}

export function updateSurge(match, dt) {
  if (!match.surge) return;
  for (const side of ['home', 'away']) {
    const state = surgeState(match, side);
    if (!state) continue;
    state.cooldown = Math.max(0, state.cooldown - dt);
    if (state.active > 0) {
      state.active = Math.max(0, state.active - dt);
    } else {
      state.meter = clamp(state.meter - dt * 0.32, 0, 100);
    }
    if (state.chainTimer > 0) {
      state.chainTimer = Math.max(0, state.chainTimer - dt);
      if (state.chainTimer === 0) state.chain = 0;
    }
    for (const link of state.links ?? []) link.age += dt;
    state.links = (state.links ?? []).filter((link) => link.age < link.ttl);
  }
}
