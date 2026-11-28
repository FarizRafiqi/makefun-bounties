// Player physics & hitbox logic for Turkey Escape.
// Implements horizontal steering, jump (coyote time + jump buffer + variable height),
// mid-air double jump, hold-to-flutter glide, duck/crouch-hide, and forgiving hitboxes.

import {
  EVENT_DOUBLE_JUMP,
  EVENT_DUCK,
  EVENT_FLUTTER_FLAP,
  EVENT_JUMP,
  EVENT_LAND,
  FIELD,
  PHYSICS,
} from './config.js';

export function createPlayer() {
  return {
    x: 340,
    y: FIELD.groundY - PHYSICS.standHeight,
    vy: 0,
    width: PHYSICS.baseWidth,
    height: PHYSICS.standHeight,
    facing: 1,
    grounded: true,
    isDucking: false,
    isFluttering: false,
    isHidden: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    airJumpsLeft: PHYSICS.maxAirJumps,
    flutterTimeLeft: PHYSICS.flutterMaxTime,
    flapTimer: 0,
    invulnerable: 0,
    shield: 0,
    stumbleTimer: 0,
    scaleX: 1,
    scaleY: 1,
  };
}

export function resetPlayer(player) {
  player.x = 340;
  player.height = PHYSICS.standHeight;
  player.y = FIELD.groundY - player.height;
  player.vy = 0;
  player.facing = 1;
  player.grounded = true;
  player.isDucking = false;
  player.isFluttering = false;
  player.isHidden = false;
  player.coyoteTimer = PHYSICS.coyoteTime;
  player.jumpBufferTimer = 0;
  player.airJumpsLeft = PHYSICS.maxAirJumps;
  player.flutterTimeLeft = PHYSICS.flutterMaxTime;
  player.flapTimer = 0;
  player.invulnerable = 0;
  player.shield = 0;
  player.stumbleTimer = 0;
  player.scaleX = 1;
  player.scaleY = 1;
}

/** Step player physics; returns bitflags for audio/particle triggers. */
export function stepPlayer(player, input, dt) {
  let events = 0;
  const wasGrounded = player.grounded;
  const wasDucking = player.isDucking;

  if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
  if (player.shield > 0) player.shield = Math.max(0, player.shield - dt);
  if (player.stumbleTimer > 0) player.stumbleTimer = Math.max(0, player.stumbleTimer - dt);

  // Duck / crouch-hide (anchored to bottom so feet stay on ground)
  const wantDuck = Boolean(input.duckHeld);
  player.isDucking = wantDuck && player.grounded;
  const targetHeight = player.isDucking ? PHYSICS.duckHeight : PHYSICS.standHeight;
  if (player.height !== targetHeight) {
    const bottom = player.y + player.height;
    player.height = targetHeight;
    player.y = bottom - player.height;
  }
  if (player.isDucking && !wasDucking) {
    player.scaleX = 1.24;
    player.scaleY = 0.72;
    events |= EVENT_DUCK;
  }

  // Horizontal movement
  const dir = input.direction || 0;
  if (dir !== 0) {
    player.facing = dir;
    let speed = PHYSICS.moveSpeed;
    if (!player.grounded) speed *= PHYSICS.airControlMult;
    if (player.isDucking) speed *= PHYSICS.duckSpeedMult;
    player.x = Math.min(PHYSICS.maxX, Math.max(PHYSICS.minX, player.x + dir * speed * dt));
  }

  // Jump buffer & execution
  if (input.jumpPressed) {
    player.jumpBufferTimer = PHYSICS.jumpBuffer;
  } else if (player.jumpBufferTimer > 0) {
    player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
  }

  if (player.jumpBufferTimer > 0) {
    if (player.grounded || player.coyoteTimer > 0) {
      player.vy = PHYSICS.jumpVelocity;
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      player.isDucking = false;
      player.height = PHYSICS.standHeight;
      player.scaleX = 0.78;
      player.scaleY = 1.26;
      events |= EVENT_JUMP;
    } else if (player.airJumpsLeft > 0) {
      player.vy = PHYSICS.doubleJumpVelocity;
      player.airJumpsLeft -= 1;
      player.jumpBufferTimer = 0;
      player.isDucking = false;
      player.height = PHYSICS.standHeight;
      player.scaleX = 0.82;
      player.scaleY = 1.22;
      events |= EVENT_DOUBLE_JUMP;
    }
  }

  // Variable jump height cut
  if (!input.jumpHeld && player.vy < -180) {
    player.vy *= Math.pow(PHYSICS.jumpCutMult, dt * 15);
  }

  // Fast-fall if holding duck in midair
  if (wantDuck && !player.grounded) {
    player.isFluttering = false;
    player.vy = Math.min(820, player.vy + 1600 * dt);
  } else if (!player.grounded && input.jumpHeld && player.vy > 0 && player.flutterTimeLeft > 0) {
    // Hold-to-Flutter Glide
    player.isFluttering = true;
    player.flutterTimeLeft = Math.max(0, player.flutterTimeLeft - dt);
    player.vy = Math.min(PHYSICS.flutterMaxFall, player.vy + PHYSICS.flutterGravity * dt);
    player.flapTimer += dt;
    if (player.flapTimer >= 0.14) {
      player.flapTimer -= 0.14;
      events |= EVENT_FLUTTER_FLAP;
    }
  } else {
    player.isFluttering = false;
    const gravityMult = player.vy > 0 ? PHYSICS.fallGravityMult : 1;
    player.vy += PHYSICS.gravity * gravityMult * dt;
  }

  // Integrate vertical position
  player.y += player.vy * dt;
  const floorY = FIELD.groundY - player.height;

  if (player.y >= floorY) {
    player.y = floorY;
    player.vy = 0;
    player.grounded = true;
    player.coyoteTimer = PHYSICS.coyoteTime;
    player.airJumpsLeft = PHYSICS.maxAirJumps;
    player.flutterTimeLeft = PHYSICS.flutterMaxTime;
    player.isFluttering = false;
    if (!wasGrounded) {
      player.scaleX = 1.26;
      player.scaleY = 0.74;
      events |= EVENT_LAND;
    }
  } else {
    player.grounded = false;
    if (player.coyoteTimer > 0) {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }
  }

  // Smooth squash & stretch recovery
  const recover = Math.min(1, 10 * dt);
  player.scaleX += (1 - player.scaleX) * recover;
  player.scaleY += (1 - player.scaleY) * recover;

  return events;
}

/** Forgiving hurtbox inset from visual sprite bounds. */
export function getPlayerHitbox(player) {
  if (player.isDucking) {
    return {
      x: player.x + 12,
      y: player.y + 6,
      width: player.width - 24,
      height: player.height - 8,
    };
  }
  return {
    x: player.x + 14,
    y: player.y + 8,
    width: player.width - 28,
    height: player.height - 10,
  };
}

/** Slightly expanded pickup box for Golden Corn & Pumpkin collectibles. */
export function getPlayerPickupBox(player) {
  return {
    x: player.x - 8,
    y: player.y - 8,
    width: player.width + 16,
    height: player.height + 16,
  };
}
