// Farmer Pursuer AI for Turkey Escape.
// Chases from the left edge, sweeps a lantern search cone, spots upright turkeys,
// lunges/surges forward while throwing forks, and catches the turkey if gap reaches 0.

import { EVENT_SPOTTED, FARMER_CFG, FIELD } from './config.js';

export function createFarmer() {
  return {
    x: FARMER_CFG.minRenderX,
    y: FIELD.groundY - FARMER_CFG.height,
    width: FARMER_CFG.width,
    height: FARMER_CFG.height,
    gap: FARMER_CFG.startGap,
    state: 'CHASE', // 'CHASE' | 'SEARCH' | 'SURGE'
    cycleTimer: 2.5,
    surgeTimer: 0,
    alertMeter: 0,
    beamActive: false,
    beamReach: 440,
    throwQueued: false,
  };
}

export function resetFarmer(farmer) {
  farmer.gap = FARMER_CFG.startGap;
  farmer.state = 'CHASE';
  farmer.cycleTimer = 2.5;
  farmer.surgeTimer = 0;
  farmer.alertMeter = 0;
  farmer.beamActive = false;
  farmer.throwQueued = false;
  farmer.x = mapGapToRenderX(farmer.gap);
}

function mapGapToRenderX(gap) {
  const t = Math.max(0, Math.min(1, gap / FARMER_CFG.maxGap));
  return FARMER_CFG.maxRenderX - t * (FARMER_CFG.maxRenderX - FARMER_CFG.minRenderX);
}

/** Step farmer pursuit, searchlight detection, and surge behavior. */
export function stepFarmer(farmer, player, state, dt, harmless) {
  let events = 0;

  if (harmless) {
    farmer.beamActive = true;
    farmer.x = mapGapToRenderX(farmer.gap);
    return 0;
  }

  // Gap recovery when turkey sprints ahead or chains Golden Corn combos
  const sprintingRight = player.x > 620 && !player.stumbleTimer;
  if (sprintingRight) {
    farmer.gap = Math.min(FARMER_CFG.maxGap, farmer.gap + FARMER_CFG.outrunRecoverRate * dt);
  }
  if (state.combo >= 3) {
    farmer.gap = Math.min(FARMER_CFG.maxGap, farmer.gap + 1.4 * dt);
  }

  if (farmer.state === 'SURGE') {
    farmer.surgeTimer -= dt;
    farmer.beamActive = true;
    farmer.gap = Math.max(0, farmer.gap - FARMER_CFG.surgeCloseRate * dt);
    if (farmer.surgeTimer <= 0) {
      farmer.state = 'CHASE';
      farmer.alertMeter = 0;
      farmer.cycleTimer = FARMER_CFG.searchCycle;
    }
  } else {
    farmer.gap = Math.max(0, farmer.gap - FARMER_CFG.baseCloseRate * dt);
    farmer.cycleTimer -= dt;

    if (farmer.state === 'CHASE' && farmer.cycleTimer <= 0) {
      farmer.state = 'SEARCH';
      farmer.cycleTimer = FARMER_CFG.searchDuration;
      farmer.beamActive = true;
    } else if (farmer.state === 'SEARCH') {
      farmer.beamActive = true;
      const inBeamX = player.x < farmer.x + farmer.width + farmer.beamReach;
      const inBeamY = player.y + player.height > FIELD.groundY - 190;

      if (inBeamX && inBeamY && !player.isHidden && !player.isDucking) {
        farmer.alertMeter = Math.min(1, farmer.alertMeter + FARMER_CFG.alertBuildRate * dt);
        if (farmer.alertMeter >= 1) {
          farmer.state = 'SURGE';
          farmer.surgeTimer = FARMER_CFG.surgeDuration;
          farmer.throwQueued = true;
          events |= EVENT_SPOTTED;
        }
      } else {
        farmer.alertMeter = Math.max(0, farmer.alertMeter - FARMER_CFG.alertDecayRate * dt);
      }

      if (farmer.cycleTimer <= 0 && farmer.state === 'SEARCH') {
        farmer.state = 'CHASE';
        farmer.beamActive = false;
        farmer.cycleTimer = FARMER_CFG.searchCycle;
      }
    } else {
      farmer.beamActive = false;
      farmer.alertMeter = Math.max(0, farmer.alertMeter - FARMER_CFG.alertDecayRate * dt);
    }
  }

  farmer.x = mapGapToRenderX(farmer.gap);
  return events;
}
