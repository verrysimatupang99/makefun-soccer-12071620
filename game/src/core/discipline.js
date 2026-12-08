import { MATCH, TACTICS } from '../config.js';
import { clamp, normalize } from '../math.js';
import { attackingGoalX, ballOwner, teamOf } from '../actions.js';
import { activePlayers } from '../teams.js';
import { foulRiskAdjustmentFor, tackleReachBonusFor } from '../traits.js';
import { noteCleanTackle } from '../progression.js';
import { noteSurgeTackle } from '../surge.js';
import { burst, pushEvent, spawnEffect } from '../events.js';
import { takePossession } from './possession.js';
import { foulWinsPenalty } from './setPieces.js';
import { noteOffsideTrapSuccess } from './teamMoves.js';

export function resolveTackles(match) {
  const owner = ballOwner(match);
  if (!owner) return;
  for (const tackler of match.players) {
    if (!tackler.active || tackler.redCard || tackler.team === owner.team || tackler.tackleTimer <= 0) continue;
    const dist = Math.hypot(tackler.x - owner.x, tackler.y - owner.y);
    if (dist > 1.75 + tackleReachBonusFor(tackler)) continue;
    const approach = normalize(owner.x - tackler.x, owner.y - tackler.y);
    const frontness = approach.x * tackler.slideX + approach.y * tackler.slideY;
    const tacticRisk = TACTICS[teamOf(match, tackler.team).tacticIndex].risk;
    const foulChance = clamp(
      0.2 + (1 - frontness) * 0.25 + tacticRisk * 0.2 + foulRiskAdjustmentFor(tackler) + (owner.role === 'GK' ? 0.18 : 0),
      0.08,
      0.78,
    );
    tackler.tackleTimer = 0;
    if (match.rng() < foulChance) {
      callFoul(match, tackler, owner);
    } else {
      takePossession(match, tackler);
      noteCleanTackle(match, tackler);
      noteSurgeTackle(match, tackler);
      pushEvent(match, `${tackler.name} wins a clean wet-pitch strip`, 'tackle');
      burst(match, owner.x, owner.y, '#b8eee5', 9, 4.2, 0.5);
    }
    return;
  }
}

export function callFoul(match, tackler, victim) {
  match.stats[tackler.team].fouls += 1;
  const severe = victim.role === 'FW' && Math.abs(victim.x - attackingGoalX(teamOf(match, victim.team))) < 20;
  const cardRoll = match.rng();
  let cardText = '';
  if (severe || cardRoll < 0.48) {
    tackler.yellowCards += 1;
    match.stats[tackler.team].yellow += 1;
    cardText = ` — yellow for ${tackler.name}`;
    spawnEffect(match, 'card', tackler.x, tackler.y - 1.4, { color: '#f4c22e', life: 1.2, size: 1.2 });
    match.soundQueue.push({ name: 'card', intensity: 1 });
    if (tackler.yellowCards >= 2 || severe) {
      tackler.redCard = true;
      tackler.active = false;
      match.stats[tackler.team].red += 1;
      cardText = ` — RED, ${tackler.name} leaves the pitch`;
      spawnEffect(match, 'card', tackler.x, tackler.y - 1.4, { color: '#e4382e', life: 1.4, size: 1.35 });
    }
  }
  pushEvent(match, `Foul: ${tackler.name} catches ${victim.name}${cardText}`, 'foul', 5.2);
  match.soundQueue.push({ name: 'whistle', intensity: 1 });
  match.phase = 'foul';
  match.phaseTime = 0;
  const penalty = foulWinsPenalty(match, victim);
  match.restart = { type: penalty ? 'penalty' : 'free-kick', x: victim.x, y: victim.y, team: victim.team, playerId: victim.id };
  match.stats[victim.team].setPieces = (match.stats[victim.team].setPieces ?? 0) + 1;
  if (penalty) match.stats[victim.team].penalties = (match.stats[victim.team].penalties ?? 0) + 1;
  match.banner = {
    title: penalty ? 'PENALTY IN THE RAIN' : 'FREE KICK IN THE RAIN',
    subtitle: penalty ? 'Box foul — one taker, one keeper, everybody outside' : 'Direct dead ball — the wall forms in the spray',
    color: penalty ? '#ffdf68' : '#f2c230',
    age: 0,
    ttl: MATCH.foulPause,
  };
}

export function callOffside(match, receiver) {
  pushEvent(match, `Offside-light: ${receiver.name} started beyond the rain line`, 'foul', 5.2);
  match.soundQueue.push({ name: 'whistle', intensity: 1 });
  match.phase = 'foul';
  match.phaseTime = 0;
  const defenseSide = receiver.team === 'home' ? 'away' : 'home';
  noteOffsideTrapSuccess(match, defenseSide);
  const defender = activePlayers(teamOf(match, defenseSide)).sort((a, b) => Math.hypot(a.x - receiver.x, a.y - receiver.y) - Math.hypot(b.x - receiver.x, b.y - receiver.y))[0];
  match.restart = { type: 'offside', x: receiver.x, y: receiver.y, team: defenseSide, playerId: defender?.id };
  match.banner = { title: 'OFFSIDE LIGHT', subtitle: 'Simplified lane whistle — restart with the defense', color: '#e97642', age: 0, ttl: MATCH.foulPause };
}
