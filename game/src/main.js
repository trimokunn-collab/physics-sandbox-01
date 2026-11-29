// main.js — RUNTUH! boots here: the loop, the modes, the toolbar, the mouse.
// Build mode pauses the world so parts land exactly where aimed; Play mode
// runs the verlet steps and lets the player throw, bomb and watch things
// fall. The URL query ?shot=cover|collapse|toolbar|result stages one fixed
// scene for the screenshots, so every shot is reproducible.

import { JunkyardWorld, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';
import { Renderer, burstDust, burstSplinters, burstConfetti } from './render.js';
import { SoundBank } from './audio.js';
import { InputController, TOOLS, snapToGrid } from './input.js';
import { despawnBody } from './parts.js';

const STEP = 1 / 60;

export class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.canvas.width = WORLD_WIDTH;
    this.canvas.height = WORLD_HEIGHT;
    this.yard = new JunkyardWorld(1337);
    this.yard.resetToDemo();
    this.renderer = new Renderer(this.canvas);
    this.sound = new SoundBank();
    this.mode = 'play';
    this.tool = 'beam';
    this.mouse = null;
    this.dragStart = null;
    this.grabbed = null;
    this.frozen = false; // staged screenshots stop the loop after their moment
    this.scoreEl = document.getElementById('score');
    this.modeEl = document.getElementById('mode');
    this.hintEl = document.getElementById('hint');
    this.buildToolbar();
    this.input = new InputController(this.canvas, this);
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.updateHud();
    this.stageShot();
    requestAnimationFrame((t) => this.loop(t));
  }

  buildToolbar() {
    const bar = document.getElementById('toolbar');
    for (const tool of TOOLS) {
      const btn = document.createElement('button');
      btn.className = 'tool';
      btn.dataset.tool = tool.id;
      btn.title = `${tool.label} — ${tool.hint}`;
      btn.innerHTML = `<b>${tool.label}</b><span>${tool.key.toUpperCase()}</span>`;
      btn.addEventListener('click', () => {
        this.sound.ensure();
        this.selectTool(tool.id);
      });
      bar.appendChild(btn);
    }
    const actions = [
      { id: 'play', label: '⏸ Pause', key: 'Space', run: () => this.togglePlay() },
      { id: 'reset', label: '↺ Reset', key: 'R', run: () => this.resetScene() },
      { id: 'clear', label: '✕ Clear', key: 'C', run: () => this.clearPlayer() },
      { id: 'mute', label: '♪ Sound', key: 'M', run: () => this.toggleMute() },
    ];
    for (const action of actions) {
      const btn = document.createElement('button');
      btn.className = 'tool action';
      btn.id = `btn-${action.id}`;
      btn.title = `${action.label} — ${action.key}`;
      btn.innerHTML = `<b>${action.label}</b><span>${action.key}</span>`;
      btn.addEventListener('click', () => {
        this.sound.ensure();
        action.run();
      });
      bar.appendChild(btn);
    }
    this.refreshToolbar();
  }

  refreshToolbar() {
    for (const btn of document.querySelectorAll('#toolbar .tool[data-tool]')) {
      btn.classList.toggle('selected', btn.dataset.tool === this.tool);
    }
    const playBtn = document.getElementById('btn-play');
    if (playBtn) playBtn.innerHTML = this.mode === 'play' ? '<b>⏸ Pause</b><span>Space</span>' : '<b>▶ Play</b><span>Space</span>';
  }

  selectTool(toolId) {
    this.tool = toolId;
    this.dragStart = null;
    this.grabbed = null;
    this.sound.click();
    const tool = TOOLS.find((t) => t.id === toolId);
    if (tool && this.hintEl) this.hintEl.textContent = tool.hint;
    this.refreshToolbar();
  }

  togglePlay() {
    this.mode = this.mode === 'play' ? 'build' : 'play';
    this.sound.click();
    this.updateHud();
    this.refreshToolbar();
  }

  resetScene() {
    this.yard.resetToDemo();
    this.dragStart = null;
    this.grabbed = null;
    this.frozen = false;
    this.sound.click();
    this.updateHud();
  }

  clearPlayer() {
    this.yard.clearPlayerParts();
    this.sound.click();
    this.updateHud();
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    const btn = document.getElementById('btn-mute');
    if (btn) btn.innerHTML = muted ? '<b>♪ Muted</b><span>M</span>' : '<b>♪ Sound</b><span>M</span>';
  }

  handleKey(key) {
    const tool = TOOLS.find((t) => t.key === key);
    if (tool) {
      this.sound.ensure();
      this.selectTool(tool.id);
      return;
    }
    if (key === 'r') this.resetScene();
    else if (key === 'c') this.clearPlayer();
    else if (key === 'm') this.toggleMute();
  }

  updateHud() {
    if (this.scoreEl) this.scoreEl.textContent = this.yard.statusText();
    if (this.modeEl) {
      this.modeEl.textContent = this.mode === 'play' ? '▶ PLAY' : '❚❚ BUILD';
      this.modeEl.className = this.mode === 'play' ? 'mode play' : 'mode build';
    }
  }

  mouseDown(pos) {
    if (this.frozen) return;
    if (this.tool === 'bomb') {
      this.explodeAt(pos.x, pos.y);
      return;
    }
    if (this.tool === 'eraser') {
      this.eraseAt(pos.x, pos.y);
      return;
    }
    if (this.tool === 'move') {
      const p = this.yard.physics.nearestPoint(pos.x, pos.y, 46);
      if (p && !p.pinned) this.grabbed = p;
      return;
    }
    if (this.tool === 'beam' || this.tool === 'plank' || this.tool === 'rope') {
      this.dragStart = { x: snapToGrid(pos.x), y: snapToGrid(pos.y) };
      return;
    }
    const placed = this.yard.placePart(this.tool, snapToGrid(pos.x), snapToGrid(pos.y));
    if (placed) this.sound.click();
  }

  mouseMove(pos, down) {
    this.mouse = pos;
    if (!pos) return;
    if (this.grabbed) {
      const dx = pos.x - this.grabbed.x;
      const dy = pos.y - this.grabbed.y;
      this.grabbed.x = pos.x;
      this.grabbed.y = pos.y;
      this.grabbed.px = pos.x - dx;
      this.grabbed.py = pos.y - dy;
    }
  }

  mouseUp(pos, downPos) {
    if (this.grabbed) {
      this.grabbed = null;
      return;
    }
    if (this.dragStart && pos) {
      const end = { x: snapToGrid(pos.x), y: snapToGrid(pos.y) };
      const len = Math.hypot(end.x - this.dragStart.x, end.y - this.dragStart.y);
      if (len > 24) {
        const placed = this.yard.placePart(this.tool, end.x, end.y, this.dragStart);
        if (placed) this.sound.click();
      }
      this.dragStart = null;
    }
  }

  eraseAt(x, y) {
    const p = this.yard.physics.nearestPoint(x, y, 42);
    if (!p || !p.body) return;
    const body = p.body;
    if (body.meta.demo && body.type === 'star') return; // the star stays
    burstSplinters(this.renderer.particles, p.x, p.y, 6);
    despawnBody(this.yard.physics, body);
    this.sound.snap();
    this.updateHud();
  }

  explodeAt(x, y) {
    const hit = this.yard.physics.explode(x, y, 110, 30);
    this.yard.bombsUsed++;
    burstDust(this.renderer.particles, x, y, 26, 1.4);
    burstSplinters(this.renderer.particles, x, y, 10);
    this.renderer.addShake(9);
    this.sound.boom();
    if (hit.length > 0) this.updateHud();
  }

  /** One frame: step the physics at a fixed rate, then draw. */
  loop(now) {
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    if (!this.frozen && this.mode === 'play') {
      this.accumulator += dt;
      let steps = 0;
      while (this.accumulator >= STEP && steps < 4) {
        this.yard.physics.step(STEP);
        this.accumulator -= STEP;
        steps++;
      }
      if (steps === 4) this.accumulator = 0;
      this.handleWorldEvents();
      this.updateWheelSpin(dt);
    }
    const ghostValid = this.mouse
      ? this.mouse.x >= 0 && this.mouse.x <= WORLD_WIDTH && this.mouse.y >= 0 && this.mouse.y <= WORLD_HEIGHT
      : false;
    this.renderer.draw({
      yard: this.yard,
      mode: this.mode,
      tool: this.tool,
      mouse: this.mouse,
      dragStart: this.dragStart,
      ghostValid,
    });
    requestAnimationFrame((t) => this.loop(t));
  }

  /** Turn the world's raw events into dust, sound, shake and banners. */
  handleWorldEvents() {
    const yard = this.yard;
    while (yard.events.length > 0) {
      const event = yard.events.shift();
      if (event.kind === 'snap') {
        burstSplinters(this.renderer.particles, event.x, event.y, 7);
        this.renderer.addShake(2.5);
        this.sound.snap();
      } else if (event.kind === 'dust') {
        burstDust(this.renderer.particles, event.x, event.y, 3, Math.min(1.5, event.strength / 14));
        this.sound.thunk(event.strength);
      }
    }
    for (const event of yard.updateGoals()) {
      if (event.kind === 'star') {
        burstConfetti(this.renderer.particles, event.x, event.y, 48);
        this.renderer.showBanner('STAR DOWN!', '+100 — knock every star off its pedestal');
        this.renderer.addShake(6);
        this.sound.fanfare();
      } else if (event.kind === 'basket') {
        burstConfetti(this.renderer.particles, event.x, event.y, 24);
        this.renderer.showBanner('IN THE BASKET!', '+50 — barrels love the basket');
        this.sound.fanfare();
      }
      this.updateHud();
    }
  }

  updateWheelSpin(dt) {
    for (const body of this.yard.physics.bodies) {
      if (body.type === 'wheel') {
        const p = body.points[0];
        body.meta.spin += ((p.x - p.px) / Math.max(1, body.meta.radius)) * dt * 60 * 0.05;
      } else if (body.type === 'cart') {
        const wl = body.meta.wheelL;
        const wr = body.meta.wheelR;
        body.meta.spinL += ((wl.x - wl.px) / body.meta.wheelRadius) * dt * 3;
        body.meta.spinR += ((wr.x - wr.px) / body.meta.wheelRadius) * dt * 3;
      }
    }
  }

  /** Stage one fixed scene for the screenshots (?shot=…&seed=… in the URL). */
  stageShot() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (!shot) return;
    const seed = Number(params.get('seed') || 1337);
    this.yard = new JunkyardWorld(seed);
    this.yard.resetToDemo();
    if (shot === 'cover') {
      // Two and a half seconds in: ball mid-swing, cart on the bridge.
      this.runSteps(150);
      this.frozen = true;
    } else if (shot === 'collapse') {
      // Set off a charge under the tower and catch it mid-collapse: crates
      // mid-air, joints snapping, dust everywhere. A gentler blast than the
      // bomb button's, so the debris stays local and the star stays put.
      this.yard.physics.explode(420, 580, 90, 18);
      this.runSteps(30);
      this.frozen = true;
    } else if (shot === 'toolbar') {
      // Build mode, beam tool, a ghost beam half-drawn over the gap.
      this.mode = 'build';
      this.tool = 'beam';
      this.mouse = { x: 690, y: 470 };
      this.dragStart = { x: 560, y: 500 };
      this.refreshToolbar();
      this.updateHud();
      this.frozen = true;
    } else if (shot === 'result') {
      // Drop a ball straight onto the star, then freeze on the banner.
      const ball = this.yard.placePart('ball', 205, 340);
      if (ball) {
        const p = ball.points[0];
        p.px = p.x;
        p.py = p.y;
      }
      let steps = 0;
      while (!this.yard.star.meta.down && steps < 300) {
        this.yard.physics.step(STEP);
        this.handleWorldEvents();
        steps++;
      }
      this.runSteps(45);
      this.frozen = true;
    }
    this.updateHud();
    window.__shotDone = true;
  }

  /** Step the world N times, draining its events as we go. */
  runSteps(count) {
    for (let i = 0; i < count; i++) {
      this.yard.physics.step(STEP);
      this.handleWorldEvents();
      this.updateWheelSpin(STEP);
    }
  }
}

new Game();
