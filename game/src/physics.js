// physics.js — the verlet engine for RUNTUH!
// A small hand-rolled physics world: point masses, distance constraints that
// can snap under strain, circles that bump into each other, and static boxes
// and rails for the ground, walls and the crane. No library, no engine: every
// rule below is written for this game, so the sandbox stays predictable and
// the simulation stays fair when a tower comes down on a cart.

/** A tiny deterministic random source, so a staged scene plays the same twice. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One simulated point: a mass with a previous position (verlet integration). */
export class SimPoint {
  constructor(x, y, opts = {}) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.mass = opts.mass ?? 1;
    this.invMass = this.mass > 0 ? 1 / this.mass : 0;
    this.radius = opts.radius ?? 0;
    this.pinned = opts.pinned ?? false;
    this.lift = opts.lift ?? 0; // negative gravity, for balloons
    this.friction = opts.friction ?? 0.4;
    this.bounce = opts.bounce ?? 0.15;
    this.body = null; // set by addBody: the part this point belongs to
    this.id = SimPoint.nextId++;
  }
}
SimPoint.nextId = 1;

/** A distance constraint between two points. It can be stiff or springy, and
 *  it snaps (and reports itself broken) when stretched past its strain. */
export class SimLink {
  constructor(a, b, opts = {}) {
    this.a = a;
    this.b = b;
    this.rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.stiffness = opts.stiffness ?? 1;
    this.breakStrain = opts.breakStrain ?? 0; // 0 means unbreakable
    this.oneWay = opts.oneWay ?? false; // a rope: pulls when stretched, never pushes
    this.broken = false;
    this.kind = opts.kind ?? 'rod';
    this.body = null;
  }
}

/** A static axis-aligned box the points collide with (ground, pedestal, wall). */
export class StaticBox {
  constructor(x, y, w, h, opts = {}) {
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
    this.friction = opts.friction ?? 0.5;
    this.bounce = opts.bounce ?? 0.1;
    this.label = opts.label ?? '';
  }
}

/** A static rail: a thick line segment points slide and rest on (crane arm). */
export class StaticRail {
  constructor(x1, y1, x2, y2, opts = {}) {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.radius = opts.radius ?? 6;
    this.label = opts.label ?? '';
  }
}

/** The world: owns every point, link, body and static shape, and steps them. */
export class PhysicsWorld {
  constructor(width, height, opts = {}) {
    this.width = width;
    this.height = height;
    this.gravity = opts.gravity ?? 1500; // px per second squared
    this.airDrag = opts.airDrag ?? 0.999;
    this.iterations = opts.iterations ?? 6;
    this.points = [];
    this.links = [];
    this.bodies = [];
    this.boxes = [];
    this.rails = [];
    this.random = mulberry32(opts.seed ?? 1337);
    this.onLinkBreak = null; // (link) => void, set by the game for sound/particles
    this.onHardImpact = null; // (point, strength) => void
    this.stepCount = 0;
  }

  addPoint(x, y, opts) {
    const p = new SimPoint(x, y, opts);
    this.points.push(p);
    return p;
  }

  addLink(a, b, opts) {
    const link = new SimLink(a, b, opts);
    this.links.push(link);
    return link;
  }

  addBody(body) {
    for (const p of body.points) p.body = body;
    for (const l of body.links) l.body = body;
    this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    const dropPoints = new Set(body.points);
    const dropLinks = new Set(body.links);
    this.points = this.points.filter((p) => !dropPoints.has(p));
    // Also drop any link touching a removed point (tape between two bodies
    // belongs to neither body, but must not dangle after one is erased).
    this.links = this.links.filter(
      (l) => !dropLinks.has(l) && !dropPoints.has(l.a) && !dropPoints.has(l.b),
    );
    this.bodies = this.bodies.filter((b) => b !== body);
  }

  addBox(x, y, w, h, opts) {
    const box = new StaticBox(x, y, w, h, opts);
    this.boxes.push(box);
    return box;
  }

  addRail(x1, y1, x2, y2, opts) {
    const rail = new StaticRail(x1, y1, x2, y2, opts);
    this.rails.push(rail);
    return rail;
  }

  clearDynamic() {
    this.points = [];
    this.links = [];
    this.bodies = [];
  }

  /** Advance the world by dt seconds: integrate, relax links, collide. */
  step(dt) {
    this.stepCount++;
    const dt2 = dt * dt;
    for (const p of this.points) {
      if (p.pinned) {
        p.px = p.x;
        p.py = p.y;
        continue;
      }
      const vx = (p.x - p.px) * this.airDrag;
      const vy = (p.y - p.py) * this.airDrag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      // Balloons pull up instead of falling: lift is a negative gravity share.
      p.y += vy + (this.gravity * (1 - p.lift) + 0) * dt2;
    }
    for (let i = 0; i < this.iterations; i++) {
      this.relaxLinks();
      this.collideCircles();
      this.collideStatics();
    }
    this.collideStatics();
  }

  /** Pull every link back toward its rest length; snap the over-strained. */
  relaxLinks() {
    for (const link of this.links) {
      if (link.broken) continue;
      const a = link.a;
      const b = link.b;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      if (link.oneWay && dist < link.rest) continue; // a rope never pushes
      const strain = (dist - link.rest) / link.rest;
      if (link.breakStrain > 0 && Math.abs(strain) > link.breakStrain) {
        link.broken = true;
        if (this.onLinkBreak) this.onLinkBreak(link);
        continue;
      }
      const totalInv = a.invMass + b.invMass;
      if (totalInv === 0) continue;
      const pull = ((dist - link.rest) / dist) * link.stiffness;
      const ax = (dx * pull * a.invMass) / totalInv;
      const ay = (dy * pull * a.invMass) / totalInv;
      const bx = (dx * pull * b.invMass) / totalInv;
      const by = (dy * pull * b.invMass) / totalInv;
      if (!a.pinned) {
        a.x += ax;
        a.y += ay;
      }
      if (!b.pinned) {
        b.x -= bx;
        b.y -= by;
      }
    }
  }

  /** Push apart any two circles that overlap, split by inverse mass. */
  collideCircles() {
    const pts = this.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (a.radius <= 0) continue;
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        if (b.radius <= 0) continue;
        if (a.body === b.body) continue; // points of one body never fight
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        const overlap = min - dist;
        const nx = dx / dist;
        const ny = dy / dist;
        const totalInv = a.invMass + b.invMass;
        if (totalInv === 0) continue;
        const pushA = (overlap * a.invMass) / totalInv;
        const pushB = (overlap * b.invMass) / totalInv;
        if (!a.pinned) {
          a.x -= nx * pushA;
          a.y -= ny * pushA;
        }
        if (!b.pinned) {
          b.x += nx * pushB;
          b.y += ny * pushB;
        }
        // Friction: dampen the relative sliding along the contact tangent,
        // so stacked crates stay stacked and wheels grip instead of sliding.
        const rvx = (a.x - a.px) - (b.x - b.px);
        const rvy = (a.y - a.py) - (b.y - b.py);
        const vn = rvx * nx + rvy * ny;
        const tx = rvx - vn * nx;
        const ty = rvy - vn * ny;
        const mu = ((a.friction + b.friction) / 2) * 0.15;
        const fa = (mu * a.invMass) / totalInv;
        const fb = (mu * b.invMass) / totalInv;
        a.px += tx * fa;
        a.py += ty * fa;
        b.px -= tx * fb;
        b.py -= ty * fb;
        const impact = overlap * 2;
        if (impact > 3 && this.onHardImpact) this.onHardImpact(a, impact);
      }
    }
  }

  /** Keep points out of static boxes and rails, with friction and bounce. */
  collideStatics() {
    for (const p of this.points) {
      if (p.pinned) continue;
      for (const box of this.boxes) this.collideBox(p, box);
      for (const rail of this.rails) this.collideRail(p, rail);
    }
  }

  collideBox(p, box) {
    const r = p.radius;
    const cx = Math.max(box.x, Math.min(p.x, box.x + box.w));
    const cy = Math.max(box.y, Math.min(p.y, box.y + box.h));
    let dx = p.x - cx;
    let dy = p.y - cy;
    let dist = Math.hypot(dx, dy);
    if (dist >= r) return;
    if (dist === 0) {
      // Point dead-centre inside the box: shove it out the top.
      p.y = box.y - r;
      p.py = p.y + (p.y - p.py) * 0.5;
      return;
    }
    dx /= dist;
    dy /= dist;
    const push = r - dist;
    p.x += dx * push;
    p.y += dy * push;
    // Kill the velocity component into the surface, keep the slide.
    const vx = p.x - p.px;
    const vy = p.y - p.py;
    const into = vx * dx + vy * dy;
    if (into < 0) {
      p.px = p.x - (vx - dx * into * (1 + p.bounce)) * (1 - box.friction * 0.2);
      p.py = p.y - (vy - dy * into * (1 + p.bounce)) * (1 - box.friction * 0.2);
      if (-into > 6 && this.onHardImpact) this.onHardImpact(p, -into);
    }
  }

  collideRail(p, rail) {
    const r = p.radius + rail.radius;
    const dx = rail.x2 - rail.x1;
    const dy = rail.y2 - rail.y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((p.x - rail.x1) * dx + (p.y - rail.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = rail.x1 + dx * t;
    const cy = rail.y1 + dy * t;
    let ox = p.x - cx;
    let oy = p.y - cy;
    const dist = Math.hypot(ox, oy);
    if (dist >= r || dist === 0) return;
    ox /= dist;
    oy /= dist;
    p.x = cx + ox * r;
    p.y = cy + oy * r;
  }

  /** The closest dynamic point to (x, y) within maxDist, or null. */
  nearestPoint(x, y, maxDist = 40) {
    let best = null;
    let bestD = maxDist;
    for (const p of this.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** Blow every point near (x, y) away from it; used by the bomb tool. */
  explode(x, y, radius, power) {
    const hit = [];
    for (const p of this.points) {
      if (p.pinned) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist > radius) continue;
      const fall = 1 - dist / radius;
      const kick = power * fall;
      p.x += (dx / dist) * kick * 0.35;
      p.y += (dy / dist) * kick * 0.35 - kick * 0.12;
      p.px = p.x - (dx / dist) * kick;
      p.py = p.y - (dy / dist) * kick;
      hit.push(p);
    }
    for (const link of this.links) {
      if (link.broken || link.breakStrain === 0) continue;
      const mx = (link.a.x + link.b.x) / 2;
      const my = (link.a.y + link.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.6) {
        link.broken = true;
        if (this.onLinkBreak) this.onLinkBreak(link);
      }
    }
    return hit;
  }
}
