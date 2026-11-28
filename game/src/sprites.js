// Vector sprite rendering for Turkey, Pursuing Farmer, Hazards, Collectibles, Cover, and Particles.

import { FIELD, KIND_CLEAVER, KIND_CORN, KIND_COVER, KIND_FORK, KIND_OVEN, KIND_PUMPKIN, PALETTE } from './config.js';

export function drawTurkey(ctx, player, farmer, elapsed) {
  const cx = player.x + player.width / 2;
  const base = player.y + player.height;
  const facing = player.facing || 1;
  const isSurge = farmer.state === 'SURGE';

  // Ground shadow
  const airRatio = Math.max(0.35, 1 - (FIELD.groundY - base) / 260);
  ctx.fillStyle = `rgba(15, 10, 5, ${0.35 * airRatio})`;
  ctx.beginPath();
  ctx.ellipse(cx, FIELD.groundY + 3, player.width * 0.42 * airRatio, 6 * airRatio, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, base);
  ctx.scale(player.scaleX, player.scaleY);
  if (player.isHidden) ctx.globalAlpha = 0.72;

  // Feather Shield Aura
  if (player.shield > 0) {
    ctx.fillStyle = PALETTE.shieldGlow;
    ctx.beginPath();
    ctx.arc(0, -player.height * 0.52, player.width * 0.78, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const duckScale = player.isDucking ? 0.62 : 1;

  // Layered fan tail feathers
  for (let i = 0; i < PALETTE.turkeyTail.length; i += 1) {
    const radius = player.width * (0.64 - i * 0.08) * (player.isDucking ? 0.75 : 1);
    ctx.fillStyle = PALETTE.turkeyTail[i];
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-facing * 12, -16 * duckScale, radius, Math.PI * 0.88, 0.12);
    ctx.fill();
    if (i === 0) ctx.stroke();
  }

  // Plump body
  ctx.fillStyle = PALETTE.turkeyBody;
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, -16 * duckScale, player.width * 0.34, player.height * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated flapping wing when airborne/fluttering
  const wingFlap = player.isFluttering ? Math.sin(elapsed * 42) * 0.75 : player.grounded ? 0.15 : -0.35;
  ctx.save();
  ctx.translate(-facing * 4, -18 * duckScale);
  ctx.rotate(facing * wingFlap);
  ctx.fillStyle = PALETTE.turkeyWing;
  ctx.beginPath();
  ctx.ellipse(0, 4, player.width * 0.22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Neck & Head
  const headX = facing * (player.isDucking ? 24 : 20);
  const headY = player.isDucking ? -18 : -40;
  ctx.fillStyle = PALETTE.turkeyHead;
  ctx.beginPath();
  ctx.arc(headX, headY, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive eye (wide panic when farmer surges)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(headX + facing * 3, headY - 2, isSurge ? 4.8 : 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(headX + facing * 4, headY - 2, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Red wattle
  ctx.fillStyle = PALETTE.turkeyWattle;
  ctx.beginPath();
  ctx.ellipse(headX + facing * 6, headY + 8, 4.2, 8.5, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Golden Beak
  ctx.fillStyle = PALETTE.turkeyBeak;
  ctx.beginPath();
  ctx.moveTo(headX + facing * 8, headY - 3);
  ctx.lineTo(headX + facing * 20, headY + 2);
  ctx.lineTo(headX + facing * 8, headY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Running legs
  if (!player.isDucking) {
    ctx.fillStyle = PALETTE.turkeyFeet;
    const legWobble = player.grounded ? Math.sin(elapsed * 22) * 7 : -4;
    ctx.fillRect(-8, -5, 4, 8 + legWobble * 0.5);
    ctx.fillRect(4, -5, 4, 8 - legWobble * 0.5);
  }

  ctx.restore();
}

export function drawFarmer(ctx, farmer, elapsed) {
  const x = farmer.x;
  const base = FIELD.groundY;
  const stride = Math.sin(elapsed * 14) * 8;
  const isSurge = farmer.state === 'SURGE';

  // Lantern Search Cone
  if (farmer.beamActive) {
    ctx.save();
    ctx.fillStyle = isSurge ? PALETTE.searchConeSurge : PALETTE.searchCone;
    ctx.beginPath();
    ctx.moveTo(x + farmer.width - 4, base - 64);
    ctx.lineTo(x + farmer.width + farmer.beamReach, base - 190);
    ctx.lineTo(x + farmer.width + farmer.beamReach, base);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, base);
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 2.5;

  // Boots & Legs
  ctx.fillStyle = '#451a03';
  ctx.fillRect(14 + stride * 0.6, -24, 13, 24);
  ctx.fillRect(34 - stride * 0.6, -24, 13, 24);

  // Overalls & Plaid Shirt
  ctx.fillStyle = PALETTE.farmerShirt;
  ctx.beginPath();
  ctx.roundRect(10, -78, 46, 42, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.farmerOveralls;
  ctx.beginPath();
  ctx.roundRect(12, -56, 42, 34, 6);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = PALETTE.farmerSkin;
  ctx.beginPath();
  ctx.arc(33, -92, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Angry eyes & brow
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(36, -96, 4, 4);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(32, -101);
  ctx.lineTo(44, -97);
  ctx.stroke();

  // Straw Hat
  ctx.fillStyle = PALETTE.farmerHat;
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(33, -104, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(18, -121, 30, 17, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.farmerHatBand;
  ctx.fillRect(18, -110, 30, 5);

  // Raised Pitchfork / Lantern arm
  ctx.strokeStyle = PALETTE.knifeHandle;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(48, -62);
  ctx.lineTo(68, -96);
  ctx.stroke();
  ctx.fillStyle = PALETTE.forkSteel;
  ctx.fillRect(62, -110, 12, 4);
  ctx.fillRect(62, -122, 3, 12);
  ctx.fillRect(71, -122, 3, 12);

  // Alert "!" or Search "?" indicator
  if (isSurge) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPOTTED!', 33, -134);
  } else if (farmer.alertMeter > 0.15) {
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(12, -134, 42 * farmer.alertMeter, 6);
    ctx.strokeRect(12, -134, 42, 6);
  }

  ctx.restore();
}

export function drawObstacle(ctx, item) {
  if (item.kind === KIND_CORN) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(item.phase) * 3;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
    ctx.beginPath();
    ctx.arc(cx, cy, item.width * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cornHusk;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, item.width * 0.44, item.height * 0.56, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.cornKernels;
    ctx.beginPath();
    ctx.ellipse(cx, cy, item.width * 0.34, item.height * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (item.kind === KIND_PUMPKIN) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2 + Math.sin(item.phase) * 4;
    ctx.fillStyle = 'rgba(249, 115, 22, 0.30)';
    ctx.beginPath();
    ctx.arc(cx, cy, item.width * 0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pumpkinStem;
    ctx.fillRect(cx - 3, cy - item.height / 2 - 2, 6, 8);
    ctx.fillStyle = PALETTE.pumpkinBody;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, item.width * 0.48, item.height * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (item.kind === KIND_COVER) {
    ctx.fillStyle = item.variant === 'barrel' ? '#78350f' : PALETTE.haybale;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(item.x, item.y, item.width, item.height, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.haybaleBand;
    ctx.fillRect(item.x + 14, item.y + 2, 6, item.height - 4);
    ctx.fillRect(item.x + item.width - 20, item.y + 2, 6, item.height - 4);
    return;
  }

  if (item.kind === KIND_OVEN) {
    const cx = item.x + item.width / 2;
    if (item.telegraph > 0) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, FIELD.groundY - 2, item.width * 0.52, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = PALETTE.ovenIron;
    ctx.strokeStyle = PALETTE.outline;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(item.x, item.y, item.width, item.height, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.ovenGlow;
    ctx.beginPath();
    ctx.roundRect(item.x + 8, item.y + 8, item.width - 16, item.height - 16, 4);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    for (let bx = item.x + 18; bx < item.x + item.width - 14; bx += 14) {
      ctx.fillRect(bx, item.y + 8, 4, item.height - 16);
    }
    return;
  }

  if (item.kind === KIND_FORK) {
    if (item.variant === 'thrown') {
      const pointingRight = item.vx > 0;
      ctx.fillStyle = PALETTE.knifeHandle;
      ctx.fillRect(pointingRight ? item.x : item.x + item.width * 0.4, item.y + 8, item.width * 0.6, 7);
      ctx.fillStyle = PALETTE.forkSteel;
      const headX = pointingRight ? item.x + item.width * 0.58 : item.x;
      ctx.fillRect(headX, item.y, 4, item.height);
      ctx.fillRect(pointingRight ? headX : item.x, item.y, item.width * 0.42, 4);
      ctx.fillRect(pointingRight ? headX : item.x, item.y + item.height - 4, item.width * 0.42, 4);
    } else {
      const cx = item.x + item.width / 2;
      ctx.fillStyle = PALETTE.knifeHandle;
      ctx.fillRect(cx - 4, item.y, 8, item.height * 0.4);
      ctx.fillStyle = PALETTE.forkSteel;
      ctx.fillRect(item.x, item.y + item.height * 0.4, item.width, 5);
      ctx.fillRect(item.x, item.y + item.height * 0.4, 4, item.height * 0.6);
      ctx.fillRect(cx - 2, item.y + item.height * 0.4, 4, item.height * 0.6);
      ctx.fillRect(item.x + item.width - 4, item.y + item.height * 0.4, 4, item.height * 0.6);
    }
    return;
  }

  // Falling Cleaver
  const cx = item.x + item.width / 2;
  if (item.telegraph > 0) {
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, item.y + item.height);
    ctx.lineTo(cx, FIELD.groundY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = PALETTE.knifeHandle;
  ctx.fillRect(cx - 6, item.y, 12, item.height * 0.34);
  ctx.fillStyle = PALETTE.knifeSteel;
  ctx.strokeStyle = PALETTE.outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(item.x, item.y + item.height * 0.34);
  ctx.lineTo(item.x + item.width, item.y + item.height * 0.34);
  ctx.lineTo(cx, item.y + item.height);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.knifeGleam;
  ctx.fillRect(cx - 1, item.y + item.height * 0.38, 2, item.height * 0.48);
}

export function drawEffects(ctx, fx) {
  for (let i = 0; i < fx.particles.length; i += 1) {
    const p = fx.particles[i];
    if (!p.active) continue;
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;

    if (p.type === 'feather') {
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'sparkle') {
      ctx.fillRect(-p.size, -1.5, p.size * 2, 3);
      ctx.fillRect(-1.5, -p.size, 3, p.size * 2);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (let i = 0; i < fx.popups.length; i += 1) {
    const pop = fx.popups[i];
    if (!pop.active) continue;
    const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${Math.round(18 * pop.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#180d08';
    ctx.lineWidth = 4;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }
}
