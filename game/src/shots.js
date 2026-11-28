// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward from a
// fresh world for a fixed number of steps, steered by a simple autopilot (look ahead each way the
// turkey could move, keep clear of obstacles, chase the lowest corn/pumpkin when that is safe).
import { FIELD, PLAYER, STEP } from './config.js';
import { EVENT_OVER, KIND_CORN, KIND_PUMPKIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

const HORIZON_PLAY = 0.7;
const HORIZON_END = 0.25;
const SAMPLE = 1 / 30;
const DIRECTIONS = [0, -1, 1];
const MARGIN = 10;

function isHazard(item) {
  return item.active && item.kind !== KIND_CORN && item.kind !== KIND_PUMPKIN;
}

function isCollectible(item) {
  return item.active && (item.kind === KIND_CORN || item.kind === KIND_PUMPKIN);
}

/** Seconds until moving in `direction` (-1, 0, 1) runs the turkey into a hazard; Infinity when it never does. */
function timeToHit(state, direction, horizon) {
  const player = state.player;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * t));
    for (let index = 0; index < state.items.length; index += 1) {
      const item = state.items[index];
      if (!isHazard(item)) continue;
      const y = item.y + item.speed * t;
      if (y + item.height > player.y && y < player.y + player.height && item.x < x + player.width + MARGIN && item.x + item.width > x - MARGIN) {
        return t;
      }
    }
  }
  return Infinity;
}

/** Of the safe ways to move, the one toward the lowest corn/pumpkin; else the one that is hit last. */
function autopilot(state, horizon) {
  const player = state.player;
  let targetItem = null;
  for (let index = 0; index < state.items.length; index += 1) {
    const item = state.items[index];
    if (isCollectible(item) && (targetItem === null || item.y > targetItem.y)) {
      targetItem = item;
    }
  }
  const target = targetItem === null ? FIELD.width / 2 : targetItem.x + targetItem.width / 2;
  const centre = player.x + player.width / 2;
  const wanted = target > centre + 8 ? 1 : target < centre - 8 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (let index = 0; index < DIRECTIONS.length && bestTime !== Infinity; index += 1) {
    const time = timeToHit(state, DIRECTIONS[index], horizon);
    if (time > bestTime) {
      bestTime = time;
      best = DIRECTIONS[index];
    }
  }
  return best;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : HORIZON_PLAY;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, autopilot(world.state, horizon), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
