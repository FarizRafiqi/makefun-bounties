// Keyboard and pointer input for Turkey Escape.
// Supports horizontal movement, jump/double-jump/flutter glide, duck/hide, pause, mute, and gobble.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_JUMP = 4;
export const ACTION_MUTE = 8;
export const ACTION_GOBBLE = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['ArrowUp', 'KeyW', 'Space']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const GOBBLE = new Set(['KeyG']);

export function createInput(target) {
  let left = false;
  let right = false;
  let jumpHeld = false;
  let duckHeld = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (JUMP.has(event.code)) {
      jumpHeld = true;
      if (!event.repeat) {
        actions |= ACTION_JUMP;
        if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      }
    } else if (DUCK.has(event.code)) {
      duckHeld = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (GOBBLE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_GOBBLE;
    } else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (JUMP.has(event.code)) jumpHeld = false;
    else if (DUCK.has(event.code)) duckHeld = false;
  });

  window.addEventListener('blur', () => {
    left = false;
    right = false;
    jumpHeld = false;
    duckHeld = false;
  });

  target.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    const rect = target.getBoundingClientRect();
    const relY = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
    if (event.button === 2 || relY > 0.72) {
      duckHeld = true;
    } else {
      jumpHeld = true;
      actions |= ACTION_JUMP;
    }
  });

  window.addEventListener('pointerup', () => {
    jumpHeld = false;
    duckHeld = false;
  });

  window.addEventListener('pointercancel', () => {
    jumpHeld = false;
    duckHeld = false;
  });

  return {
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    isJumpHeld() {
      return jumpHeld;
    },
    isDuckHeld() {
      return duckHeld;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
