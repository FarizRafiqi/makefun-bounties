// Game simulation state and rules for Turkey Escape Game.
// Supports multiple obstacle hazards (Knives, Forks, Ovens) and collectibles (Corn, Golden Pumpkin).
import { KNIFE, FORK, OVEN, CORN, PUMPKIN, COMBO, FIELD, LEVEL, LIVES, PLAYER, POOL_SIZE, ESCAPE_GOAL_DISTANCE, CLOSE_DODGE_MARGIN } from './config.js';

export const KIND_KNIFE = 0;
export const KIND_FORK = 1;
export const KIND_OVEN = 2;
export const KIND_CORN = 3;
export const KIND_PUMPKIN = 4;

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_PUMPKIN = 4;
export const EVENT_OVER = 8;
export const EVENT_COMBO = 16;
export const EVENT_DODGE = 32;
export const EVENT_WIN = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = {
    x: 0,
    y: FIELD.groundY - PLAYER.height,
    width: PLAYER.width,
    height: PLAYER.height,
    invulnerable: 0,
    shield: 0,
    facing: 1,
  };

  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({
      active: false,
      kind: KIND_KNIFE,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      speed: 0,
      initialX: 0,
      wobbleOffset: 0,
      phase: 0,
    });
  }

  const state = {
    player,
    items,
    score: 0,
    lives: LIVES,
    level: 1,
    elapsed: 0,
    combo: 1,
    comboTimer: 0,
    maxCombo: 1,
    cornCount: 0,
    distance: 0,
    won: false,
    knifeTimer: 0,
    cornTimer: 0,
    pumpkinTimer: 0,
  };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.invulnerable = 0;
    player.shield = 0;
    player.facing = 1;
    for (const item of items) item.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.elapsed = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.maxCombo = 1;
    state.cornCount = 0;
    state.distance = 0;
    state.won = false;
    state.knifeTimer = KNIFE.interval;
    state.cornTimer = CORN.interval;
    state.pumpkinTimer = PUMPKIN.interval;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) {
      if (!items[index].active) return items[index];
    }
    return null;
  }

  function spawnObstacle() {
    const item = freeItem();
    if (!item) return;

    // Determine obstacle type based on level
    const roll = random();
    item.active = true;
    item.dodged = false;
    item.phase = random() * Math.PI * 2;

    if (state.level >= 3 && roll < 0.22) {
      // Roasting Oven: heavy, wide obstacle
      item.kind = KIND_OVEN;
      item.width = OVEN.width;
      item.height = OVEN.height;
      item.x = random() * (FIELD.width - item.width);
      item.y = -item.height;
      item.speed = OVEN.speed + OVEN.speedPerLevel * (state.level - 1);
    } else if (state.level >= 2 && roll < 0.50) {
      // Carving Fork: wobbles horizontally
      item.kind = KIND_FORK;
      item.width = FORK.width;
      item.height = FORK.height;
      item.initialX = random() * (FIELD.width - item.width - FORK.wobbleAmp * 2) + FORK.wobbleAmp;
      item.x = item.initialX;
      item.y = -item.height;
      item.speed = FORK.speed + FORK.speedPerLevel * (state.level - 1);
      item.wobbleOffset = 0;
    } else {
      // Carving Knife: standard fall
      item.kind = KIND_KNIFE;
      item.width = KNIFE.minWidth + random() * (KNIFE.maxWidth - KNIFE.minWidth);
      item.height = KNIFE.height;
      item.x = random() * (FIELD.width - item.width);
      item.y = -item.height;
      item.speed = KNIFE.speed + KNIFE.speedPerLevel * (state.level - 1) + random() * KNIFE.speedJitter;
    }
  }

  function spawnCorn() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = KIND_CORN;
    item.width = CORN.size;
    item.height = CORN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = CORN.speed + CORN.speedPerLevel * (state.level - 1);
  }

  function spawnPumpkin() {
    const item = freeItem();
    if (!item) return;
    item.active = true;
    item.kind = KIND_PUMPKIN;
    item.width = PUMPKIN.size;
    item.height = PUMPKIN.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = PUMPKIN.speed;
  }

  function obstacleInterval() {
    return Math.max(KNIFE.minInterval, KNIFE.interval * Math.pow(KNIFE.intervalScale, state.level - 1));
  }

  function step(dt, direction, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.distance += Math.round(dt * 30);
    state.level = Math.min(LEVEL.max, 1 + Math.floor(state.elapsed / LEVEL.seconds));

    // Player horizontal movement
    if (direction !== 0) {
      player.facing = direction;
      player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * dt));
    }

    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.shield > 0) player.shield = Math.max(0, player.shield - dt);

    // Combo timer decay
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
      }
    }

    // Spawning timers
    state.knifeTimer -= dt;
    if (state.knifeTimer <= 0) {
      spawnObstacle();
      state.knifeTimer += obstacleInterval();
    }

    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCorn();
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }

    state.pumpkinTimer -= dt;
    if (state.pumpkinTimer <= 0) {
      spawnPumpkin();
      state.pumpkinTimer += PUMPKIN.interval + random() * 4.0;
    }

    // Process all active falling items
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;

      item.y += item.speed * dt;

      // Handle special movement (Fork wobble)
      if (item.kind === KIND_FORK) {
        item.wobbleOffset += FORK.wobbleSpeed * dt;
        item.x = item.initialX + Math.sin(item.wobbleOffset) * FORK.wobbleAmp;
      }

      // Check close dodge near ground
      if (!harmless && !item.dodged && (item.kind === KIND_KNIFE || item.kind === KIND_FORK || item.kind === KIND_OVEN)) {
        if (item.y + item.height >= player.y && item.y <= player.y + player.height) {
          const distX = Math.abs((item.x + item.width / 2) - (player.x + player.width / 2));
          if (distX > (player.width + item.width) / 2 && distX < (player.width + item.width) / 2 + CLOSE_DODGE_MARGIN) {
            item.dodged = true;
            state.score += 15 * state.combo;
            state.comboTimer = COMBO.timeout;
            events |= EVENT_DODGE;
          }
        }
      }

      // Check ground reach
      if (item.y > FIELD.groundY) {
        item.active = false;
        if (!harmless && (item.kind === KIND_KNIFE || item.kind === KIND_FORK || item.kind === KIND_OVEN)) {
          let dodgeGain = KNIFE.dodgePoints;
          if (item.kind === KIND_FORK) dodgeGain = FORK.dodgePoints;
          if (item.kind === KIND_OVEN) dodgeGain = OVEN.dodgePoints;
          state.score += dodgeGain * state.combo;
        }
        continue;
      }

      if (harmless || !overlaps(item, player)) continue;

      // Collisions with player
      if (item.kind === KIND_CORN) {
        item.active = false;
        state.cornCount += 1;
        state.combo = Math.min(COMBO.maxMultiplier, state.combo + 1);
        state.comboTimer = COMBO.timeout;
        if (state.combo > state.maxCombo) state.maxCombo = state.combo;
        state.score += CORN.points * state.combo;
        events |= EVENT_CORN;
        if (state.combo > 1) events |= EVENT_COMBO;
      } else if (item.kind === KIND_PUMPKIN) {
        item.active = false;
        player.shield = PUMPKIN.shieldDuration;
        state.score += PUMPKIN.points * state.combo;
        events |= EVENT_PUMPKIN;
      } else {
        // Obstacle hit (Knife, Fork, Oven)
        if (player.shield > 0) {
          // Shield absorbs the blow!
          item.active = false;
          player.shield = 0;
          player.invulnerable = PLAYER.invulnerable * 0.5;
          events |= EVENT_HIT;
        } else if (player.invulnerable === 0) {
          item.active = false;
          state.lives -= 1;
          state.combo = 1;
          state.comboTimer = 0;
          player.invulnerable = PLAYER.invulnerable;
          events |= EVENT_HIT;
          if (state.lives <= 0) {
            events |= EVENT_OVER;
            break;
          }
        }
      }
    }

    if (!state.won && state.distance >= ESCAPE_GOAL_DISTANCE) {
      state.won = true;
      events |= EVENT_WIN;
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
