// world.js — the junkyard lot: its statics, its demo scene, its goals.
// The world owns the ground, the walls, the pedestal and the basket, and it
// watches the two goals: knock the golden star off its pedestal, and roll a
// barrel into the basket. Score lives here, and so does the reset.

import { PhysicsWorld } from './physics.js';
import {
  makeBeam,
  makePlank,
  makeCrate,
  makeBall,
  makeWheel,
  makeRope,
  makeBalloon,
  makeWreckingBall,
  makeBarrel,
  makeStar,
  makeCart,
  spawnBody,
  despawnBody,
} from './parts.js';
import { buildDemoScene } from './demo.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_TOP = 648;

export class JunkyardWorld {
  constructor(seed = 1337) {
    this.physics = new PhysicsWorld(WORLD_WIDTH, WORLD_HEIGHT, { seed });
    this.score = 0;
    this.starsDown = 0;
    this.barrelsScored = 0;
    this.brokenLinks = 0;
    this.bombsUsed = 0;
    this.star = null;
    this.starHomeX = 0;
    this.starHomeY = 0;
    this.pedestal = null;
    this.basket = null;
    this.events = []; // { kind, x, y, at } — the renderer turns these into fx
    this.buildStatics();
    this.physics.onLinkBreak = (link) => {
      this.brokenLinks++;
      this.events.push({ kind: 'snap', x: (link.a.x + link.b.x) / 2, y: (link.a.y + link.b.y) / 2, at: this.physics.stepCount });
    };
    this.physics.onHardImpact = (point, strength) => {
      if (strength > 14) {
        this.events.push({ kind: 'dust', x: point.x, y: point.y, at: this.physics.stepCount, strength });
      }
    };
  }

  /** Ground, side walls, pedestal and basket: the shapes that never move. */
  buildStatics() {
    const p = this.physics;
    p.addBox(-60, GROUND_TOP, WORLD_WIDTH + 120, 120, { friction: 0.6, label: 'ground' });
    p.addBox(-60, -40, 60, WORLD_HEIGHT + 120, { friction: 0.4, label: 'wall-left' });
    p.addBox(WORLD_WIDTH, -40, 60, WORLD_HEIGHT + 120, { friction: 0.4, label: 'wall-right' });
    // The star's pedestal, on the left: a rusty plinth the star rests on.
    this.pedestal = p.addBox(150, GROUND_TOP - 96, 84, 96, { friction: 0.5, label: 'pedestal' });
    // The basket, on the right: an open steel bin barrels roll into.
    this.basket = { x: 1050, y: GROUND_TOP - 64, w: 110, h: 64 };
    p.addBox(this.basket.x, this.basket.y + 52, this.basket.w, 12, { friction: 0.5, label: 'basket-floor' });
    p.addBox(this.basket.x - 10, this.basket.y, 10, 64, { friction: 0.4, label: 'basket-left' });
    p.addBox(this.basket.x + this.basket.w, this.basket.y, 10, 64, { friction: 0.4, label: 'basket-right' });
    // The crane rail across the top right, the wrecking ball hangs from it.
    p.addRail(880, 96, 1180, 96, { radius: 7, label: 'crane' });
    p.addBox(880, 60, 14, 44, { friction: 0.3, label: 'crane-post' });
    p.addBox(1166, 60, 14, 44, { friction: 0.3, label: 'crane-post' });
    // Two trestle posts holding the suspension deck's pinned ends.
    this.trestleL = p.addBox(520, 500, 24, 148, { friction: 0.5, label: 'trestle-left' });
    this.trestleR = p.addBox(836, 500, 24, 148, { friction: 0.5, label: 'trestle-right' });
    // A pier under the deck's middle: it halves the span the chain must hold.
    this.pier = p.addBox(678, 530, 24, 118, { friction: 0.5, label: 'pier' });
  }

  /** Empty the dynamic world (statics stay) and rebuild the demo scene. */
  resetToDemo() {
    this.physics.clearDynamic();
    this.score = 0;
    this.starsDown = 0;
    this.barrelsScored = 0;
    this.brokenLinks = 0;
    this.bombsUsed = 0;
    this.events = [];
    buildDemoScene(this);
  }

  /** Clear everything the player built, keep the statics and the star. */
  clearPlayerParts() {
    for (const body of [...this.physics.bodies]) {
      if (body.meta.demo) continue;
      despawnBody(this.physics, body);
    }
  }

  /** Place a fresh part of `tool` at (x, y), or along a drag for beams. */
  placePart(tool, x, y, dragStart = null) {
    const w = this.physics;
    let body = null;
    if (tool === 'beam' && dragStart) body = makeBeam(w, dragStart.x, dragStart.y, x, y);
    else if (tool === 'plank' && dragStart) body = makePlank(w, dragStart.x, dragStart.y, x, y);
    else if (tool === 'rope' && dragStart) body = makeRope(w, dragStart.x, dragStart.y, x, y, 6);
    else if (tool === 'crate') body = makeCrate(w, x, y, 46);
    else if (tool === 'ball') body = makeBall(w, x, y, 22);
    else if (tool === 'wheel') body = makeWheel(w, x, y, 18);
    else if (tool === 'barrel') body = makeBarrel(w, x, y, 20);
    else if (tool === 'balloon') body = makeBalloon(w, x, y + 40);
    else if (tool === 'wrecking') body = makeWreckingBall(w, x, y - 170, 170, 30);
    if (!body) return null;
    return spawnBody(w, body);
  }

  /** Watch the goals after each step; returns new events for the renderer. */
  updateGoals() {
    const fresh = [];
    if (this.star && !this.star.meta.down) {
      const sp = this.star.points[0];
      // Off the pedestal means clearly displaced: 45px sideways is past
      // the pedestal's edge, 25px down is off its top. A star merely
      // nudged on its plinth does not count.
      const fell =
        Math.abs(sp.x - this.starHomeX) > 45 ||
        sp.y > this.starHomeY + 25 ||
        sp.y > GROUND_TOP - 20;
      if (fell) {
        this.star.meta.down = true;
        this.starsDown++;
        this.score += 100;
        fresh.push({ kind: 'star', x: sp.x, y: sp.y, at: this.physics.stepCount });
      }
    }
    for (const body of this.physics.bodies) {
      if (body.type !== 'barrel' || body.meta.scored) continue;
      const p = body.points[0];
      const b = this.basket;
      const inside = p.x > b.x + 6 && p.x < b.x + b.w - 6 && p.y > b.y + 8 && p.y < b.y + b.h;
      if (inside) {
        body.meta.scored = true;
        this.barrelsScored++;
        this.score += 50;
        fresh.push({ kind: 'basket', x: p.x, y: p.y, at: this.physics.stepCount });
      }
    }
    return fresh;
  }

  /** The state line the header shows. */
  statusText() {
    const star = this.star && this.star.meta.down ? 'STAR DOWN!' : 'Star on pedestal';
    return `Score ${this.score} · ${star} · Barrels in basket ${this.barrelsScored} · Joints snapped ${this.brokenLinks}`;
  }
}
