// input.js — mouse, touch and keyboard, translated into game calls.
// Pointer events cover mouse and touch alike. The controller only converts
// screen coordinates into world coordinates and forwards keys; the game in
// main.js decides what a click means for the selected tool.

export const SNAP = 20;

export function snapToGrid(value) {
  return Math.round(value / SNAP) * SNAP;
}

/** Convert a pointer event into world coordinates on the canvas. */
export function eventToWorld(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
  const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  return { x, y };
}

export class InputController {
  /** `game` is the object in main.js that answers mouseDown/move/up and keys. */
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.down = false;
    this.downPos = null;
    this.attach();
  }

  attach() {
    const canvas = this.canvas;
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.game.sound.ensure();
      this.down = true;
      this.downPos = eventToWorld(canvas, event);
      this.game.mouseDown(this.downPos, event);
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
      const pos = eventToWorld(canvas, event);
      this.game.mouseMove(pos, this.down, event);
    });
    canvas.addEventListener('pointerup', (event) => {
      const pos = eventToWorld(canvas, event);
      this.down = false;
      this.game.mouseUp(pos, this.downPos, event);
      this.downPos = null;
    });
    canvas.addEventListener('pointerleave', () => {
      this.game.mouseMove(null, false);
    });
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      const key = event.key.toLowerCase();
      if (key === ' ') {
        event.preventDefault();
        this.game.togglePlay();
        return;
      }
      this.game.handleKey(key, event);
    });
    window.addEventListener('blur', () => {
      this.down = false;
      this.downPos = null;
      this.game.mouseMove(null, false);
    });
  }
}

/** The toolbar's tools, in order: key, id, label, hint. */
export const TOOLS = [
  { key: '1', id: 'move', label: 'Move', hint: 'Drag parts around' },
  { key: '2', id: 'beam', label: 'Beam', hint: 'Drag to set a steel beam' },
  { key: '3', id: 'plank', label: 'Plank', hint: 'Drag to set a wood plank' },
  { key: '4', id: 'crate', label: 'Crate', hint: 'Click to drop a crate' },
  { key: '5', id: 'ball', label: 'Ball', hint: 'Click to drop a ball' },
  { key: '6', id: 'wheel', label: 'Wheel', hint: 'Click to drop a wheel' },
  { key: '7', id: 'rope', label: 'Rope', hint: 'Drag to hang a rope' },
  { key: '8', id: 'balloon', label: 'Balloon', hint: 'Click: balloon + crate' },
  { key: '9', id: 'wrecking', label: 'Wrecking', hint: 'Click: hang a wrecking ball' },
  { key: '0', id: 'barrel', label: 'Barrel', hint: 'Click to drop a barrel' },
  { key: 'b', id: 'bomb', label: 'Bomb', hint: 'Click to blow things up' },
  { key: 'e', id: 'eraser', label: 'Eraser', hint: 'Click a part to remove it' },
];
