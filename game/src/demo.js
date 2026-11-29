// demo.js — the pre-built junkyard the game opens on.
// A crate tower, a beam bridge with a cart mid-crossing, a wrecking ball
// already swinging from the crane, a rope swing, a balloon hauling a crate,
// and the golden star on its pedestal. Everything here is marked demo, so
// Clear only removes what the player added.

import {
  makeCrate,
  makeBall,
  makeRope,
  makeBalloon,
  makeWreckingBall,
  makeBarrel,
  makeStar,
  makeCart,
  makeSuspensionDeck,
  spawnBody,
} from './parts.js';
import { GROUND_TOP } from './world.js';

/** Build the opening scene into `yard` (a JunkyardWorld). */
export function buildDemoScene(yard) {
  const w = yard.physics;
  const demo = (body) => {
    body.meta.demo = true;
    return spawnBody(w, body);
  };
  // Crate tower, left of centre: two columns stacked straight up, so every
  // crate rests flat on the one below it (a crate spanning a seam balances
  // on two corner points and tips off). The top crate sits a pixel askew.
  // Each upper crate starts 2px above the one below: points that spawn
  // exactly coincident get shoved apart by the first collision and the
  // jolt snaps the tape. The crates are taped together with one-way
  // vertical leashes, so the stack holds until a hard hit stretches a
  // leash past its strain. Point contact alone has no friction at rest,
  // so without the tape the stack slides apart.
  const c1 = demo(makeCrate(w, 380, GROUND_TOP - 23, 46));
  const c2 = demo(makeCrate(w, 380, GROUND_TOP - 71, 46));
  const c3 = demo(makeCrate(w, 382, GROUND_TOP - 119, 46));
  const c4 = demo(makeCrate(w, 466, GROUND_TOP - 23, 46));
  const c5 = demo(makeCrate(w, 466, GROUND_TOP - 71, 46));
  tapeCrates(w, c1, c2);
  tapeCrates(w, c2, c3);
  tapeCrates(w, c4, c5);
  // A suspension deck between the trestles, cart mid-crossing. The deck's
  // points are closer together than a wheel is wide, so a wheel can never
  // slip between two of them and fall through. The cart starts a little
  // above the deck, so its wheels land on it instead of spawning inside it.
  demo(makeSuspensionDeck(w, 532, 500, 848, 500, 16));
  // The cart starts with its wheels a little above the deck: wheels that
  // spawn overlapping a deck point get shoved up by the first collision
  // and the jolt snaps an axle link.
  const cart = demo(makeCart(w, 700, 468));
  cart.meta.wheelL.px -= 1; // a gentle roll toward the middle of the deck
  cart.meta.wheelR.px -= 1;
  // The wrecking ball, already swinging from the crane rail: it starts
  // hanging straight down and is given a gentle sideways speed, never a
  // displaced position (a displaced ball overstretches its rope and snaps it).
  const wreck = demo(makeWreckingBall(w, 1030, 96, 190, 30));
  wreck.points[7].px = wreck.points[7].x + 4;
  // A loose ball and a barrel the player can throw or roll.
  demo(makeBall(w, 980, GROUND_TOP - 24, 22));
  demo(makeBarrel(w, 950, GROUND_TOP - 22, 20));
  // A rope swing and a balloon tethered to a crate on the ground.
  const rope = demo(makeRope(w, 760, 120, 760, 250, 6));
  rope.points[0].pinned = true;
  demo(makeBalloon(w, 330, GROUND_TOP - 17));
  // The golden star on its pedestal.
  yard.star = demo(makeStar(w, 192, GROUND_TOP - 96 - 18, 17));
  yard.starHomeX = yard.star.points[0].x;
  yard.starHomeY = yard.star.points[0].y;
}

/** Tape two stacked crates together with one-way vertical leashes, so the
 *  stack holds until a hard hit stretches a leash past its strain. A leash
 *  only pulls when stretched, never pushes, so the crates rest flat on each
 *  other instead of being squeezed apart. */
function tapeCrates(world, lower, upper) {
  const tape = (a, b) => {
    const link = world.addLink(a, b, { stiffness: 1, breakStrain: 1.0, kind: 'tape', oneWay: true, rest: 4 });
    link.body = null;
    return link;
  };
  tape(upper.points[3], lower.points[0]);
  tape(upper.points[2], lower.points[1]);
}

/** A small "starter kit" the toolbar's hint bar mentions: what to build first. */
export const STARTER_HINTS = [
  'Drag a beam across the gap to extend the bridge',
  'Drop a ball on the tower and watch it come down',
  'Roll a barrel into the basket on the right for +50',
  'Knock the golden star off its pedestal for +100',
];
