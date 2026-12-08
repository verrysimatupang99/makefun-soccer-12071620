import { TACTICS } from '../config.js';
import { setTactic } from '../actions.js';
import { pushEvent } from '../events.js';

export function counterHintFor(tacticIndex) {
  if (tacticIndex === 0) return 'counter: wide canal switches';
  if (tacticIndex === 1) return 'counter: press first touch';
  return 'counter: pull the block wide';
}

function desiredRivalShape(match) {
  const awayScore = match.score.away;
  const homeScore = match.score.home;
  const homeTactic = match.teams.home.tacticIndex;
  if (match.clock > 300 && awayScore < homeScore) return 0;
  if (match.clock > 300 && awayScore > homeScore) return 2;
  if (homeTactic === 0) return 1;
  if (homeTactic === 1) return 0;
  return 1;
}

export function updateTacticalBattle(match, dt) {
  const battle = match.tacticalBattle;
  if (!battle || match.phase !== 'live') return;
  battle.thinkTimer -= dt;
  if (battle.thinkTimer > 0) return;

  const away = match.teams.away;
  const desired = desiredRivalShape(match);
  battle.thinkTimer = 8 + match.rng() * 5;
  if (desired === away.tacticIndex) return;

  const from = TACTICS[away.tacticIndex];
  const to = TACTICS[desired];
  if (setTactic(match, 'away', desired)) {
    battle.awayShifts += 1;
    battle.lastHint = counterHintFor(desired);
    pushEvent(
      match,
      `${away.club.short} reshape ${from.short} → ${to.short} · ${counterHintFor(desired)}`,
      'tactic',
      4.8,
    );
  }
}
