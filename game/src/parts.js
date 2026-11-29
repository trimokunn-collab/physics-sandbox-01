// parts.js — every buildable thing in the junkyard, as a verlet body.
// A part is a small bundle of points and links plus a meta record the
// renderer reads (its type, size, colour, spin). Joints are ordinary links,
// so a beam snaps exactly where the physics says it should.

import { SimPoint, SimLink } from './physics.js';

let bodyId = 1;

function newBody(type, points, links, meta = {}) {
  const body = { id: bodyId++, type, points, links, meta, alive: true };
  for (const p of points) p.body = body;
  for (const l of links) l.body = body;
  return body;
}

function pointAt(world, x, y, opts) {
  return world.addPoint(x, y, opts);
}

function linkBetween(world, a, b, opts) {
  return world.addLink(a, b, opts);
}

/** A beam: two end points joined by one stiff, snappable rod. */
export function makeBeam(world, x1, y1, x2, y2) {
  const a = pointAt(world, x1, y1, { mass: 1.2, radius: 5 });
  const b = pointAt(world, x2, y2, { mass: 1.2, radius: 5 });
  const link = linkBetween(world, a, b, { stiffness: 1, breakStrain: 0.1, kind: 'beam' });
  return newBody('beam', [a, b], [link], { material: 'steel' });
}

/** A plank: a beam that bends a little further before it snaps. */
export function makePlank(world, x1, y1, x2, y2) {
  const a = pointAt(world, x1, y1, { mass: 1, radius: 5 });
  const b = pointAt(world, x2, y2, { mass: 1, radius: 5 });
  const link = linkBetween(world, a, b, { stiffness: 0.9, breakStrain: 0.18, kind: 'plank' });
  return newBody('plank', [a, b], [link], { material: 'wood' });
}

/** A crate: four corners, four edge midpoints, four edges, two diagonals and
 *  eight half-edge links, so it holds square until a real hit racks it out
 *  of shape. The midpoints are the road anything rests on: without them a
 *  wheel would sink between two corners 46 px apart. Corners are small so
 *  two stacked crates only nudge each other instead of exploding apart. */
export function makeCrate(world, cx, cy, size = 46, mass = 1) {
  const h = size / 2;
  const tl = pointAt(world, cx - h, cy - h, { mass, radius: 2 });
  const tr = pointAt(world, cx + h, cy - h, { mass, radius: 2 });
  const br = pointAt(world, cx + h, cy + h, { mass, radius: 2 });
  const bl = pointAt(world, cx - h, cy + h, { mass, radius: 2 });
  const tm = pointAt(world, cx, cy - h, { mass, radius: 4 });
  const rm = pointAt(world, cx + h, cy, { mass, radius: 4 });
  const bm = pointAt(world, cx, cy + h, { mass, radius: 4 });
  const lm = pointAt(world, cx - h, cy, { mass, radius: 4 });
  const edge = (a, b) => linkBetween(world, a, b, { stiffness: 1, breakStrain: 0.22, kind: 'crate' });
  const half = (a, b) => linkBetween(world, a, b, { stiffness: 1, breakStrain: 0.3, kind: 'crate' });
  const links = [
    edge(tl, tr),
    edge(tr, br),
    edge(br, bl),
    edge(bl, tl),
    linkBetween(world, tl, br, { stiffness: 0.8, breakStrain: 0.3, kind: 'crate' }),
    linkBetween(world, tr, bl, { stiffness: 0.8, breakStrain: 0.3, kind: 'crate' }),
    half(tl, tm),
    half(tm, tr),
    half(tr, rm),
    half(rm, br),
    half(br, bm),
    half(bm, bl),
    half(bl, lm),
    half(lm, tl),
  ];
  return newBody('crate', [tl, tr, br, bl, tm, rm, bm, lm], links, { size, material: 'wood' });
}

/** A plain round ball: one heavy circle point. */
export function makeBall(world, cx, cy, radius = 22) {
  const p = pointAt(world, cx, cy, {
    mass: 1 + radius / 12,
    radius,
    friction: 0.25,
    bounce: 0.35,
  });
  return newBody('ball', [p], [], { radius, material: 'rubber' });
}

/** A wheel: a circle point that rolls, with a spin angle the renderer turns. */
export function makeWheel(world, cx, cy, radius = 18) {
  const p = pointAt(world, cx, cy, {
    mass: 1.4,
    radius,
    friction: 0.08,
    bounce: 0.2,
  });
  return newBody('wheel', [p], [], { radius, spin: 0, material: 'rubber' });
}

/** A rope: a chain of light points, sagging under its own weight. */
export function makeRope(world, x1, y1, x2, y2, segments = 6) {
  const points = [];
  const links = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = pointAt(world, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, {
      mass: 0.25,
      radius: 3,
    });
    points.push(p);
    if (i > 0) {
      links.push(linkBetween(world, points[i - 1], p, {
        stiffness: 1,
        breakStrain: 0.4,
        kind: 'rope',
      }));
    }
  }
  return newBody('rope', points, links, { segments, material: 'rope' });
}

/** A barrel: a heavy steel drum that loves to roll into the basket. */
export function makeBarrel(world, cx, cy, radius = 20) {
  const p = pointAt(world, cx, cy, {
    mass: 3.2,
    radius,
    friction: 0.3,
    bounce: 0.25,
  });
  return newBody('barrel', [p], [], { radius, material: 'steel', scored: false });
}

/** A balloon: a buoyant circle on TWO strings, hauling a small crate with
 *  it. Two strings share the pull, so the crate is lifted level instead of
 *  racking out of shape. */
export function makeBalloon(world, cx, cy) {
  const liftPoint = pointAt(world, cx, cy - 70, {
    mass: 0.4,
    radius: 20,
    lift: 1.9,
    friction: 0.1,
    bounce: 0.4,
  });
  const crate = makeCrate(world, cx, cy, 34);
  const stringL = linkBetween(world, liftPoint, crate.points[0], {
    stiffness: 1,
    breakStrain: 0.5,
    kind: 'rope',
  });
  const stringR = linkBetween(world, liftPoint, crate.points[1], {
    stiffness: 1,
    breakStrain: 0.5,
    kind: 'rope',
  });
  const body = newBody('balloon', [liftPoint, ...crate.points], [stringL, stringR, ...crate.links], {
    radius: 20,
    material: 'cloth',
  });
  body.child = crate;
  return body;
}

/** A wrecking ball: a pinned rope from a hook, with a heavy iron ball.
 *  The rope points are heavy enough that the ball cannot yank them apart,
 *  and the rope links are generous, so a swing never snaps its own rope. */
export function makeWreckingBall(world, anchorX, anchorY, length = 170, ballRadius = 30) {
  const segments = 6;
  const points = [];
  const links = [];
  const anchor = pointAt(world, anchorX, anchorY, { mass: 1, radius: 2, pinned: true });
  points.push(anchor);
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const p = pointAt(world, anchorX, anchorY + length * t, {
      mass: 0.6,
      radius: 3,
    });
    points.push(p);
    links.push(linkBetween(world, points[i - 1], p, {
      stiffness: 1,
      breakStrain: 0.7,
      kind: 'rope',
    }));
  }
  const ball = pointAt(world, anchorX, anchorY + length + ballRadius, {
    mass: 9,
    radius: ballRadius,
    friction: 0.2,
    bounce: 0.3,
  });
  points.push(ball);
  links.push(linkBetween(world, points[segments], ball, {
    stiffness: 1,
    breakStrain: 0.7,
    kind: 'rope',
  }));
  return newBody('wrecking', points, links, {
    radius: ballRadius,
    length,
    anchorX,
    anchorY,
    material: 'iron',
  });
}

/** The golden star: the goal. One bright circle point the player must knock
 *  off its pedestal. */
export function makeStar(world, cx, cy, radius = 17) {
  const p = pointAt(world, cx, cy, {
    mass: 2,
    radius,
    friction: 0.4,
    bounce: 0.3,
  });
  return newBody('star', [p], [], { radius, material: 'gold', down: false });
}

/** A cart: a crate body on two free wheels, joined by axle links. The bed
 *  is light, so a bridge can carry it without snapping its own links. */
export function makeCart(world, cx, cy) {
  const bed = makeCrate(world, cx, cy - 16, 52, 0.7);
  const wheelL = pointAt(world, cx - 20, cy + 12, {
    mass: 1,
    radius: 14,
    friction: 0.06,
    bounce: 0.2,
  });
  const wheelR = pointAt(world, cx + 20, cy + 12, {
    mass: 1,
    radius: 14,
    friction: 0.06,
    bounce: 0.2,
  });
  const axles = [
    linkBetween(world, bed.points[6], wheelL, { stiffness: 1, breakStrain: 0.5, kind: 'axle' }),
    linkBetween(world, bed.points[6], wheelR, { stiffness: 1, breakStrain: 0.5, kind: 'axle' }),
    // A second link per wheel, to the nearest bed corner, triangulates the
    // axle: without it the bed can pitch freely around the single axle
    // point and the cart lands on its side. These two are structural (they
    // define the cart's shape), so they never snap; the axle and wheelbase
    // links above are the ones a hard hit can break.
    linkBetween(world, bed.points[3], wheelL, { stiffness: 1, breakStrain: 0, kind: 'axle' }),
    linkBetween(world, bed.points[2], wheelR, { stiffness: 1, breakStrain: 0, kind: 'axle' }),
    // The wheelbase: keeps the two wheels apart, so they cannot merge
    // under the bed (points of one body never collide with each other).
    linkBetween(world, wheelL, wheelR, { stiffness: 1, breakStrain: 0.3, kind: 'axle' }),
  ];
  const body = newBody('cart', [...bed.points, wheelL, wheelR], [...bed.links, ...axles], {
    size: 52,
    wheelRadius: 14,
    spinL: 0,
    spinR: 0,
    material: 'wood',
  });
  body.meta.wheelL = wheelL;
  body.meta.wheelR = wheelR;
  body.meta.bedCorners = bed.points.slice(0, 4);
  return body;
}

/** A suspension deck: a chain of points pinned at both ends, close enough
 *  together that a wheel always finds a point to roll on. Its points are
 *  heavy and its links generous, so it carries a cart without snapping, and
 *  it still comes down under a bomb or a hard enough drop. */
export function makeSuspensionDeck(world, x1, y1, x2, y2, segments = 10) {
  const points = [];
  const links = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = pointAt(world, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, {
      mass: 1.5,
      radius: 5,
      pinned: i === 0 || i === segments,
    });
    points.push(p);
    if (i > 0) {
      links.push(linkBetween(world, points[i - 1], p, {
        stiffness: 1,
        breakStrain: 0.3,
        kind: 'deck',
      }));
    }
  }
  return newBody('deck', points, links, { material: 'wood' });
}

/** Drop a body into the world and register it (points, links and all). */
export function spawnBody(world, body) {
  world.addBody(body);
  return body;
}

/** Pull a body out of the world entirely. */
export function despawnBody(world, body) {
  world.removeBody(body);
  body.alive = false;
}
