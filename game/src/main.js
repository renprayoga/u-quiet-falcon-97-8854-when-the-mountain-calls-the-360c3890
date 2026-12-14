// Boot and the one loop: input is read every keypress, one key is one turn, and the
// renderer paints what is there. The game moves between three screens: title, play
// and run over (won or dead). Death ends the run; N starts a new seed.
//
// ?seed=N fixes the pass, the quest and the clue. ?shot=start|play|return|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { createRandom } from './random.js';
import { act, createWorld, stepMove } from './world.js';
import {
  ACTION_BRIBE,
  ACTION_CONFIRM,
  ACTION_INTERACT,
  ACTION_LURE,
  ACTION_NEW,
  ACTION_POTION,
  ACTION_RATION,
  ACTION_TORCH,
  ACTION_WAIT,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(seed);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();
  let screen = SCREEN_TITLE;

  function startGame() {
    screen = SCREEN_PLAY;
    announce(`Playing. Quest: ${world.quest.label}. ${world.clue}`);
  }

  function newSeed() {
    world = createWorld(Math.floor(Math.random() * 4294967296));
    screen = SCREEN_TITLE;
    announce(`New seed ${world.seed}. Quest: ${world.quest.label}. Press Enter to begin.`);
  }

  function syncOutcome() {
    if (world.outcome) {
      screen = SCREEN_OVER;
      announce(world.outcome === 'won' ? `Quest complete. ${world.outcomeText}` : `Dead. ${world.outcomeText}`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_NEW) {
      newSeed();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) newSeed();
      return;
    }
    if (screen !== SCREEN_PLAY || world.outcome) return;
    if (actions & ACTION_INTERACT) act(world, 'interact');
    else if (actions & ACTION_LURE) act(world, 'lure');
    else if (actions & ACTION_TORCH) act(world, 'torch');
    else if (actions & ACTION_BRIBE) act(world, 'bribe');
    else if (actions & ACTION_RATION) act(world, 'ration');
    else if (actions & ACTION_POTION) act(world, 'potion');
    else if (actions & ACTION_WAIT) act(world, 'wait');
    syncOutcome();
  }

  function handleMove() {
    if (screen !== SCREEN_PLAY || world.outcome) return;
    const move = input.takeMove();
    if (!move) return;
    stepMove(world, move[0], move[1]);
    syncOutcome();
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    handleMove();
    renderer.draw(world, screen);
  }

  announce(`When the Mountain Calls. Seed ${world.seed}. Quest: ${world.quest.label}. Press Enter to begin.`);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
