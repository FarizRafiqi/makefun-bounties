// Master simulation coordinator for Turkey Escape Game.
// Integrates player physics, farmer pursuit, stage progression (Farmyard -> Kitchen),
// obstacles, stealth cover, golden corn combos, particle triggers, and win/loss conditions.

import {
  CLOSE_DODGE_MARGIN,
  COMBO,
  CORN,
  COVER,
  ESCAPE_GOAL_DISTANCE,
  EVENT_COMBO,
  EVENT_CORN,
  EVENT_DODGE,
  EVENT_DOUBLE_JUMP,
  EVENT_DUCK,
  EVENT_FLUTTER_FLAP,
  EVENT_HIDDEN,
  EVENT_HIT,
  EVENT_JUMP,
  EVENT_LAND,
  EVENT_OVER,
  EVENT_OVEN_HIT,
  EVENT_PUMPKIN,
  EVENT_SPOTTED,
  EVENT_WIN,
  FARMER_CFG,
  KIND_CLEAVER,
  KIND_CORN,
  KIND_COVER,
  KIND_FORK,
  KIND_OVEN,
  KIND_PUMPKIN,
  LIVES,
  PALETTE,
  PHYSICS,
  PUMPKIN,
  STAGES,
} from './config.js';
import { createPlayer, getPlayerHitbox, getPlayerPickupBox, resetPlayer, stepPlayer } from './player.js';
import { createFarmer, resetFarmer, stepFarmer } from './farmer.js';
import {
  createPool,
  getObstacleHitbox,
  resetPool,
  spawnCornArc,
  spawnCoverProp,
  spawnObstacleWave,
  spawnPumpkin,
  spawnThrownFork,
  stepItems,
} from './obstacles.js';
import {
  addShake,
  createEffects,
  resetEffects,
  spawnCollectSparkle,
  spawnDustPuff,
  spawnFeatherBurst,
  spawnPopup,
  spawnSizzleSparks,
  stepEffects,
} from './particles.js';

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function stageForDistance(distance) {
  let idx = 0;
  for (let i = STAGES.length - 1; i >= 0; i -= 1) {
    if (distance >= STAGES[i].minDist) {
      idx = i;
      break;
    }
  }
  return idx;
}

export function createWorld(random) {
  const player = createPlayer();
  const farmer = createFarmer();
  const items = createPool();
  const effects = createEffects();

  const state = {
    player,
    farmer,
    items,
    effects,
    score: 0,
    lives: LIVES,
    stageIndex: 0,
    stageName: STAGES[0].name,
    scrollSpeed: STAGES[0].scrollSpeed,
    elapsed: 0,
    combo: 1,
    comboTimer: 0,
    maxCombo: 1,
    cornCount: 0,
    closeDodges: 0,
    distance: 0,
    won: false,
    caughtByFarmer: false,
    waveTimer: 0.9,
    cornTimer: 1.4,
    coverTimer: 3.2,
    pumpkinTimer: PUMPKIN.interval,
    hiddenPopupCooldown: 0,
  };

  function reset() {
    resetPlayer(player);
    resetFarmer(farmer);
    resetPool(items);
    resetEffects(effects);
    state.score = 0;
    state.lives = LIVES;
    state.stageIndex = 0;
    state.stageName = STAGES[0].name;
    state.scrollSpeed = STAGES[0].scrollSpeed;
    state.elapsed = 0;
    state.combo = 1;
    state.comboTimer = 0;
    state.maxCombo = 1;
    state.cornCount = 0;
    state.closeDodges = 0;
    state.distance = 0;
    state.won = false;
    state.caughtByFarmer = false;
    state.waveTimer = 0.9;
    state.cornTimer = 1.4;
    state.coverTimer = 3.2;
    state.pumpkinTimer = PUMPKIN.interval;
    state.hiddenPopupCooldown = 0;
  }

  function step(dt, inputSnapshot, harmless = false) {
    let events = 0;
    state.elapsed += dt;
    if (state.hiddenPopupCooldown > 0) state.hiddenPopupCooldown = Math.max(0, state.hiddenPopupCooldown - dt);

    // Stage & scroll speed progression
    state.stageIndex = stageForDistance(state.distance);
    const stageCfg = STAGES[state.stageIndex];
    state.stageName = stageCfg.name;
    let speed = stageCfg.scrollSpeed;
    if (player.stumbleTimer > 0) speed *= 0.65;
    if (player.shield > 0) speed *= 1.12;
    state.scrollSpeed = speed;

    if (!harmless) {
      state.distance += (speed * dt) / 10;
    }

    // Step player physics & emit visual particles
    const pEvents = stepPlayer(player, inputSnapshot, dt);
    events |= pEvents;

    const footX = player.x + player.width / 2;
    const footY = player.y + player.height;
    if (pEvents & EVENT_JUMP) {
      spawnDustPuff(effects, footX, footY, 5, random);
      spawnFeatherBurst(effects, footX, footY - 16, 4, random);
    }
    if (pEvents & EVENT_DOUBLE_JUMP) {
      spawnFeatherBurst(effects, footX, footY - 20, 7, random);
    }
    if (pEvents & EVENT_FLUTTER_FLAP) {
      spawnFeatherBurst(effects, footX - 10, footY - 22, 1, random);
    }
    if (pEvents & EVENT_LAND) {
      spawnDustPuff(effects, footX, footY, 4, random);
    }

    // Combo decay
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 1;
      }
    }

    // Spawners
    state.waveTimer -= dt;
    if (state.waveTimer <= 0) {
      spawnObstacleWave(items, state, random);
      state.waveTimer += stageCfg.waveInterval * (0.85 + random() * 0.35);
    }

    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornArc(items, state, random);
      state.cornTimer += CORN.interval + random() * CORN.intervalJitter;
    }

    state.coverTimer -= dt;
    if (state.coverTimer <= 0) {
      spawnCoverProp(items, state);
      state.coverTimer += 4.2 + random() * 2.5;
    }

    state.pumpkinTimer -= dt;
    if (state.pumpkinTimer <= 0) {
      spawnPumpkin(items, state, random);
      state.pumpkinTimer += PUMPKIN.interval + random() * 3.5;
    }

    // Step items & farmer AI
    stepItems(items, state, dt);

    // Check stealth cover before farmer evaluation
    player.isHidden = false;
    const hurtbox = getPlayerHitbox(player);
    const pickupBox = getPlayerPickupBox(player);

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item.active || item.kind !== KIND_COVER) continue;
      if (player.isDucking && overlaps(hurtbox, item)) {
        player.isHidden = true;
        if (!harmless && state.hiddenPopupCooldown <= 0) {
          state.hiddenPopupCooldown = 1.1;
          state.score += COVER.stealthPoints * state.combo;
          spawnPopup(effects, footX, player.y - 16, 'HIDDEN!', PALETTE.safe, 1.0);
          events |= EVENT_HIDDEN;
        }
        break;
      }
    }

    const fEvents = stepFarmer(farmer, player, state, dt, harmless);
    events |= fEvents;
    if (fEvents & EVENT_SPOTTED) {
      addShake(effects, 0.25, PALETTE.accent, 0.22);
      spawnPopup(effects, farmer.x + 42, farmer.y - 18, 'SPOTTED!', PALETTE.danger, 1.15);
    }
    if (farmer.throwQueued) {
      farmer.throwQueued = false;
      spawnThrownFork(items, farmer.x, state.stageIndex, random);
    }

    // Ambient oven embers
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.active && item.kind === KIND_OVEN && random() < 0.35) {
        spawnSizzleSparks(effects, item.x + item.width * 0.5, item.y + 8, 1, random);
      }
    }

    // Collisions & close-call dodges
    if (!harmless) {
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (!item.active || item.kind === KIND_COVER || item.telegraph > 0) continue;

        if (item.kind === KIND_CORN) {
          if (overlaps(pickupBox, item)) {
            item.active = false;
            state.cornCount += 1;
            state.combo = Math.min(COMBO.maxMultiplier, state.combo + 1);
            state.comboTimer = COMBO.timeout;
            if (state.combo > state.maxCombo) state.maxCombo = state.combo;
            const gained = CORN.points * state.combo;
            state.score += gained;
            spawnCollectSparkle(effects, item.x + 14, item.y + 14, PALETTE.cornKernels, 8, random);
            spawnPopup(effects, item.x + 14, item.y, `+${gained}${state.combo > 1 ? ` x${state.combo}` : ''}`, PALETTE.cornKernels, 1.0);
            events |= EVENT_CORN;
            if (state.combo > 1) events |= EVENT_COMBO;
          }
          continue;
        }

        if (item.kind === KIND_PUMPKIN) {
          if (overlaps(pickupBox, item)) {
            item.active = false;
            player.shield = PUMPKIN.shieldDuration;
            const gained = PUMPKIN.points * state.combo;
            state.score += gained;
            farmer.gap = Math.min(FARMER_CFG.maxGap, farmer.gap + 10);
            spawnCollectSparkle(effects, item.x + 16, item.y + 16, PALETTE.pumpkinBody, 14, random);
            spawnPopup(effects, item.x + 16, item.y - 8, 'FEATHER SHIELD!', PALETTE.accent, 1.15);
            events |= EVENT_PUMPKIN;
          }
          continue;
        }

        // Hazard: Oven, Cleaver, or Fork
        const hazardBox = getObstacleHitbox(item);

        // Close-call dodge detection
        if (!item.dodged && (item.kind === KIND_CLEAVER || item.kind === KIND_FORK || item.kind === KIND_OVEN)) {
          const nearX = hurtbox.x < hazardBox.x + hazardBox.width + CLOSE_DODGE_MARGIN &&
            hurtbox.x + hurtbox.width + CLOSE_DODGE_MARGIN > hazardBox.x;
          const nearY = hurtbox.y < hazardBox.y + hazardBox.height + CLOSE_DODGE_MARGIN &&
            hurtbox.y + hurtbox.height + CLOSE_DODGE_MARGIN > hazardBox.y;
          if (nearX && nearY && !overlaps(hurtbox, hazardBox)) {
            item.dodged = true;
            state.closeDodges += 1;
            const dodgeBonus = (item.kind === KIND_OVEN ? 30 : 20) * state.combo;
            state.score += dodgeBonus;
            state.comboTimer = Math.max(state.comboTimer, COMBO.timeout * 0.8);
            spawnPopup(effects, footX, player.y - 24, `CLOSE! +${dodgeBonus}`, PALETTE.muted, 0.95);
            events |= EVENT_DODGE;
          }
        }

        if (!overlaps(hurtbox, hazardBox)) continue;

        // Hazard hit!
        const isOven = item.kind === KIND_OVEN;
        item.active = false;
        if (player.shield > 0) {
          player.shield = 0;
          player.invulnerable = PHYSICS.invulnerable * 0.6;
          addShake(effects, 0.5, PALETTE.accent, 0.30);
          spawnFeatherBurst(effects, footX, footY - 24, 14, random);
          spawnPopup(effects, footX, player.y - 20, 'SHIELD SAVED!', PALETTE.accent, 1.1);
          events |= isOven ? EVENT_HIT | EVENT_OVEN_HIT : EVENT_HIT;
        } else if (player.invulnerable === 0) {
          state.lives -= 1;
          state.combo = 1;
          state.comboTimer = 0;
          player.invulnerable = PHYSICS.invulnerable;
          player.stumbleTimer = PHYSICS.stumbleSlowTime;
          farmer.gap = Math.max(0, farmer.gap - FARMER_CFG.hitGapPenalty);
          addShake(effects, 0.85, PALETTE.danger, 0.45);
          spawnFeatherBurst(effects, footX, footY - 24, 18, random);
          if (isOven) spawnSizzleSparks(effects, footX, footY - 20, 18, random);
          spawnPopup(effects, footX, player.y - 22, isOven ? 'SIZZLE!' : 'OUCH!', PALETTE.danger, 1.2);
          events |= isOven ? EVENT_HIT | EVENT_OVEN_HIT : EVENT_HIT;
        }
      }

      // Passive distance score trickle
      state.score += Math.round(dt * 12);

      // Lose condition: out of feathers OR cornered by Farmer
      if (state.lives <= 0 || farmer.gap <= 0) {
        state.caughtByFarmer = farmer.gap <= 0;
        events |= EVENT_OVER;
      } else if (!state.won && state.distance >= ESCAPE_GOAL_DISTANCE) {
        state.won = true;
        state.distance = ESCAPE_GOAL_DISTANCE;
        events |= EVENT_WIN;
      }
    }

    stepEffects(effects, dt);
    return events;
  }

  reset();
  return { state, reset, step };
}
