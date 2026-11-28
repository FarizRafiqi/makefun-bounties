// Main game loop for Turkey Escape Game.
// Coordinates fixed-timestep simulation, input, procedural Web Audio API soundscape, and canvas rendering.

import {
  BEST_KEY,
  EVENT_CORN,
  EVENT_DODGE,
  EVENT_DOUBLE_JUMP,
  EVENT_DUCK,
  EVENT_FLUTTER_FLAP,
  EVENT_HIT,
  EVENT_JUMP,
  EVENT_OVER,
  EVENT_OVEN_HIT,
  EVENT_PUMPKIN,
  EVENT_SPOTTED,
  EVENT_WIN,
  STEP,
} from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_GOBBLE, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import {
  initAudio,
  isMuted,
  playCorn,
  playDodge,
  playDoubleJump,
  playDuck,
  playGameOverDirge,
  playGobble,
  playHitSizzle,
  playJump,
  playPowerup,
  playSpotted,
  playVictoryFanfare,
  playWingFlap,
  toggleMute,
} from './audio.js';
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
const input = createInput(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    if (score > readBest()) window.localStorage.setItem(BEST_KEY, String(score));
  } catch {}
}

let screen = SCREEN_TITLE;
let best = readBest();
let accumulator = 0;
let last = performance.now();

function announce(text) {
  if (status) status.textContent = text;
}

function handleEvents(events) {
  if (events & EVENT_WIN) {
    screen = SCREEN_OVER;
    saveBest(world.state.score);
    best = readBest();
    playVictoryFanfare();
    announce(`Victory! Escaped to freedom with score ${world.state.score}!`);
    return;
  }

  if (events & EVENT_OVER) {
    screen = SCREEN_OVER;
    saveBest(world.state.score);
    best = readBest();
    playGameOverDirge();
    announce(`Game over! Caught for dinner. Score ${world.state.score}`);
    return;
  }

  if (events & EVENT_HIT) {
    playHitSizzle(Boolean(events & EVENT_OVEN_HIT));
    announce(`Hit! Feathers remaining: ${world.state.lives}`);
  }
  if (events & EVENT_JUMP) playJump();
  if (events & EVENT_DOUBLE_JUMP) playDoubleJump();
  if (events & EVENT_FLUTTER_FLAP) playWingFlap();
  if (events & EVENT_DUCK) playDuck();
  if (events & EVENT_SPOTTED) {
    playSpotted();
    announce('Spotted by the farmer!');
  }
  if (events & EVENT_DODGE) playDodge();
  if (events & EVENT_CORN) playCorn(world.state.combo);
  if (events & EVENT_PUMPKIN) {
    playPowerup();
    announce('Golden Pumpkin Shield active!');
  }
}

function loop(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;

  const actions = input.takeActions();
  if (actions & ACTION_MUTE) {
    initAudio();
    toggleMute();
  }
  if (actions & ACTION_GOBBLE) {
    initAudio();
    playGobble();
  }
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

  let jumpQueued = Boolean(actions & ACTION_JUMP);

  if (screen === SCREEN_PLAY) {
    accumulator += dt;
    while (accumulator >= STEP) {
      const snapshot = {
        direction: input.direction(),
        jumpPressed: jumpQueued,
        jumpHeld: input.isJumpHeld(),
        duckHeld: input.isDuckHeld(),
      };
      jumpQueued = false;
      const events = world.step(STEP, snapshot, false);
      handleEvents(events);
      accumulator -= STEP;
    }
  } else if (screen === SCREEN_TITLE) {
    world.step(dt, { direction: 0, jumpPressed: false, jumpHeld: false, duckHeld: false }, true);
  }

  renderer.draw(world.state, screen, best, isMuted());
  requestAnimationFrame(loop);
}

if (shot !== null) {
  const staged = stageShot(shot, world);
  renderer.draw(world.state, staged.screen, staged.best, false);
  renderer.draw(world.state, staged.screen, staged.best, false);
  window.__shotReady = true;
} else {
  requestAnimationFrame(loop);
}
