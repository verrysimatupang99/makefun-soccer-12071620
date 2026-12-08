import { CLUBS, MATCH } from '../config.js';
import { formatClock } from '../math.js';
import { teamOf } from '../actions.js';
import { makeSubstitution } from '../teams.js';
import { evaluateFulltimeFeats, noteHalftimeBreak, noteSubstitution } from '../progression.js';
import { pushEvent } from '../events.js';
import { createMatch, resetForKickoff } from './matchFactory.js';
import { applyRestart } from './restarts.js';

function beginSecondHalf(match) {
  for (const side of ['home', 'away']) {
    const team = teamOf(match, side);
    team.attackDirection *= -1;
    team.keeperRushTimer = 0;
  }
  const kickoffSide = match.initialKickoffTeam === 'home' ? 'away' : 'home';
  resetForKickoff(match, kickoffSide);
  match.phase = 'live';
  match.phaseTime = 0;
  match.banner = null;
  match.camera.zoom = 1;
  match.camera.centerX = 52.5;
  match.camera.centerY = 34;
  const homeDirection = match.teams.home.attackDirection === 1 ? 'right' : 'left';
  pushEvent(match, `Second half — ${match.teams.home.club.short} attack ${homeDirection}, ${match.weather.frontShort} intensifies`, 'hydration', 4.5);
  match.soundQueue.push({ name: 'whistle', intensity: 0.8 });
}

export function updateClockAndPauses(match, dt) {
  if (match.phase === 'live') {
    match.clock += dt * MATCH.clockScale;
    if (!match.halftimeDone && match.clock >= MATCH.halftimeSecond) {
      match.halftimeDone = true;
      match.half = 2;
      match.phase = 'halftime';
      match.phaseTime = 0;
      const changes = [];
      for (const side of ['home', 'away']) {
        const substitution = makeSubstitution(teamOf(match, side), match);
        if (substitution) {
          changes.push(`${substitution.incoming.name} freshens ${teamOf(match, side).club.short}`);
          noteSubstitution(match, side);
        }
        for (const player of teamOf(match, side).players) {
          if (player.active && !player.redCard) player.stamina = Math.min(100, player.stamina + 11);
        }
      }
      match.halftimeSnapshot = {
        score: { ...match.score },
        stats: { home: { ...match.stats.home }, away: { ...match.stats.away } },
        tacticIndex: match.teams.home.tacticIndex,
      };
      match.weather.base = Math.min(1.55, match.weather.base + 0.1);
      noteHalftimeBreak(match);
      pushEvent(match, changes.length ? `Half-time monsoon interval — ${changes.join(' · ')}` : 'Half-time monsoon interval — both squads wave off changes', 'hydration', 5);
      match.banner = { title: 'HALF TIME — MONSOON INTERVAL', subtitle: 'Sides switch after the whistle · press 1/2/3 to adjust shape', color: '#82ddd2', age: 0, ttl: MATCH.halftimePause };
      match.soundQueue.push({ name: 'whistle', intensity: 1 });
    } else if (match.clock >= MATCH.virtualSeconds) {
      finishMatch(match);
    }
    return;
  }

  match.phaseTime += dt;
  if (match.banner) match.banner.age += dt;
  if (match.phase === 'goal' && match.phaseTime >= MATCH.goalPause) {
    resetForKickoff(match, match.kickoffTeam);
    match.phase = 'live';
    match.phaseTime = 0;
    match.banner = null;
    pushEvent(match, 'Instant restart after the goal', 'info', 2.5);
  } else if (match.phase === 'foul' && match.phaseTime >= MATCH.foulPause) {
    applyRestart(match);
    match.phase = 'live';
    match.phaseTime = 0;
    match.banner = null;
  } else if (match.phase === 'halftime' && match.phaseTime >= MATCH.halftimePause) {
    beginSecondHalf(match);
  }
}

function simulateOtherFixture(match) {
  const playing = new Set([match.userClubIndex, match.opponentClubIndex]);
  const others = CLUBS.map((_, index) => index).filter((index) => !playing.has(index));
  if (others.length !== 2) return;
  const [a, b] = others;
  const goalsA = Math.floor(match.rng() * 3.2);
  const goalsB = Math.floor(match.rng() * 3.2);
  const rowA = match.season.table[a];
  const rowB = match.season.table[b];
  rowA.gf += goalsA;
  rowA.ga += goalsB;
  rowB.gf += goalsB;
  rowB.ga += goalsA;
  if (goalsA > goalsB) {
    rowA.points += 3;
    rowA.wins += 1;
    rowB.losses += 1;
  } else if (goalsB > goalsA) {
    rowB.points += 3;
    rowB.wins += 1;
    rowA.losses += 1;
  } else {
    rowA.points += 1;
    rowB.points += 1;
    rowA.draws += 1;
    rowB.draws += 1;
  }
}

export function finishMatch(match) {
  if (match.resultFinalized) return;
  match.clock = MATCH.virtualSeconds;
  match.phase = 'fulltime';
  match.phaseTime = 0;
  match.resultFinalized = true;
  const homeGoals = match.score.home;
  const awayGoals = match.score.away;
  const result = homeGoals > awayGoals ? 'WIN' : homeGoals < awayGoals ? 'LOSS' : 'DRAW';
  const userRow = match.season.table[match.userClubIndex];
  const opponentRow = match.season.table[match.opponentClubIndex];
  userRow.gf += homeGoals;
  userRow.ga += awayGoals;
  opponentRow.gf += awayGoals;
  opponentRow.ga += homeGoals;
  if (result === 'WIN') {
    userRow.points += 3;
    userRow.wins += 1;
    opponentRow.losses += 1;
  } else if (result === 'LOSS') {
    opponentRow.points += 3;
    opponentRow.wins += 1;
    userRow.losses += 1;
  } else {
    userRow.points += 1;
    opponentRow.points += 1;
    userRow.draws += 1;
    opponentRow.draws += 1;
  }
  simulateOtherFixture(match);
  if (match.season.fixtureIndex >= match.season.opponents.length - 1) {
    match.season.complete = true;
    const champion = [...match.season.table].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga))[0];
    match.season.championIndex = champion.clubIndex;
  }
  evaluateFulltimeFeats(match, result);
  match.banner = {
    title: `FULL TIME — ${result}`,
    subtitle: `${formatClock(match.clock)} final in the rain · season table updated`,
    color: result === 'WIN' ? '#f2c230' : result === 'DRAW' ? '#82ddd2' : '#e97642',
    age: 0,
    ttl: 99,
  };
  pushEvent(match, `Full time ${match.teams.home.club.short} ${homeGoals}-${awayGoals} ${match.teams.away.club.short} — ${result}`, 'result', 8);
  match.soundQueue.push({ name: 'whistle', intensity: 1 });
}

export function createNextFixture(match) {
  const season = match.season;
  season.fixtureIndex += 1;
  const opponentClubIndex = season.opponents[season.fixtureIndex] ?? season.opponents[season.opponents.length - 1];
  return createMatch(season.userClubIndex, opponentClubIndex, season, match.seed + season.fixtureIndex * 733);
}
