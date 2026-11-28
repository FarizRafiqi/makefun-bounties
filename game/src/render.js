// Canvas rendering engine for Turkey Escape Game.
// Renders rich Thanksgiving atmosphere, detailed animated turkey, diverse hazards, particles, and HUD.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_KNIFE, KIND_FORK, KIND_OVEN, KIND_CORN, KIND_PUMPKIN } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 120, line: 36, bottom: 80 };
const LIFE_SIZE = 24;
const LIFE_GAP = 10;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('Score ');
  const levelLabel = cachedLabel('Stage ');
  const finalLabel = cachedLabel('Final Score: ');
  const bestLabel = cachedLabel('High Score: ');

  // Procedural drifting background autumn leaves
  const leaves = [];
  for (let i = 0; i < 28; i += 1) {
    leaves.push({
      x: Math.random() * FIELD.width,
      y: Math.random() * FIELD.height,
      size: 5 + Math.random() * 8,
      speedX: 20 + Math.random() * 40,
      speedY: 35 + Math.random() * 55,
      color: PALETTE.leaves[i % PALETTE.leaves.length],
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 3,
    });
  }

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

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = 'normal') {
    const key = `${weight} ${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** Carving knife with steel shine and rivet handle */
  function drawKnife(item) {
    const handleH = item.height * 0.35;
    const cx = item.x + item.width / 2;

    // Wooden handle
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(cx - 6, item.y, 12, handleH);

    // Steel blade
    context.fillStyle = PALETTE.knifeSteel;
    context.beginPath();
    context.moveTo(item.x, item.y + handleH);
    context.lineTo(item.x + item.width, item.y + handleH);
    context.lineTo(cx, item.y + item.height);
    context.closePath();
    context.fill();

    // Steel shine line
    context.fillStyle = PALETTE.knifeGleam;
    context.fillRect(cx - 1, item.y + handleH + 2, 2, item.height - handleH - 6);
  }

  /** Carving fork with shiny steel prongs */
  function drawFork(item) {
    const handleH = item.height * 0.4;
    const cx = item.x + item.width / 2;

    // Handle
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(cx - 4, item.y, 8, handleH);

    // Base crossbar
    context.fillStyle = PALETTE.forkSteel;
    context.fillRect(item.x, item.y + handleH, item.width, 5);

    // Tines (prongs)
    const prongW = 4;
    context.fillRect(item.x, item.y + handleH, prongW, item.height - handleH);
    context.fillRect(cx - prongW / 2, item.y + handleH, prongW, item.height - handleH);
    context.fillRect(item.x + item.width - prongW, item.y + handleH, prongW, item.height - handleH);
  }

  /** Heavy wood/iron roasting oven with interior fire glow */
  function drawOven(item) {
    const cx = item.x + item.width / 2;

    // Ground impact warning shadow
    const shadowAlpha = Math.min(0.6, Math.max(0.1, item.y / FIELD.groundY));
    context.fillStyle = `rgba(15, 23, 42, ${shadowAlpha})`;
    context.beginPath();
    context.ellipse(cx, FIELD.groundY - 4, item.width * 0.45, 6, 0, 0, Math.PI * 2);
    context.fill();

    // Cast iron oven body
    context.fillStyle = PALETTE.ovenIron;
    context.beginPath();
    context.roundRect(item.x, item.y, item.width, item.height, 8);
    context.fill();

    // Fiery hot glow inside
    context.fillStyle = PALETTE.ovenGlow;
    context.beginPath();
    context.roundRect(item.x + 8, item.y + 8, item.width - 16, item.height - 16, 4);
    context.fill();

    // Warning grill bars
    context.fillStyle = '#0f172a';
    for (let bx = item.x + 18; bx < item.x + item.width - 12; bx += 14) {
      context.fillRect(bx, item.y + 8, 4, item.height - 16);
    }
  }

  /** Golden corn cob with green husks */
  function drawCorn(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;

    // Green husks
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.ellipse(cx, cy + 4, item.width * 0.45, item.height * 0.6, 0.25, 0, Math.PI * 2);
    context.fill();

    // Golden kernels
    context.fillStyle = PALETTE.cornKernels;
    context.beginPath();
    context.ellipse(cx, cy, item.width * 0.35, item.height * 0.48, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** Golden Thanksgiving Pumpkin powerup */
  function drawPumpkin(item) {
    const cx = item.x + item.width / 2;
    const cy = item.y + item.height / 2;

    // Green stem
    context.fillStyle = PALETTE.pumpkinStem;
    context.fillRect(cx - 3, item.y, 6, 8);

    // Glowing pumpkin body
    context.fillStyle = PALETTE.pumpkinBody;
    context.beginPath();
    context.ellipse(cx, cy + 3, item.width * 0.48, item.height * 0.42, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** Detailed Thanksgiving Turkey with tail feathers, wattle, beak, eye, and running legs */
  function drawTurkey(player, elapsed) {
    const cx = player.x + player.width / 2;
    const base = player.y + player.height;
    const facing = player.facing || 1;

    // Feather Shield Aura
    if (player.shield > 0) {
      context.fillStyle = PALETTE.shieldGlow;
      context.beginPath();
      context.arc(cx, base - 24, player.width * 0.75, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 3;
      context.stroke();
    }

    // Layered fan tail feathers
    for (let i = 0; i < PALETTE.turkeyTail.length; i += 1) {
      const radius = player.width * (0.68 - i * 0.08);
      context.fillStyle = PALETTE.turkeyTail[i];
      context.beginPath();
      context.arc(cx - facing * 12, base - 16, radius, Math.PI * 0.9, 0.1);
      context.fill();
    }

    // Turkey plump body
    context.fillStyle = PALETTE.turkeyBody;
    context.beginPath();
    context.ellipse(cx, base - 16, player.width * 0.34, player.height * 0.55, 0, 0, Math.PI * 2);
    context.fill();

    // Wing
    context.fillStyle = PALETTE.turkeyWing;
    context.beginPath();
    context.ellipse(cx - facing * 6, base - 14, player.width * 0.22, player.height * 0.32, facing * 0.2, 0, Math.PI * 2);
    context.fill();

    // Neck & Head (Blue wild turkey head)
    const headX = cx + facing * 20;
    const headY = base - 38;
    context.fillStyle = PALETTE.turkeyHead;
    context.beginPath();
    context.arc(headX, headY, 11, 0, Math.PI * 2);
    context.fill();

    // Eye
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(headX + facing * 3, headY - 2, 3.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#0f172a';
    context.beginPath();
    context.arc(headX + facing * 4, headY - 2, 1.8, 0, Math.PI * 2);
    context.fill();

    // Red wattle & snood
    context.fillStyle = PALETTE.turkeyWattle;
    context.beginPath();
    context.ellipse(headX + facing * 6, headY + 8, 4.5, 9, 0.2, 0, Math.PI * 2);
    context.fill();

    // Golden Beak
    context.fillStyle = PALETTE.turkeyBeak;
    context.beginPath();
    context.moveTo(headX + facing * 8, headY - 3);
    context.lineTo(headX + facing * 19, headY + 2);
    context.lineTo(headX + facing * 8, headY + 5);
    context.closePath();
    context.fill();

    // Running legs
    context.fillStyle = PALETTE.turkeyFeet;
    const legWobble = Math.sin(elapsed * 18) * 8;
    context.fillRect(cx - 8, base - 4, 4, 8 + legWobble);
    context.fillRect(cx + 4, base - 4, 4, 8 - legWobble);
  }

  function drawBackground(elapsed) {
    // Autumn Sunset Sky Gradient
    const skyGrad = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    skyGrad.addColorStop(0, PALETTE.skyTop);
    skyGrad.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = skyGrad;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Drifting Autumn Leaves
    for (const leaf of leaves) {
      context.save();
      context.translate(leaf.x, leaf.y);
      context.rotate(leaf.angle);
      context.fillStyle = leaf.color;
      context.beginPath();
      context.ellipse(0, 0, leaf.size, leaf.size * 0.5, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();

      leaf.x += leaf.speedX * (1 / 60);
      leaf.y += leaf.speedY * (1 / 60);
      leaf.angle += leaf.spin * (1 / 60);
      if (leaf.x > FIELD.width + 20) leaf.x = -20;
      if (leaf.y > FIELD.groundY) leaf.y = -10;
    }

    // Barn Ground
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTrim;
    context.fillRect(0, FIELD.groundY, FIELD.width, 8);
  }

  function drawField(state) {
    drawBackground(state.elapsed);

    // Falling items
    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      if (item.kind === KIND_CORN) drawCorn(item);
      else if (item.kind === KIND_PUMPKIN) drawPumpkin(item);
      else if (item.kind === KIND_FORK) drawFork(item);
      else if (item.kind === KIND_OVEN) drawOven(item);
      else drawKnife(item);
    }

    // Player rendering with invulnerability blink
    const player = state.player;
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      drawTurkey(player, state.elapsed);
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';

    // Score & Combo
    text(scoreLabel(state.score), 28, 20, 26, PALETTE.text, 'left', 'bold');
    if (state.combo > 1) {
      text(`COMBO x${state.combo}!`, 28, 52, 22, PALETTE.accent, 'left', 'bold');
    }

    // Stage
    text(levelLabel(state.level), FIELD.width / 2, 20, 26, PALETTE.text, 'center', 'bold');
    text(`Distance: ${state.distance}m`, FIELD.width / 2, 52, 20, PALETTE.muted, 'center');

    // Lives (Turkey Feathers)
    const firstLife = FIELD.width - 28 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('Feathers:', firstLife - 14, 20, 24, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      context.fillStyle = life < state.lives ? PALETTE.turkeyTail[1] : '#334155';
      context.beginPath();
      context.arc(firstLife + life * (LIFE_SIZE + LIFE_GAP) + LIFE_SIZE / 2, 32, LIFE_SIZE / 2, 0, Math.PI * 2);
      context.fill();
    }

    if (state.player.shield > 0) {
      text(`FEATHER SHIELD: ${state.player.shield.toFixed(1)}s`, FIELD.width - 28, 56, 18, PALETTE.accent, 'right', 'bold');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;

    // Panel box with Thanksgiving autumn styling
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelBorder;
    context.lineWidth = 4;
    context.stroke();

    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 42, PALETTE.accent, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.text, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 24, PALETTE.cornKernels, 'center', 'bold');
  }

  const TITLE_LINES = [
    'Escape the Thanksgiving feast!',
    'Dodge Carving Knives, Forks & Heavy Roasting Ovens.',
    'Catch Sweet Corn & Golden Pumpkins for Combos!',
    'Controls: ← → or A / D to steer • P to pause',
  ];
  const PAUSED_LINES = ['The dinner bell is on hold.', 'Take a breath and plan your escape route.'];
  const OVER_LINES = ['', '', '', ''];

  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawField(state);

    if (screen === SCREEN_TITLE) {
      drawPanel('TURKEY ESCAPE', TITLE_LINES, 'Press SPACE or Click to Escape!');
      return;
    }

    drawHud(state);

    if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `Distance: ${state.distance}m  •  Max Combo: x${state.maxCombo}`;
      OVER_LINES[3] = `Sweet Corn Gathered: ${state.cornCount}`;
      const overTitle = state.won ? 'ESCAPED TO FREEDOM!' : 'CAUGHT FOR DINNER!';
      const overPrompt = state.won ? 'Press SPACE to Run as a Free Turkey!' : 'Press SPACE or Click to Run Again';
      drawPanel(overTitle, OVER_LINES, overPrompt);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
