import { CLUBS, MATCH, ROLE_BASE, WORLD } from './config.js';
import { absoluteX, clamp } from './math.js';
import { speedMultiplierFor, traitsForPlayer } from './traits.js';

function formationSpot(direction, role, laneIndex) {
  const roleInfo = ROLE_BASE[role];
  const lane = roleInfo.lanes[laneIndex % roleInfo.lanes.length];
  return {
    x: absoluteX(roleInfo.u, direction, WORLD.width),
    y: lane * WORLD.height,
  };
}

export function createTeamState(clubIndex, side, tacticIndex = 1) {
  const club = CLUBS[clubIndex];
  const direction = side === 'home' ? 1 : -1;
  const roleCounts = { GK: 0, DF: 0, MF: 0, FW: 0 };
  const players = club.squad.map(([name, number, role], squadIndex) => {
    const laneIndex = roleCounts[role]++;
    const spot = formationSpot(direction, role, laneIndex);
    const traits = traitsForPlayer(role, number, clubIndex, squadIndex);
    const speedBias = (club.stats.pace / 78) * speedMultiplierFor({ role, traits });
    return {
      id: `${side}-${squadIndex}`,
      team: side,
      clubIndex,
      squadIndex,
      name,
      number,
      role,
      traits,
      laneIndex,
      x: spot.x,
      y: spot.y,
      vx: 0,
      vy: 0,
      dirX: direction,
      dirY: 0,
      homeX: spot.x,
      homeY: spot.y,
      radius: role === 'GK' ? 1.08 : 0.98,
      baseSpeed: ROLE_BASE[role].speed * speedBias,
      stamina: 94 + (squadIndex % 3) * 2,
      yellowCards: 0,
      redCard: false,
      active: true,
      selected: false,
      controlled: false,
      tackleTimer: 0,
      tackleCooldown: 0,
      slipTimer: 0,
      slipCooldown: 0,
      foulCooldown: 0,
      passCooldown: 0,
      aiWait: 0,
      slideX: 0,
      slideY: 0,
      diveTimer: 0,
      diveDirection: 1,
      isSubstitute: false,
      touches: 0,
    };
  });

  return {
    side,
    club,
    clubIndex,
    attackDirection: direction,
    tacticIndex,
    players,
    bench: club.bench.map(([name, number, role], index) => ({ name, number, role, index })),
    substitutionsLeft: MATCH.maxSubstitutions,
    keeperRushTimer: 0,
    aiDecisionTimer: 0,
  };
}

export function resetTeamShape(team) {
  for (const player of team.players) {
    if (!player.active) continue;
    const spot = formationSpot(team.attackDirection, player.role, player.laneIndex);
    player.x = spot.x;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.homeX = spot.x;
    player.homeY = spot.y;
    player.dirX = team.attackDirection;
    player.dirY = 0;
    player.tackleTimer = 0;
    player.tackleCooldown = 0;
  }
}

export function activePlayers(team) {
  return team.players.filter((player) => player.active && !player.redCard);
}

export function goalkeeper(team) {
  return team.players.find((player) => player.role === 'GK' && player.active && !player.redCard);
}

export function makeSubstitution(team, match, options = {}) {
  if (team.substitutionsLeft <= 0 || team.bench.length === 0) return null;
  const candidates = team.players
    .filter((player) => player.role !== 'GK' && player.active && !player.redCard)
    .sort((a, b) => a.stamina - b.stamina);
  const outgoing = candidates[0];
  if (!outgoing || (!options.force && outgoing.stamina > 72)) return null;

  let benchIndex = team.bench.findIndex((player) => player.role === outgoing.role);
  if (benchIndex < 0) benchIndex = 0;
  const incoming = team.bench.splice(benchIndex, 1)[0];
  team.substitutionsLeft -= 1;
  outgoing.active = false;
  outgoing.controlled = false;
  outgoing.selected = false;
  const reserveIndex = 7 + incoming.index;
  const traits = traitsForPlayer(incoming.role, incoming.number, team.clubIndex, reserveIndex);
  const speedBias = (team.club.stats.pace / 78) * speedMultiplierFor({ role: incoming.role, traits });
  const substitute = {
    ...outgoing,
    id: `${team.side}-sub-${incoming.index}`,
    squadIndex: reserveIndex,
    name: incoming.name,
    number: incoming.number,
    role: incoming.role,
    traits,
    laneIndex: outgoing.laneIndex,
    baseSpeed: ROLE_BASE[incoming.role].speed * speedBias,
    stamina: options.force ? 96 : 98,
    active: true,
    isSubstitute: true,
    controlled: false,
    selected: false,
    tackleTimer: 0,
    tackleCooldown: 0,
    x: outgoing.x,
    y: outgoing.y,
    vx: 0,
    vy: 0,
  };
  if (match.selectedId === outgoing.id) {
    substitute.selected = true;
    substitute.controlled = true;
    match.selectedId = substitute.id;
  }
  team.players.push(substitute);
  match.players.push(substitute);
  return { outgoing, incoming: substitute };
}

export function playerOpenness(player, opponents, ball) {
  let nearest = 99;
  for (const opponent of opponents) {
    if (!opponent.active || opponent.redCard) continue;
    nearest = Math.min(nearest, Math.hypot(player.x - opponent.x, player.y - opponent.y));
  }
  const forward = ball ? Math.abs(player.x - ball.x) * 0.02 : 0;
  return clamp(nearest / 10 + forward, 0, 1.6);
}
