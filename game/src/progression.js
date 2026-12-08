import { formatClock } from './math.js';
import { pushEvent, spawnEffect } from './events.js';

export const FEATS = Object.freeze([
  { id: 'first-touch', name: 'First Rain Touch', detail: 'Take possession with your club.' },
  { id: 'ten-passes', name: 'Ten Pass Rhythm', detail: 'Complete ten passes across the season.' },
  { id: 'canal-thread', name: 'Canal Thread', detail: 'Complete a through ball to its runner.' },
  { id: 'wide-arc', name: 'Wide Monsoon Arc', detail: 'Complete a cross into the box.' },
  { id: 'first-goal', name: 'Net Rippler', detail: 'Score a goal in the rain.' },
  { id: 'double-deluge', name: 'Double Deluge', detail: 'Score twice in one match.' },
  { id: 'late-lightning', name: 'Late Lightning', detail: 'Score after the seventh minute.' },
  { id: 'long-splash', name: 'Long Splash Shot', detail: 'Score from twenty-six metres or more.' },
  { id: 'equalizer', name: 'Equalizer in the Mud', detail: 'Score while trailing.' },
  { id: 'clean-strip', name: 'Clean Strip', detail: 'Win the ball with a clean slide.' },
  { id: 'five-dry-tackles', name: 'Five Dry Tackles', detail: 'Win five clean tackles across the season.' },
  { id: 'gloves-rain', name: 'Gloves in the Rain', detail: 'Make two goalkeeper saves.' },
  { id: 'keeper-rush-call', name: 'Keeper Rush Call', detail: 'Send your keeper to close the lane.' },
  { id: 'shape-council', name: 'Shape Council', detail: 'Use all three tactical presets in one match.' },
  { id: 'sprint-torrent', name: 'Sprint Torrent', detail: 'Sprint for eight seconds across the season.' },
  { id: 'surge-caller', name: 'Surge Caller', detail: 'Spend a full monsoon surge at the right moment.' },
  { id: 'chain-lightning', name: 'Chain Lightning', detail: 'Complete a four-pass monsoon chain.' },
  { id: 'press-breaker', name: 'Press Breaker', detail: 'Complete a pass while the rival presses high.' },
  { id: 'mud-wall', name: 'Mud Wall', detail: 'Block a shot with a community-pitch defender.' },
  { id: 'wet-cushion', name: 'Wet Cushion', detail: 'Control three fast passes cleanly in the rain.' },
  { id: 'surge-goal', name: 'Floodlight Surge Goal', detail: 'Score while monsoon surge is active.' },
  { id: 'hydroplane-recovery', name: 'Hydroplane Recovery', detail: 'Regain the ball shortly after a hydroplane.' },
  { id: 'fresh-legs', name: 'Fresh Legs', detail: 'Bring on a rain reserve.' },
  { id: 'dry-first-half', name: 'Dry First Half', detail: 'Reach half-time without conceding a foul.' },
  { id: 'lane-discipline', name: 'Lane Discipline', detail: 'Complete three onside through balls.' },
  { id: 'quick-restart', name: 'Quick Restart', detail: 'Complete a pass immediately after a whistle restart.' },
  { id: 'dead-ball-call', name: 'Dead-ball Call', detail: 'Win a direct free kick or penalty in the rain.' },
  { id: 'penalty-ice', name: 'Penalty Ice', detail: 'Score from the monsoon penalty spot.' },
  { id: 'wall-curler', name: 'Wall Curler', detail: 'Score a direct free kick over the wet wall.' },
  { id: 'set-piece-double', name: 'Dead-ball Double', detail: 'Score twice from set pieces across the season.' },
  { id: 'wall-pass', name: 'One-two Wall', detail: 'Complete a called one-two return pass.' },
  { id: 'step-over', name: 'Step-over Spray', detail: 'Beat a defender with the wet-boot feint.' },
  { id: 'overlap-runner', name: 'Overlap Runner', detail: 'Finish an overlap call by passing to the runner.' },
  { id: 'trap-sprung', name: 'Trap Sprung', detail: 'Win possession while the pressure trap is active.' },
  { id: 'high-line-whistle', name: 'High-line Whistle', detail: 'Catch a runner offside after stepping the line up.' },
  { id: 'super-sub', name: 'Super-sub Splash', detail: 'Score with any rain reserve off the bench.' },
  { id: 'interval-answers', name: 'Interval Answers', detail: 'Change shape during the half-time monsoon interval.' },
  { id: 'command-summit', name: 'Command Summit', detail: 'Use five different team commands in one match.' },
  { id: 'monsoon-win', name: 'Monsoon Win', detail: 'Win a compressed match.' },
  { id: 'comeback-cup', name: 'Comeback Cup', detail: 'Win after trailing in the match.' },
  { id: 'table-topper', name: 'Table Topper', detail: 'Finish a fixture on top of the four-club table.' },
  { id: 'rain-jug', name: 'Rain Jug Lifted', detail: 'Finish the six-fixture season as champion.' },
]);

const FEAT_LOOKUP = new Map(FEATS.map((feat) => [feat.id, feat]));

export function createSeasonProgression() {
  return {
    feats: {},
    unlocked: [],
    counters: {
      passesCompleted: 0,
      throughCompleted: 0,
      crossesCompleted: 0,
      onsideThroughCompleted: 0,
      goals: 0,
      cleanTackles: 0,
      saves: 0,
      sprintSeconds: 0,
      substitutions: 0,
      keeperRushes: 0,
      quickRestartPasses: 0,
      surgeActivations: 0,
      surgeGoals: 0,
      cushionedReceptions: 0,
      shotBlocks: 0,
      setPieceGoals: 0,
    },
  };
}

export function createMatchProgression() {
  return {
    tacticsUsed: new Set(),
    teamMovesUsed: new Set(),
    homeGoals: 0,
    wasTrailing: false,
    trailedAtAnyPoint: false,
    hydroplaneWatch: null,
    restartWindow: 0,
  };
}

export function featInfo(id) {
  return FEAT_LOOKUP.get(id) ?? FEATS[0];
}

export function featCount(season) {
  return season?.progression?.unlocked.length ?? 0;
}

export function awardFeat(match, id) {
  const progression = match.season?.progression;
  if (!progression || progression.feats[id]) return false;
  const feat = featInfo(id);
  progression.feats[id] = {
    fixtureIndex: match.season.fixtureIndex,
    clock: formatClock(match.clock),
  };
  progression.unlocked.push(id);
  match.featFlash = { id, age: 0, ttl: 2.4, title: feat.name };
  pushEvent(match, `FEAT ${progression.unlocked.length}/${FEATS.length} — ${feat.name}`, 'feat', 5.6);
  spawnEffect(match, 'savetext', match.ball.x, match.ball.y, { text: 'FEAT UNLOCKED', color: '#f2c230', life: 1.15, size: 0.86 });
  match.soundQueue.push({ name: 'card', intensity: 0.75 });
  return true;
}

function bumpCounter(match, key, amount = 1) {
  const counters = match.season?.progression?.counters;
  if (!counters) return 0;
  counters[key] = (counters[key] ?? 0) + amount;
  return counters[key];
}

export function noteUserPossession(match, player) {
  if (player.team !== 'home') return;
  awardFeat(match, 'first-touch');
  const watch = match.progress?.hydroplaneWatch;
  if (watch?.playerId === player.id && watch.time > 0) {
    awardFeat(match, 'hydroplane-recovery');
    match.progress.hydroplaneWatch = null;
  }
}

export function noteCompletedPass(match, receiver, pass) {
  if (receiver.team !== 'home' || !pass) return;
  const passes = bumpCounter(match, 'passesCompleted');
  if (passes >= 10) awardFeat(match, 'ten-passes');
  if (match.teams?.away?.tacticIndex === 0) awardFeat(match, 'press-breaker');
  if (pass.type === 'through') {
    bumpCounter(match, 'throughCompleted');
    awardFeat(match, 'canal-thread');
    if (!pass.offside) {
      const onside = bumpCounter(match, 'onsideThroughCompleted');
      if (onside >= 3) awardFeat(match, 'lane-discipline');
    }
  }
  if (pass.type === 'cross') {
    bumpCounter(match, 'crossesCompleted');
    awardFeat(match, 'wide-arc');
  }
  if ((match.progress?.restartWindow ?? 0) > 0) {
    bumpCounter(match, 'quickRestartPasses');
    awardFeat(match, 'quick-restart');
  }
}

export function noteGoalScored(match, scorer, kickMeta, wasTrailing) {
  if (scorer?.team !== 'home') return;
  bumpCounter(match, 'goals');
  match.progress.homeGoals += 1;
  awardFeat(match, 'first-goal');
  if (scorer.isSubstitute) awardFeat(match, 'super-sub');
  if (match.progress.homeGoals >= 2) awardFeat(match, 'double-deluge');
  if (match.clock >= 420) awardFeat(match, 'late-lightning');
  if ((kickMeta?.distanceToGoal ?? 0) >= 26) awardFeat(match, 'long-splash');
  if (kickMeta?.setPieceType === 'penalty') awardFeat(match, 'penalty-ice');
  if (kickMeta?.setPieceType === 'free-kick') awardFeat(match, 'wall-curler');
  if (kickMeta?.setPieceType) {
    const count = bumpCounter(match, 'setPieceGoals');
    if (count >= 2) awardFeat(match, 'set-piece-double');
  }
  if (wasTrailing) awardFeat(match, 'equalizer');
}

export function noteOpponentGoal(match) {
  if (!match.progress) return;
  if (match.score.away > match.score.home) match.progress.trailedAtAnyPoint = true;
}

export function noteCleanTackle(match, tackler) {
  if (tackler.team !== 'home') return;
  const count = bumpCounter(match, 'cleanTackles');
  awardFeat(match, 'clean-strip');
  if (count >= 5) awardFeat(match, 'five-dry-tackles');
}

export function noteSave(match, keeper) {
  if (keeper.team !== 'home') return;
  const count = bumpCounter(match, 'saves');
  if (count >= 2) awardFeat(match, 'gloves-rain');
}

export function noteShotBlock(match, defender) {
  if (defender.team !== 'home') return;
  bumpCounter(match, 'shotBlocks');
  awardFeat(match, 'mud-wall');
}

export function noteCushionedReception(match, player) {
  if (player.team !== 'home') return;
  const count = bumpCounter(match, 'cushionedReceptions');
  if (count >= 3) awardFeat(match, 'wet-cushion');
}

export function noteKeeperRush(match, side) {
  if (side !== 'home') return;
  bumpCounter(match, 'keeperRushes');
  awardFeat(match, 'keeper-rush-call');
}

export function noteTacticUsed(match, side, tacticIndex) {
  if (side !== 'home' || !match.progress) return;
  match.progress.tacticsUsed.add(tacticIndex);
  if (match.progress.tacticsUsed.size >= 3) awardFeat(match, 'shape-council');
}

export function noteHalftimeTactic(match, side) {
  if (side === 'home') awardFeat(match, 'interval-answers');
}

export function noteSprint(match, dt) {
  const total = bumpCounter(match, 'sprintSeconds', dt);
  if (total >= 8) awardFeat(match, 'sprint-torrent');
}

export function noteHydroplane(match, player) {
  if (!match.progress || player.team !== 'home') return;
  match.progress.hydroplaneWatch = { playerId: player.id, time: 4.2 };
}

export function noteSubstitution(match, side) {
  if (side !== 'home') return;
  bumpCounter(match, 'substitutions');
  awardFeat(match, 'fresh-legs');
}

export function noteHalftimeBreak(match) {
  if (match.stats.home.fouls === 0) awardFeat(match, 'dry-first-half');
}

export function noteRestartApplied(match) {
  if (match.progress) match.progress.restartWindow = 2.4;
}

export function updateProgressionTimers(match, dt) {
  if (!match.progress) return;
  if (match.progress.restartWindow > 0) match.progress.restartWindow = Math.max(0, match.progress.restartWindow - dt);
  if (match.progress.hydroplaneWatch) {
    match.progress.hydroplaneWatch.time -= dt;
    if (match.progress.hydroplaneWatch.time <= 0) match.progress.hydroplaneWatch = null;
  }
  if (match.featFlash) {
    match.featFlash.age += dt;
    if (match.featFlash.age > match.featFlash.ttl) match.featFlash = null;
  }
}

export function evaluateFulltimeFeats(match, result) {
  if (result === 'WIN') {
    awardFeat(match, 'monsoon-win');
    if (match.progress?.trailedAtAnyPoint) awardFeat(match, 'comeback-cup');
  }
  const rows = [...match.season.table].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga));
  if (rows[0]?.clubIndex === match.season.userClubIndex) awardFeat(match, 'table-topper');
  if (match.season.complete && match.season.championIndex === match.season.userClubIndex) awardFeat(match, 'rain-jug');
}

export function latestUnlockedFeats(season, count = 4) {
  return (season?.progression?.unlocked ?? []).slice(-count).map((id) => featInfo(id));
}
