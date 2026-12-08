import { arrangeAttractAttack, createMatch, createNextFixture, createSeason, exposeDebug, updateMatch } from './simulation.js';
import { renderGame } from './render/scene.js';
import { hitTestClubhouse } from './render/screens.js';
import { InputController } from './input.js';
import { Soundboard } from './audio.js';
import { setTactic } from './actions.js';
import { noteHalftimeTactic, noteTacticUsed } from './progression.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const input = new InputController(canvas);
const sound = new Soundboard();
const params = new URLSearchParams(window.location.search);

const ui = {
  selectedClubIndex: Number.parseInt(params.get('club') ?? '0', 10) || 0,
  selectedTacticIndex: 1,
  clubhouseOpen: false,
};

function opponentForSeason(season) {
  return season.opponents[Math.min(season.fixtureIndex, season.opponents.length - 1)];
}

function newSeasonMatch() {
  const season = createSeason(ui.selectedClubIndex);
  const match = createMatch(ui.selectedClubIndex, opponentForSeason(season), season, 12071620 + ui.selectedClubIndex * 911);
  match.teams.home.tacticIndex = ui.selectedTacticIndex;
  match.userActive = true;
  match.attract = false;
  return match;
}

let match = createMatch(ui.selectedClubIndex, 1, createSeason(ui.selectedClubIndex), 12071620);
arrangeAttractAttack(match);

const shotMode = params.get('shot');
if (shotMode) {
  const { applyShotScenario } = await import('./shots.js');
  const shotUi = applyShotScenario(match, shotMode);
  ui.clubhouseOpen = shotUi.clubhouseOpen;
  ui.selectedTacticIndex = match.teams.home.tacticIndex;
  match.userActive = true;
}

function beginInteractiveMatch() {
  match = newSeasonMatch();
  ui.clubhouseOpen = false;
}

function processGlobalInput() {
  if (input.anyActivity) sound.unlock();

  if (input.mouse.clicked && ui.clubhouseOpen) {
    const hit = hitTestClubhouse(input.mouse.x, input.mouse.y);
    if (hit?.type === 'club') {
      ui.selectedClubIndex = hit.index;
    } else if (hit?.type === 'tactic') {
      ui.selectedTacticIndex = hit.index;
      if (match.teams?.home) match.teams.home.tacticIndex = hit.index;
    } else if (hit?.type === 'start') {
      beginInteractiveMatch();
    } else if (hit?.type === 'close') {
      ui.clubhouseOpen = false;
    }
    input.mouse.clicked = false;
    return;
  }

  if (input.anyPressed('Escape')) {
    ui.clubhouseOpen = !ui.clubhouseOpen;
    return;
  }
  if (input.anyPressed('KeyM')) {
    const enabled = sound.toggle();
    match.events.push({ text: enabled ? 'Sound on — rain, crowd and whistle' : 'Sound muted', tone: 'info', ttl: 2.5, age: 0 });
  }

  if (match.phase === 'halftime') {
    for (let index = 0; index < 3; index++) {
      if (input.anyPressed(`Digit${index + 1}`) && setTactic(match, 'home', index)) {
        noteTacticUsed(match, 'home', index);
        noteHalftimeTactic(match, 'home');
        ui.selectedTacticIndex = index;
      }
    }
  }

  if (!shotMode && match.attract && input.anyActivity && !input.anyPressed('Escape')) {
    beginInteractiveMatch();
    input.mouse.clicked = false;
    input.mouse.rightClicked = false;
    return;
  }

  if (input.anyPressed('Enter')) {
    if (ui.clubhouseOpen) {
      beginInteractiveMatch();
    } else if (match.phase === 'fulltime') {
      if (match.season.complete) {
        beginInteractiveMatch();
      } else {
        match = createNextFixture(match);
        match.teams.home.tacticIndex = ui.selectedTacticIndex;
        match.userActive = true;
      }
    }
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.08, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  processGlobalInput();
  if (!ui.clubhouseOpen || shotMode) {
    updateMatch(match, input, dt);
    match.userActive = match.userActive || (!match.attract && input.anyActivity);
  }
  for (const cue of match.soundQueue.splice(0)) sound.play(cue.name, cue.intensity);
  renderGame(ctx, match, ui);
  window.__MONSOON_DEBUG = exposeDebug(match);
  input.endFrame();
  requestAnimationFrame(frame);
}

canvas.focus();
requestAnimationFrame(frame);
