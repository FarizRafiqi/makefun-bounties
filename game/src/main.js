// Main game loop for Turkey Escape Game.
// Coordinates input, state updates, synthetic Web Audio API audio effects, and rendering.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HIT, EVENT_CORN, EVENT_PUMPKIN, EVENT_OVER, EVENT_COMBO, EVENT_DODGE, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { initAudio, playGobble, playCorn, playPowerup, playHit, playOven, playGameOver, playDodge, playEscapeVictory } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    const current = readBest();
    if (score > current) window.localStorage.setItem(BEST_KEY, String(score));
  } catch {}
}

let screen = SCREEN_TITLE;
let best = readBest();
let accumulator = 0;
let last = performance.now();

const input = createInput(canvas);

function announce(text) {
  if (status) status.textContent = text;
}

function handleEvents(events) {
  if (events & EVENT_WIN) {
    screen = SCREEN_OVER;
    saveBest(world.state.score);
    best = readBest();
    playEscapeVictory();
    announce(`Victory! Escaped to freedom with score ${world.state.score}!`);
    return;
  }

  if (events & EVENT_OVER) {
    screen = SCREEN_OVER;
    saveBest(world.state.score);
    best = readBest();
    playGameOver();
    announce(`Game over! Caught for dinner. Score ${world.state.score}`);
  } else if (events & EVENT_HIT) {
    playHit();
    announce(`Ouch! Feathers remaining: ${world.state.lives}`);
  }

  if (events & EVENT_DODGE) {
    playDodge();
  }
  if (events & EVENT_CORN) {
    playCorn(world.state.combo);
  }
  if (events & EVENT_PUMPKIN) {
    playPowerup();
    announce('Golden Pumpkin collected! Feather shield active!');
  }
}

function loop(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;

  const actions = input.takeActions();
  if (actions & ACTION_CONFIRM) {
    initAudio();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      world.reset();
      screen = SCREEN_PLAY;
      playGobble();
      announce('Run! Escape the farmer!');
    }
  }
  if (actions & ACTION_PAUSE) {
    if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
    else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
  }

  if (screen === SCREEN_PLAY) {
    accumulator += dt;
    while (accumulator >= STEP) {
      const events = world.step(STEP, input.direction(), false);
      handleEvents(events);
      accumulator -= STEP;
    }
  } else if (screen === SCREEN_TITLE) {
    world.step(dt, 0, true);
  }

  renderer.draw(world.state, screen, best);
  requestAnimationFrame(loop);
}

if (shot !== null) {
  const staged = stageShot(shot, world);
  renderer.draw(world.state, staged.screen, staged.best);
  renderer.draw(world.state, staged.screen, staged.best);
  window.__shotReady = true;
} else {
  requestAnimationFrame(loop);
}
