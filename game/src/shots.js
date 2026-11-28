// Deterministic screenshot scenes behind ?shot=title|play|end.
// Runs the real simulation forward with a jump/duck/collect autopilot to showcase
// Turkey Escape's complete gameplay loop, Farmer pursuit, and HUD.

import { ESCAPE_GOAL_DISTANCE, FIELD, KIND_CLEAVER, KIND_CORN, KIND_COVER, KIND_FORK, KIND_OVEN, KIND_PUMPKIN, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function isHazard(item) {
  return item.active && (item.kind === KIND_CLEAVER || item.kind === KIND_FORK || item.kind === KIND_OVEN);
}

function autopilotInput(state) {
  const player = state.player;
  const cx = player.x + player.width / 2;
  let dir = 0;
  let jumpPressed = false;
  let jumpHeld = false;
  let duckHeld = false;

  // Seek nearest ahead corn/pumpkin
  let targetX = 520;
  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    if (item.active && (item.kind === KIND_CORN || item.kind === KIND_PUMPKIN) && item.x > cx - 40) {
      targetX = item.x + item.width / 2;
      break;
    }
  }
  if (targetX > cx + 24) dir = 1;
  else if (targetX < cx - 24) dir = -1;

  // React to hazards
  for (let i = 0; i < state.items.length; i += 1) {
    const item = state.items[i];
    if (!isHazard(item)) continue;
    const dx = item.x - cx;
    if (item.kind === KIND_OVEN && item.variant === 'slide' && dx > -10 && dx < 165) {
      if (player.grounded) jumpPressed = true;
      jumpHeld = true;
    } else if (item.kind === KIND_FORK && item.variant === 'thrown' && Math.abs(dx) < 130 && item.y < FIELD.groundY - 38) {
      duckHeld = true;
    } else if (item.kind === KIND_CLEAVER && Math.abs(item.x + item.width / 2 - cx) < 75) {
      dir = cx < item.x + item.width / 2 ? -1 : 1;
    }
  }

  // Hide behind cover when farmer searches
  if (state.farmer.beamActive) {
    for (let i = 0; i < state.items.length; i += 1) {
      const item = state.items[i];
      if (item.active && item.kind === KIND_COVER && Math.abs(item.x + item.width / 2 - cx) < 34) {
        duckHeld = true;
      }
    }
  }

  if (!player.grounded && player.vy > 0 && player.flutterTimeLeft > 0.2) {
    jumpHeld = true;
  }

  return { direction: dir, jumpPressed, jumpHeld, duckHeld };
}

export function stageShot(name, world) {
  world.reset();

  if (name === 'title' || name === 'start') {
    for (let i = 0; i < Math.round(3.5 / STEP); i += 1) {
      world.step(STEP, { direction: 0, jumpPressed: false, jumpHeld: false, duckHeld: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 1850 };
  }

  if (name === 'play' || name === 'farmyard') {
    for (let i = 0; i < Math.round(21.5 / STEP); i += 1) {
      const input = autopilotInput(world.state);
      if (i === Math.round(21.0 / STEP)) input.jumpPressed = true;
      if (i > Math.round(21.0 / STEP)) input.jumpHeld = true;
      world.step(STEP, input, false);
    }
    return { screen: SCREEN_PLAY, best: 3200 };
  }

  // 'end': run until caught or escaped (or force dramatic end if autopilot survives)
  for (let i = 0; i < Math.round(90 / STEP); i += 1) {
    const input = i > Math.round(28 / STEP)
      ? { direction: -1, jumpPressed: false, jumpHeld: false, duckHeld: false }
      : autopilotInput(world.state);
    const ev = world.step(STEP, input, false);
    if (ev & (EVENT_OVER | EVENT_WIN)) break;
  }
  return { screen: SCREEN_OVER, best: Math.max(world.state.score, 2650) };
}
