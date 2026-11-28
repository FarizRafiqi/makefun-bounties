// Pooled obstacles, interactive cover props, and collectible patterns for Turkey Escape.
// Manages Roasting Ovens (slide & drop), Falling Cleavers, Farmer's Forks (thrown & wobble),
// Haybale/Barrel Cover, Golden Corn arcs, and Golden Pumpkin shields.

import {
  CLEAVER,
  CORN,
  COVER,
  FIELD,
  FORK,
  KIND_CLEAVER,
  KIND_CORN,
  KIND_COVER,
  KIND_FORK,
  KIND_OVEN,
  KIND_PUMPKIN,
  OVEN,
  POOL_SIZE,
  PUMPKIN,
} from './config.js';

export function createPool() {
  const items = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    items.push({
      active: false,
      kind: KIND_CLEAVER,
      variant: 'default',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      width: 0,
      height: 0,
      initialX: 0,
      phase: 0,
      telegraph: 0,
      dodged: false,
    });
  }
  return items;
}

export function resetPool(items) {
  for (let i = 0; i < items.length; i += 1) {
    items[i].active = false;
  }
}

function freeItem(items) {
  for (let i = 0; i < items.length; i += 1) {
    if (!items[i].active) return items[i];
  }
  return null;
}

/** Spawn a Farmer's Fork thrown horizontally at head height (duckable or jumpable). */
export function spawnThrownFork(items, farmerX, stageIndex, random) {
  const item = freeItem(items);
  if (!item) return;
  const fromLeft = farmerX > 0 && random() < 0.55;
  item.active = true;
  item.kind = KIND_FORK;
  item.variant = 'thrown';
  item.width = FORK.width;
  item.height = FORK.height;
  item.dodged = false;
  item.telegraph = 0;
  item.phase = 0;
  // Head height: standing turkey (height 54) is hit; ducking turkey (height 28) passes cleanly under!
  item.y = FIELD.groundY - 56 - random() * 14;
  if (fromLeft) {
    item.x = farmerX + 46;
    item.vx = FORK.thrownSpeed + FORK.thrownSpeedPerStage * stageIndex;
  } else {
    item.x = FIELD.width + 20;
    item.vx = -(FORK.thrownSpeed + FORK.thrownSpeedPerStage * stageIndex + 80);
  }
  item.vy = 0;
}

/** Spawn an obstacle wave suited to the current Farmyard -> Kitchen stage. */
export function spawnObstacleWave(items, state, random) {
  const stage = state.stageIndex;
  const roll = random();

  if (roll < 0.24 && stage >= 1) {
    // Roasting Oven: sliding along ground OR telegraphed overhead drop
    const item = freeItem(items);
    if (!item) return;
    item.active = true;
    item.kind = KIND_OVEN;
    item.width = OVEN.width;
    item.height = OVEN.height;
    item.dodged = false;
    item.phase = random() * Math.PI * 2;
    if (stage >= 2 && random() < 0.38) {
      item.variant = 'drop';
      item.x = 240 + random() * (FIELD.width - 420);
      item.y = -OVEN.height;
      item.vx = -state.scrollSpeed * 0.28;
      item.vy = OVEN.dropSpeed;
      item.telegraph = OVEN.dropTelegraph;
    } else {
      item.variant = 'slide';
      item.x = FIELD.width + 30;
      item.y = FIELD.groundY - OVEN.height;
      item.vx = -(OVEN.slideSpeed + OVEN.slideSpeedPerStage * stage);
      item.vy = 0;
      item.telegraph = 0;
    }
  } else if (roll < 0.52) {
    // Farmer's Fork (either thrown horizontally or wobbling down)
    if (random() < 0.62) {
      spawnThrownFork(items, state.farmer.x, stage, random);
    } else {
      const item = freeItem(items);
      if (!item) return;
      item.active = true;
      item.kind = KIND_FORK;
      item.variant = 'wobble';
      item.width = FORK.fallWidth;
      item.height = FORK.fallHeight;
      item.initialX = 240 + random() * (FIELD.width - 360);
      item.x = item.initialX;
      item.y = -FORK.fallHeight;
      item.vx = 0;
      item.vy = FORK.fallSpeed + FORK.fallSpeedPerStage * stage;
      item.phase = random() * Math.PI * 2;
      item.telegraph = 0;
      item.dodged = false;
    }
  } else {
    // Falling Cleaver with top shimmer telegraph
    const item = freeItem(items);
    if (!item) return;
    item.active = true;
    item.kind = KIND_CLEAVER;
    item.variant = 'fall';
    item.width = CLEAVER.minWidth + random() * (CLEAVER.maxWidth - CLEAVER.minWidth);
    item.height = CLEAVER.height;
    item.x = 220 + random() * (FIELD.width - 320);
    item.y = 14;
    item.vx = -state.scrollSpeed * 0.18;
    item.vy = CLEAVER.speed + CLEAVER.speedPerStage * stage + random() * CLEAVER.speedJitter;
    item.telegraph = CLEAVER.telegraph;
    item.dodged = false;
    item.phase = 0;
  }
}

/** Spawn interactive Haybale/Barrel cover on the ground. */
export function spawnCoverProp(items, state) {
  const item = freeItem(items);
  if (!item) return;
  item.active = true;
  item.kind = KIND_COVER;
  item.variant = state.stageIndex >= 2 ? 'barrel' : 'haybale';
  item.width = COVER.width;
  item.height = COVER.height;
  item.x = FIELD.width + 40;
  item.y = FIELD.groundY - COVER.height;
  item.vx = -state.scrollSpeed;
  item.vy = 0;
  item.telegraph = 0;
  item.dodged = false;
}

/** Spawn a rewarding arc or lane of 3-4 Golden Corn cobs. */
export function spawnCornArc(items, state, random) {
  const count = 3 + (random() < 0.4 ? 1 : 0);
  const startX = FIELD.width + 40;
  const highArc = random() < 0.65;
  for (let i = 0; i < count; i += 1) {
    const item = freeItem(items);
    if (!item) break;
    item.active = true;
    item.kind = KIND_CORN;
    item.variant = highArc ? 'arc' : 'low';
    item.width = CORN.size;
    item.height = CORN.size;
    item.x = startX + i * 54;
    if (highArc) {
      const arcOffset = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 115;
      item.y = FIELD.groundY - 72 - arcOffset;
    } else {
      item.y = FIELD.groundY - 40;
    }
    item.vx = -state.scrollSpeed;
    item.vy = 0;
    item.telegraph = 0;
    item.dodged = false;
    item.phase = i * 0.6;
  }
}

/** Spawn a rare Golden Pumpkin Feather Shield on an elevated arc. */
export function spawnPumpkin(items, state, random) {
  const item = freeItem(items);
  if (!item) return;
  item.active = true;
  item.kind = KIND_PUMPKIN;
  item.variant = 'shield';
  item.width = PUMPKIN.size;
  item.height = PUMPKIN.size;
  item.x = FIELD.width + 40;
  item.y = FIELD.groundY - 115 - random() * 65;
  item.vx = -state.scrollSpeed * 0.9;
  item.vy = 0;
  item.telegraph = 0;
  item.dodged = false;
  item.phase = 0;
}

/** Advance all active pooled entities and deactivate offscreen items. */
export function stepItems(items, state, dt) {
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!item.active) continue;

    if (item.telegraph > 0) {
      item.telegraph = Math.max(0, item.telegraph - dt);
      if (item.kind === KIND_CLEAVER) {
        item.x += item.vx * dt;
      }
      continue;
    }

    if (item.kind === KIND_COVER || item.kind === KIND_CORN || item.kind === KIND_PUMPKIN) {
      item.vx = -state.scrollSpeed * (item.kind === KIND_PUMPKIN ? 0.9 : 1);
    }

    item.x += item.vx * dt;
    item.y += item.vy * dt;

    if (item.kind === KIND_FORK && item.variant === 'wobble') {
      item.phase += FORK.wobbleSpeed * dt;
      item.x = item.initialX + Math.sin(item.phase) * FORK.wobbleAmp;
    }

    if (item.kind === KIND_CORN || item.kind === KIND_PUMPKIN) {
      item.phase += dt * 4;
    }

    if (
      item.y > FIELD.groundY + 24 ||
      item.x + item.width < -120 ||
      item.x > FIELD.width + 180
    ) {
      item.active = false;
    }
  }
}

/** Tight forgiving hurtbox for each hazard type. */
export function getObstacleHitbox(item) {
  if (item.kind === KIND_OVEN) {
    return {
      x: item.x + 10,
      y: item.y + 8,
      width: item.width - 20,
      height: item.height - 10,
    };
  }
  if (item.kind === KIND_CLEAVER) {
    const bladeTop = item.y + item.height * 0.34;
    return {
      x: item.x + 6,
      y: bladeTop,
      width: item.width - 12,
      height: item.height * 0.62,
    };
  }
  if (item.kind === KIND_FORK) {
    return {
      x: item.x + 5,
      y: item.y + 4,
      width: item.width - 10,
      height: item.height - 8,
    };
  }
  return { x: item.x, y: item.y, width: item.width, height: item.height };
}
