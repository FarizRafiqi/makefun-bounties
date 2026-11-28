// Master canvas renderer for Turkey Escape Game.
// Coordinates parallax backdrop, camera shake, sprites, HUD, and Title/Pause/End overlays.

import { ESCAPE_GOAL_DISTANCE, FARMER_CFG, FIELD, FONT, LIVES, PALETTE } from './config.js';
import { createBackdrop } from './backdrop.js';
import { drawEffects, drawFarmer, drawObstacle, drawTurkey } from './sprites.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 740, top: 108, line: 34, bottom: 76 };

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const drawBackdrop = createBackdrop();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight = 'normal') {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function drawHud(state, muted) {
    ctx.textBaseline = 'top';

    // Top-Left: Score & Corn Multiplier
    text(`Score ${state.score}`, 26, 18, 28, PALETTE.text, 'left', 'bold');
    if (state.combo > 1) {
      text(`CORN x${state.combo}!`, 26, 52, 22, PALETTE.accent, 'left', 'bold');
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(26, 78, 120, 6);
      ctx.fillStyle = PALETTE.cornKernels;
      ctx.fillRect(26, 78, 120 * Math.min(1, state.comboTimer / 3.2), 6);
    }

    // Top-Center: Stage & Escape Progress Bar
    text(state.stageName, FIELD.width / 2, 18, 22, PALETTE.text, 'center', 'bold');
    const barW = 320;
    const barX = (FIELD.width - barW) / 2;
    const progress = Math.min(1, state.distance / ESCAPE_GOAL_DISTANCE);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.roundRect(barX, 48, barW, 14, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.roundRect(barX, 48, Math.max(12, barW * progress), 14, 7);
    ctx.fill();
    text(`${Math.floor(state.distance)}m / ${ESCAPE_GOAL_DISTANCE}m`, FIELD.width / 2, 68, 16, PALETTE.muted, 'center', 'bold');

    // Farmer proximity warning
    if (state.farmer.gap < 34) {
      const warn = state.farmer.gap < 18 ? 'FARMER RIGHT BEHIND YOU!' : 'Farmer Closing In!';
      text(warn, FIELD.width / 2, 92, 16, PALETTE.danger, 'center', 'bold');
    }

    // Top-Right: Feather Lives, Shield, Mute hint
    const firstX = FIELD.width - 28 - LIVES * 32;
    text('Feathers:', firstX - 12, 20, 22, PALETTE.text, 'right', 'bold');
    for (let i = 0; i < LIVES; i += 1) {
      const fx = firstX + i * 32 + 12;
      ctx.save();
      ctx.translate(fx, 32);
      ctx.rotate(-0.4);
      ctx.fillStyle = i < state.lives ? PALETTE.turkeyTail[i + 1] : '#334155';
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    text(muted ? 'Sound: OFF [M]' : 'Sound: ON [M]', FIELD.width - 28, 52, 15, PALETTE.muted, 'right');
    if (state.player.shield > 0) {
      text(`SHIELD: ${state.player.shield.toFixed(1)}s`, FIELD.width - 28, 72, 17, PALETTE.cornKernels, 'right', 'bold');
    }
  }

  function drawPanel(title, lines, prompt, offsetY = 0) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2 + offsetY;

    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, PANEL.width, height, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelBorder;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 66, 42, PALETTE.accent, 'center', 'bold');
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line, 20, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 32, 23, PALETTE.cornKernels, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Outrun the Farmer from the Autumn Farmyard to the Grand Kitchen!',
    'Move: A/D or ←/→  •  Jump / Double Jump / Hold Flutter: W/↑/Space',
    'Duck & Hide behind Haybales: S/↓  •  Gobble: G  •  Mute: M',
    'Dodge Roasting Ovens, Cleavers & Forks — Chain Golden Corn!',
  ];
  const PAUSED_LINES = ['The Thanksgiving timer is paused.', 'Catch your breath and plan your next flutter.'];

  function draw(state, screen, best, muted = false) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const shake = state.effects.shakeTrauma * state.effects.shakeTrauma;
    const ox = shake > 0 ? Math.sin(state.elapsed * 73) * 14 * shake : 0;
    const oy = shake > 0 ? Math.cos(state.elapsed * 91) * 14 * shake : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + ox * view.scale, view.y + oy * view.scale);

    drawBackdrop(ctx, state);

    // Draw Farmer behind Turkey & Props
    drawFarmer(ctx, state.farmer, state.elapsed);

    for (let i = 0; i < state.items.length; i += 1) {
      const item = state.items[i];
      if (item.active) drawObstacle(ctx, item);
    }

    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 12) % 2 === 1) {
      drawTurkey(ctx, player, state.farmer, state.elapsed);
    }

    drawEffects(ctx, state.effects);

    // Flash vignette
    if (state.effects.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = state.effects.flashAlpha;
      ctx.strokeStyle = state.effects.flashColor;
      ctx.lineWidth = 28;
      ctx.strokeRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
    }

    if (screen === SCREEN_TITLE) {
      drawPanel('TURKEY ESCAPE', TITLE_LINES, 'Press SPACE or Click to Run!', -36);
      return;
    }

    drawHud(state, muted);

    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', PAUSED_LINES, 'Press P or Esc to Resume');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        `Final Score: ${state.score}   •   Best Score: ${best}`,
        `Distance Escaped: ${Math.floor(state.distance)}m / ${ESCAPE_GOAL_DISTANCE}m`,
        `Golden Corn: ${state.cornCount}   •   Max Multiplier: x${state.maxCombo}`,
        `Close Dodges: ${state.closeDodges}`,
      ];
      const title = state.won
        ? 'ESCAPED TO FREEDOM!'
        : state.caughtByFarmer
          ? 'CAUGHT BY THE FARMER!'
          : 'CAUGHT FOR DINNER!';
      const prompt = state.won ? 'Press SPACE or Click to Run Again!' : 'Press SPACE or Click to Try Again!';
      drawPanel(title, lines, prompt);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
