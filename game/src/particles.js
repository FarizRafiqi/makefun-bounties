// Object-pooled particle system, floating score/alert popups, and camera screen shake.

import { PALETTE } from './config.js';

const PARTICLE_POOL = 220;
const POPUP_POOL = 24;

export function createEffects() {
  const particles = [];
  for (let i = 0; i < PARTICLE_POOL; i += 1) {
    particles.push({
      active: false,
      type: 'feather',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 6,
      life: 0,
      maxLife: 1,
      angle: 0,
      spin: 0,
      color: '#fbbf24',
    });
  }

  const popups = [];
  for (let i = 0; i < POPUP_POOL; i += 1) {
    popups.push({
      active: false,
      x: 0,
      y: 0,
      vy: -55,
      text: '',
      color: '#fef3c7',
      life: 0,
      maxLife: 0.9,
      scale: 1,
    });
  }

  return {
    particles,
    popups,
    shakeTrauma: 0,
    flashColor: '#ef4444',
    flashAlpha: 0,
  };
}

export function resetEffects(fx) {
  for (let i = 0; i < fx.particles.length; i += 1) fx.particles[i].active = false;
  for (let i = 0; i < fx.popups.length; i += 1) fx.popups[i].active = false;
  fx.shakeTrauma = 0;
  fx.flashAlpha = 0;
}

function allocParticle(fx) {
  for (let i = 0; i < fx.particles.length; i += 1) {
    if (!fx.particles[i].active) return fx.particles[i];
  }
  return null;
}

export function spawnFeatherBurst(fx, x, y, count, random) {
  for (let i = 0; i < count; i += 1) {
    const p = allocParticle(fx);
    if (!p) break;
    const angle = random() * Math.PI * 2;
    const speed = 70 + random() * 220;
    p.active = true;
    p.type = 'feather';
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed - 40;
    p.vy = Math.sin(angle) * speed - 120;
    p.size = 6 + random() * 5;
    p.life = 0.55 + random() * 0.45;
    p.maxLife = p.life;
    p.angle = random() * Math.PI * 2;
    p.spin = (random() - 0.5) * 9;
    p.color = PALETTE.turkeyTail[Math.floor(random() * PALETTE.turkeyTail.length)];
  }
}

export function spawnDustPuff(fx, x, y, count, random) {
  for (let i = 0; i < count; i += 1) {
    const p = allocParticle(fx);
    if (!p) break;
    p.active = true;
    p.type = 'dust';
    p.x = x + (random() - 0.5) * 24;
    p.y = y - random() * 6;
    p.vx = -60 - random() * 90;
    p.vy = -15 - random() * 45;
    p.size = 5 + random() * 6;
    p.life = 0.35 + random() * 0.25;
    p.maxLife = p.life;
    p.angle = 0;
    p.spin = 0;
    p.color = '#fde68a';
  }
}

export function spawnSizzleSparks(fx, x, y, count, random) {
  for (let i = 0; i < count; i += 1) {
    const p = allocParticle(fx);
    if (!p) break;
    const angle = -Math.PI * random();
    const speed = 90 + random() * 240;
    p.active = true;
    p.type = 'ember';
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed - 40;
    p.size = 3 + random() * 4;
    p.life = 0.40 + random() * 0.35;
    p.maxLife = p.life;
    p.angle = 0;
    p.spin = 0;
    p.color = random() < 0.5 ? '#f97316' : '#fde047';
  }
}

export function spawnCollectSparkle(fx, x, y, color, count, random) {
  for (let i = 0; i < count; i += 1) {
    const p = allocParticle(fx);
    if (!p) break;
    const angle = (i / Math.max(1, count)) * Math.PI * 2 + random() * 0.5;
    const speed = 55 + random() * 110;
    p.active = true;
    p.type = 'sparkle';
    p.x = x;
    p.y = y;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed - 20;
    p.size = 4 + random() * 4;
    p.life = 0.35 + random() * 0.25;
    p.maxLife = p.life;
    p.angle = random() * Math.PI;
    p.spin = 4;
    p.color = color;
  }
}

export function spawnPopup(fx, x, y, text, color = '#fef3c7', scale = 1) {
  for (let i = 0; i < fx.popups.length; i += 1) {
    const pop = fx.popups[i];
    if (!pop.active) {
      pop.active = true;
      pop.x = x;
      pop.y = y;
      pop.vy = -60;
      pop.text = text;
      pop.color = color;
      pop.life = 0.85;
      pop.maxLife = 0.85;
      pop.scale = scale;
      return;
    }
  }
}

export function addShake(fx, trauma, flashColor = null, flashAlpha = 0) {
  fx.shakeTrauma = Math.min(1, Math.max(fx.shakeTrauma, trauma));
  if (flashColor && flashAlpha > fx.flashAlpha) {
    fx.flashColor = flashColor;
    fx.flashAlpha = flashAlpha;
  }
}

export function stepEffects(fx, dt) {
  if (fx.shakeTrauma > 0) fx.shakeTrauma = Math.max(0, fx.shakeTrauma - 2.6 * dt);
  if (fx.flashAlpha > 0) fx.flashAlpha = Math.max(0, fx.flashAlpha - 1.8 * dt);

  for (let i = 0; i < fx.particles.length; i += 1) {
    const p = fx.particles[i];
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    if (p.type === 'feather') {
      p.vy += 240 * dt;
      p.vx *= Math.pow(0.25, dt);
      p.x += (p.vx + Math.sin(p.life * 14) * 35) * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    } else if (p.type === 'ember') {
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    } else {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
    }
  }

  for (let i = 0; i < fx.popups.length; i += 1) {
    const pop = fx.popups[i];
    if (!pop.active) continue;
    pop.life -= dt;
    if (pop.life <= 0) {
      pop.active = false;
      continue;
    }
    pop.y += pop.vy * dt;
  }
}
