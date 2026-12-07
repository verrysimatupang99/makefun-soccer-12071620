export const PLAYER_TRAITS = Object.freeze([
  {
    id: 'flood-runner',
    name: 'Flood Runner',
    short: 'RUN',
    description: 'Keeps speed through standing water and slips less often.',
  },
  {
    id: 'splash-dribbler',
    name: 'Splash Dribbler',
    short: 'DRB',
    description: 'Soft first touch in puddles; hard to knock off balance.',
  },
  {
    id: 'first-time',
    name: 'First-time Passer',
    short: '1TM',
    description: 'Releases quicker, flatter passes before the press arrives.',
  },
  {
    id: 'lane-watcher',
    name: 'Lane Watcher',
    short: 'LANE',
    description: 'Times runs with a little extra offside-light margin.',
  },
  {
    id: 'high-cross',
    name: 'High Cross',
    short: 'X',
    description: 'Hang crosses over the keeper with extra lift and pace.',
  },
  {
    id: 'net-ripper',
    name: 'Net Ripper',
    short: 'RIP',
    description: 'Charged shots leave the boot hotter and rise harder.',
  },
  {
    id: 'mud-wall',
    name: 'Mud Wall',
    short: 'WALL',
    description: 'Wins tackles with body position and a lower foul risk.',
  },
  {
    id: 'pressure-eel',
    name: 'Pressure Eel',
    short: 'EEL',
    description: 'Slides a little farther in the press, trading control for reach.',
  },
  {
    id: 'iron-lungs',
    name: 'Iron Lungs',
    short: 'LUNG',
    description: 'Stamina drains slowly through the compressed eight minutes.',
  },
  {
    id: 'deep-cover',
    name: 'Deep Cover',
    short: 'COV',
    description: 'Recovers into defensive lanes faster when the block is beaten.',
  },
  {
    id: 'keeper-spring',
    name: 'Keeper Spring',
    short: 'GLOVE',
    description: 'A goalkeeper trait: quicker rush, stronger parry and catch chance.',
  },
  {
    id: 'quick-restarter',
    name: 'Quick Restarter',
    short: 'QR',
    description: 'Recycles dead-ball possession before the defense can reset.',
  },
]);

const TRAIT_LOOKUP = new Map(PLAYER_TRAITS.map((trait) => [trait.id, trait]));

const ROLE_POOLS = Object.freeze({
  GK: ['keeper-spring', 'quick-restarter', 'iron-lungs'],
  DF: ['mud-wall', 'deep-cover', 'pressure-eel'],
  MF: ['first-time', 'lane-watcher', 'flood-runner'],
  FW: ['net-ripper', 'splash-dribbler', 'high-cross'],
});

const SUPPORT_POOL = Object.freeze([
  'iron-lungs',
  'flood-runner',
  'lane-watcher',
  'pressure-eel',
  'quick-restarter',
  'splash-dribbler',
]);

export function traitInfo(id) {
  return TRAIT_LOOKUP.get(id) ?? PLAYER_TRAITS[0];
}

export function traitsForPlayer(role, number, clubIndex, squadIndex) {
  const rolePool = ROLE_POOLS[role] ?? ROLE_POOLS.MF;
  const primary = rolePool[(number + clubIndex) % rolePool.length];
  let secondary = SUPPORT_POOL[(number * 2 + clubIndex + squadIndex) % SUPPORT_POOL.length];
  if (secondary === primary) {
    secondary = SUPPORT_POOL[(number * 2 + clubIndex + squadIndex + 1) % SUPPORT_POOL.length];
  }
  return Object.freeze([primary, secondary]);
}

export function hasTrait(player, traitId) {
  return Boolean(player?.traits?.includes(traitId));
}

export function traitLabels(player) {
  return (player?.traits ?? []).map((id) => traitInfo(id).short);
}

export function traitNames(player) {
  return (player?.traits ?? []).map((id) => traitInfo(id).name);
}

export function speedMultiplierFor(player) {
  let multiplier = 1;
  if (hasTrait(player, 'flood-runner')) multiplier += 0.08;
  if (hasTrait(player, 'mud-wall')) multiplier -= 0.03;
  if (hasTrait(player, 'deep-cover')) multiplier += 0.02;
  if (hasTrait(player, 'keeper-spring') && player.role === 'GK') multiplier += 0.06;
  return multiplier;
}

export function staminaDrainMultiplierFor(player) {
  return hasTrait(player, 'iron-lungs') ? 0.72 : 1;
}

export function slipMultiplierFor(player) {
  let multiplier = 1;
  if (hasTrait(player, 'splash-dribbler')) multiplier *= 0.62;
  if (hasTrait(player, 'flood-runner')) multiplier *= 0.78;
  return multiplier;
}

export function passSpeedMultiplierFor(player, type) {
  let multiplier = 1;
  if (hasTrait(player, 'first-time')) multiplier += 0.1;
  if (hasTrait(player, 'quick-restarter')) multiplier += 0.04;
  if (type === 'cross' && hasTrait(player, 'high-cross')) multiplier += 0.12;
  return multiplier;
}

export function passLiftBonusFor(player, type) {
  return type === 'cross' && hasTrait(player, 'high-cross') ? 0.8 : 0;
}

export function passCooldownMultiplierFor(player) {
  let multiplier = 1;
  if (hasTrait(player, 'first-time')) multiplier *= 0.82;
  if (hasTrait(player, 'quick-restarter')) multiplier *= 0.9;
  return multiplier;
}

export function shotPowerMultiplierFor(player) {
  return hasTrait(player, 'net-ripper') ? 1.08 : 1;
}

export function shotLiftBonusFor(player) {
  return hasTrait(player, 'net-ripper') ? 0.55 : 0;
}

export function foulRiskAdjustmentFor(player) {
  let adjustment = 0;
  if (hasTrait(player, 'mud-wall')) adjustment -= 0.12;
  if (hasTrait(player, 'pressure-eel')) adjustment += 0.03;
  return adjustment;
}

export function tackleReachBonusFor(player) {
  return hasTrait(player, 'pressure-eel') ? 0.25 : 0;
}

export function keeperCatchBonusFor(player) {
  return hasTrait(player, 'keeper-spring') ? 0.1 : 0;
}

export function offsideGraceFor(player) {
  return hasTrait(player, 'lane-watcher') ? 0.025 : 0;
}

export function recoveryUrgencyBonusFor(player) {
  return hasTrait(player, 'deep-cover') ? 0.08 : 0;
}
