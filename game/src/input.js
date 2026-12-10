// Keyboard and mouse input: movement keys, tool shortcuts, clicks on the canvas.
// The game reads this each frame; overlays (shop, calendar, help) take their own keys.
import { CROP_ORDER, TOOLS } from './config.js';

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(), // keys pressed since the last frame was consumed
    mouse: { x: 0, y: 0, clicked: false, tile: null },
  };
}

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!e.repeat) input.pressed.add(e.key.toLowerCase());
    input.keys.add(e.key.toLowerCase());
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.key.toLowerCase());
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.clicked = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function endFrameInput(input) {
  input.pressed.clear();
  input.mouse.clicked = false;
}

/** Movement vector from WASD / arrow keys, normalised. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
  if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
  if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

/** Apply number-key tool selection and Q seed cycling; returns the key handled, if any. */
export function toolKeys(input, state) {
  for (const tool of TOOLS) {
    if (input.pressed.has(tool.key)) {
      state.tool = tool.id;
      return tool.id;
    }
  }
  if (input.pressed.has('q')) {
    const i = CROP_ORDER.indexOf(state.seedPick);
    state.seedPick = CROP_ORDER[(i + 1) % CROP_ORDER.length];
    return 'seed-cycle';
  }
  return null;
}
