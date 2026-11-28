// 4-layer Thanksgiving autumn parallax backdrop from Farmyard to Grand Kitchen.

import { ESCAPE_GOAL_DISTANCE, FIELD, PALETTE, STAGES } from './config.js';

export function createBackdrop() {
  const leaves = [];
  for (let i = 0; i < 30; i += 1) {
    const h1 = Math.abs(Math.sin(i * 12.9898 + 1.2) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(i * 78.233 + 3.4) * 29431.1234) % 1;
    leaves.push({
      x: h1 * FIELD.width,
      y: h2 * FIELD.groundY,
      size: 5 + (i % 5) * 2,
      speedX: 35 + (i % 4) * 18,
      speedY: 28 + (i % 6) * 12,
      color: PALETTE.leaves[i % PALETTE.leaves.length],
      angle: h1 * Math.PI * 2,
      spin: (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 3) * 0.6),
    });
  }

  return function drawBackdrop(ctx, state) {
    const stage = STAGES[state.stageIndex];
    const scrollPx = state.distance * 10;

    // Layer 0: Autumn Sunset / Kitchen Hearth Sky
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, stage.skyTop);
    sky.addColorStop(1, stage.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Harvest Sun (Farmyard/Orchard) or Hearth Glow (Pantry/Kitchen)
    ctx.fillStyle = state.stageIndex < 2 ? 'rgba(253, 224, 71, 0.22)' : 'rgba(249, 115, 22, 0.20)';
    ctx.beginPath();
    ctx.arc(980, 165, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = state.stageIndex < 2 ? 'rgba(254, 240, 138, 0.45)' : 'rgba(251, 146, 60, 0.35)';
    ctx.beginPath();
    ctx.arc(980, 165, 62, 0, Math.PI * 2);
    ctx.fill();

    // Layer 1: Distant rolling hills (0.12x parallax)
    const farShift = (scrollPx * 0.12) % 320;
    ctx.fillStyle = stage.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = -320; x <= FIELD.width + 320; x += 160) {
      const hx = x - farShift;
      const hy = FIELD.groundY - 125 - Math.sin((x + farShift) * 0.01) * 28;
      ctx.quadraticCurveTo(hx + 80, hy - 35, hx + 160, hy);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();

    // Layer 2: Midground silhouettes (0.35x parallax)
    const midShift = (scrollPx * 0.35) % 420;
    ctx.fillStyle = stage.hillNear;
    for (let x = -420; x <= FIELD.width + 420; x += 420) {
      const bx = x - midShift;
      if (state.stageIndex < 2) {
        // Barn & Silo silhouette
        ctx.fillRect(bx + 60, FIELD.groundY - 140, 120, 140);
        ctx.beginPath();
        ctx.moveTo(bx + 50, FIELD.groundY - 140);
        ctx.lineTo(bx + 120, FIELD.groundY - 195);
        ctx.lineTo(bx + 190, FIELD.groundY - 140);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(bx + 190, FIELD.groundY - 170, 38, 170);
        // Autumn tree
        ctx.beginPath();
        ctx.arc(bx + 320, FIELD.groundY - 115, 52, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(bx + 312, FIELD.groundY - 90, 16, 90);
      } else {
        // Kitchen Pantry Arches & Hanging Copper Pots
        ctx.fillRect(bx + 20, FIELD.groundY - 220, 32, 220);
        ctx.fillRect(bx + 360, FIELD.groundY - 220, 32, 220);
        ctx.fillRect(bx + 20, FIELD.groundY - 230, 372, 24);
        // Hanging pan silhouettes
        ctx.fillRect(bx + 140, FIELD.groundY - 206, 4, 34);
        ctx.beginPath();
        ctx.arc(bx + 142, FIELD.groundY - 160, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(bx + 250, FIELD.groundY - 206, 4, 48);
        ctx.beginPath();
        ctx.arc(bx + 252, FIELD.groundY - 145, 22, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Layer 3: Fence posts (Farmyard) / Wainscoting (Kitchen) (0.65x parallax)
    const railShift = (scrollPx * 0.65) % 90;
    ctx.fillStyle = 'rgba(26, 12, 4, 0.35)';
    if (state.stageIndex < 2) {
      ctx.fillRect(0, FIELD.groundY - 46, FIELD.width, 6);
      ctx.fillRect(0, FIELD.groundY - 24, FIELD.width, 6);
      for (let x = -90; x < FIELD.width + 90; x += 90) {
        ctx.fillRect(x - railShift, FIELD.groundY - 56, 10, 56);
      }
    } else {
      ctx.fillRect(0, FIELD.groundY - 72, FIELD.width, 6);
      for (let x = -90; x < FIELD.width + 90; x += 90) {
        ctx.fillRect(x - railShift, FIELD.groundY - 72, 6, 72);
      }
    }

    // Drifting Autumn Leaves
    for (let i = 0; i < leaves.length; i += 1) {
      const leaf = leaves[i];
      ctx.save();
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(leaf.angle);
      ctx.fillStyle = leaf.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, leaf.size, leaf.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      leaf.x -= (leaf.speedX + state.scrollSpeed * 0.25) * (1 / 60);
      leaf.y += leaf.speedY * (1 / 60);
      leaf.angle += leaf.spin * (1 / 60);
      if (leaf.x < -20) leaf.x = FIELD.width + 20;
      if (leaf.y > FIELD.groundY) leaf.y = -10;
    }

    // Approaching Freedom Gate near 2500m
    if (state.distance >= ESCAPE_GOAL_DISTANCE - 140) {
      const gateX = 1120 + (ESCAPE_GOAL_DISTANCE - state.distance) * 8;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.beginPath();
      ctx.roundRect(gateX - 18, FIELD.groundY - 190, 116, 190, [58, 58, 0, 0]);
      ctx.fill();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.stroke();
    }

    // Layer 4: Scrolling Ground / Kitchen Tiles (1.0x)
    ctx.fillStyle = stage.ground;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = stage.groundTrim;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);

    const tileShift = scrollPx % 64;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    for (let x = -64; x < FIELD.width + 64; x += 64) {
      ctx.fillRect(x - tileShift, FIELD.groundY + 12, 32, FIELD.height - FIELD.groundY - 12);
    }
  };
}
