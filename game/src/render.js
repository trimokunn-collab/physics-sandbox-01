// render.js — everything the player sees, drawn on one canvas.
// The junkyard at dusk: a warm sky, crane silhouettes, dirt ground, and
// parts with grain, rivets and rust so a collapse reads as weight, not as
// coloured boxes. Particles, screen shake and banners sell every impact.

import { GROUND_TOP, WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

/** One fleck of dust, a splinter, a spark or a piece of confetti. */
export class Particle {
  constructor(x, y, vx, vy, opts = {}) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = opts.life ?? 0.8;
    this.maxLife = this.life;
    this.size = opts.size ?? 4;
    this.color = opts.color ?? '#c9a06a';
    this.shape = opts.shape ?? 'dot';
    this.rot = opts.rot ?? 0;
    this.vr = opts.vr ?? 0;
    this.gravity = opts.gravity ?? 500;
  }

  step(dt) {
    this.life -= dt;
    this.vy += this.gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rot += this.vr * dt;
  }
}

export function burstDust(particles, x, y, count, strength = 1) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (40 + Math.random() * 160) * strength;
    particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 60, {
      life: 0.5 + Math.random() * 0.5,
      size: 2 + Math.random() * 4,
      color: ['#c9a06a', '#a98a5f', '#8a6f4d'][i % 3],
      shape: 'dot',
    }));
  }
}

export function burstSplinters(particles, x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 220;
    particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 120, {
      life: 0.6 + Math.random() * 0.5,
      size: 3 + Math.random() * 5,
      color: ['#b07d4a', '#8a5f33', '#d9a860'][i % 3],
      shape: 'stick',
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 12,
    }));
  }
}

export function burstConfetti(particles, x, y, count = 40) {
  const colors = ['#ffd94a', '#e85d75', '#4a9fd8', '#7bc96f', '#ff9f43'];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const sp = 180 + Math.random() * 260;
    particles.push(new Particle(x, y, Math.cos(a) * sp, Math.sin(a) * sp, {
      life: 1 + Math.random() * 0.8,
      size: 4 + Math.random() * 4,
      color: colors[i % colors.length],
      shape: 'confetti',
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 14,
      gravity: 320,
    }));
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shake = 0;
    this.banner = null; // { text, sub, until }
    this.particles = [];
  }

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  showBanner(text, sub, seconds = 2.2) {
    this.banner = { text, sub, until: performance.now() / 1000 + seconds };
  }

  /** Draw one frame. `view` carries the yard, the mode, the tool and the mouse. */
  draw(view) {
    const { ctx } = this;
    const { yard, mode, tool, mouse, dragStart, ghostValid } = view;
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.88;
    } else {
      this.shake = 0;
    }
    this.drawSky(ctx);
    this.drawStatics(ctx, yard);
    for (const body of yard.physics.bodies) this.drawBody(ctx, body);
    this.drawParticles(ctx, 1 / 60);
    if (mode === 'build' && tool) this.drawGhost(ctx, tool, mouse, dragStart, ghostValid);
    this.drawBanner(ctx);
    ctx.restore();
  }

  drawSky(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
    sky.addColorStop(0, '#7fb0d8');
    sky.addColorStop(0.55, '#cfe6f2');
    sky.addColorStop(0.8, '#f7e3b0');
    sky.addColorStop(1, '#e8b877');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    // Low sun, soft and hazy.
    ctx.fillStyle = 'rgba(255, 214, 130, 0.85)';
    ctx.beginPath();
    ctx.arc(1080, 150, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 180, 0.5)';
    ctx.beginPath();
    ctx.arc(1080, 150, 78, 0, Math.PI * 2);
    ctx.fill();
    // Distant scrapyard silhouettes: cranes, piles, a fence line.
    ctx.fillStyle = 'rgba(74, 92, 116, 0.55)';
    ctx.fillRect(0, 560, WORLD_WIDTH, 88);
    this.drawCrane(ctx, 90, 560, 0.8);
    this.drawCrane(ctx, 620, 560, 1.05);
    this.drawCrane(ctx, 1150, 560, 0.7);
    ctx.beginPath();
    ctx.moveTo(300, 648);
    ctx.lineTo(360, 580);
    ctx.lineTo(430, 648);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(980, 648);
    ctx.lineTo(1030, 596);
    ctx.lineTo(1090, 648);
    ctx.closePath();
    ctx.fill();
  }

  drawCrane(ctx, x, baseY, scale) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);
    ctx.fillRect(-4, -140, 8, 140);
    ctx.fillRect(-4, -140, 120, 8);
    ctx.fillRect(104, -140, 6, 46);
    ctx.beginPath();
    ctx.moveTo(0, -140);
    ctx.lineTo(120, -140);
    ctx.lineTo(0, -96);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawStatics(ctx, yard) {
    // Dirt ground with a darker top edge and scattered scrap.
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(0, GROUND_TOP, WORLD_WIDTH, WORLD_HEIGHT - GROUND_TOP);
    ctx.fillStyle = '#7d5a3a';
    ctx.fillRect(0, GROUND_TOP, WORLD_WIDTH, 8);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 173) % WORLD_WIDTH;
      const y = GROUND_TOP + 14 + ((i * 47) % 52);
      ctx.fillRect(x, y, 14 + (i % 3) * 6, 3);
    }
    // The star pedestal: rusty brick plinth.
    const ped = yard.pedestal;
    ctx.fillStyle = '#9a5f3c';
    ctx.fillRect(ped.x, ped.y, ped.w, ped.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 4; row++) {
      ctx.beginPath();
      ctx.moveTo(ped.x, ped.y + row * 24);
      ctx.lineTo(ped.x + ped.w, ped.y + row * 24);
      ctx.stroke();
    }
    ctx.fillStyle = '#b07a4a';
    ctx.fillRect(ped.x - 4, ped.y - 6, ped.w + 8, 8);
    // The basket: an open steel bin.
    const b = yard.basket;
    ctx.fillStyle = '#4a6b8a';
    ctx.fillRect(b.x - 10, b.y, 10, 64);
    ctx.fillRect(b.x + b.w, b.y, 10, 64);
    ctx.fillRect(b.x - 10, b.y + 52, b.w + 20, 12);
    ctx.fillStyle = '#5d86a8';
    ctx.fillRect(b.x - 10, b.y, b.w + 20, 6);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BASKET +50', b.x + b.w / 2, b.y - 10);
    // The crane rail and its posts.
    ctx.strokeStyle = '#e8a13a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(880, 96);
    ctx.lineTo(1180, 96);
    ctx.stroke();
    ctx.fillStyle = '#8a6f4d';
    ctx.fillRect(880, 60, 14, 40);
    ctx.fillRect(1166, 60, 14, 40);
    ctx.fillStyle = '#3d4450';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('CRANE', 1030, 84);
    // The trestle posts holding the suspension deck.
    for (const t of [yard.trestleL, yard.trestleR]) {
      if (!t) continue;
      ctx.fillStyle = '#8a6f4d';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y + 20);
      ctx.lineTo(t.x + t.w, t.y + t.h - 20);
      ctx.moveTo(t.x + t.w, t.y + 20);
      ctx.lineTo(t.x, t.y + t.h - 20);
      ctx.stroke();
      ctx.fillStyle = '#b07d4a';
      ctx.fillRect(t.x - 3, t.y - 6, t.w + 6, 8);
    }
    // The pier under the deck's middle.
    if (yard.pier) {
      const t = yard.pier;
      ctx.fillStyle = '#8a6f4d';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x + 2, t.y + 2, t.w - 4, t.h - 4);
      ctx.fillStyle = '#b07d4a';
      ctx.fillRect(t.x - 3, t.y - 6, t.w + 6, 8);
    }
  }

  drawBody(ctx, body) {
    switch (body.type) {
      case 'beam':
        this.drawRod(ctx, body, '#8a97a5', '#5d6b7a', 10);
        break;
      case 'plank':
        this.drawRod(ctx, body, '#b07d4a', '#8a5f33', 13);
        break;
      case 'crate':
        this.drawQuad(ctx, body, '#c08a4e', '#8a5f33');
        break;
      case 'ball':
        this.drawCircle(ctx, body.points[0], body.meta.radius, '#d94f3d', '#a83226');
        break;
      case 'wheel':
        this.drawWheel(ctx, body);
        break;
      case 'rope':
        this.drawRope(ctx, body);
        break;
      case 'balloon':
        this.drawBalloon(ctx, body);
        break;
      case 'wrecking':
        this.drawWrecking(ctx, body);
        break;
      case 'barrel':
        this.drawCircle(ctx, body.points[0], body.meta.radius, '#4a7fb5', '#2f5a86');
        this.drawBands(ctx, body.points[0], body.meta.radius);
        break;
      case 'star':
        this.drawStar(ctx, body.points[0], body.meta.radius);
        break;
      case 'cart':
        this.drawCart(ctx, body);
        break;
      case 'deck':
        this.drawDeck(ctx, body);
        break;
      default:
        break;
    }
  }

  /** A thick line between two points, with rivets at the ends. */
  drawRod(ctx, body, color, dark, width) {
    const [a, b] = body.points;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = dark;
    for (const p of [a, b]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** A quad from four corner points, with cross-bracing and a border. */
  drawQuad(ctx, body, color, dark) {
    const [tl, tr, br, bl] = body.points;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(br.x, br.y);
    ctx.moveTo(tr.x, tr.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.stroke();
  }

  drawCircle(ctx, p, radius, color, dark) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(p.x - radius * 0.35, p.y - radius * 0.35, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBands(ctx, p, radius) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawWheel(ctx, body) {
    const p = body.points[0];
    const r = body.meta.radius;
    ctx.fillStyle = '#2e3138';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    const spin = body.meta.spin ?? 0;
    ctx.strokeStyle = '#2e3138';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * r * 0.42, p.y + Math.sin(a) * r * 0.42);
      ctx.stroke();
    }
  }

  drawRope(ctx, body) {
    ctx.strokeStyle = '#7a5c38';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(body.points[0].x, body.points[0].y);
    for (const p of body.points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  drawBalloon(ctx, body) {
    const top = body.points[0];
    const cratePts = body.points.slice(1, 5);
    // Two strings from the balloon to the crate's top corners.
    ctx.strokeStyle = '#7a5c38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + 18);
    ctx.lineTo(cratePts[0].x, cratePts[0].y);
    ctx.moveTo(top.x, top.y + 18);
    ctx.lineTo(cratePts[1].x, cratePts[1].y);
    ctx.stroke();
    // The crate it hauls.
    this.drawQuad(ctx, { points: cratePts }, '#c08a4e', '#8a5f33');
    // The balloon itself: a red envelope with a shine and a knot.
    ctx.fillStyle = '#e85d75';
    ctx.beginPath();
    ctx.arc(top.x, top.y, body.meta.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b03a52';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.beginPath();
    ctx.arc(top.x - 7, top.y - 7, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  drawWrecking(ctx, body) {
    const pts = body.points;
    // The chain from the hook to the ball.
    ctx.strokeStyle = '#5d6b7a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1, -1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    const ball = pts[pts.length - 1];
    this.drawCircle(ctx, ball, body.meta.radius, '#3d4450', '#22262e');
    ctx.fillStyle = '#8a97a5';
    ctx.beginPath();
    ctx.arc(ball.x - 8, ball.y - 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawStar(ctx, p, radius) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#ffd94a';
    ctx.strokeStyle = '#c79a1d';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? radius : radius * 0.45;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.beginPath();
    ctx.arc(-radius * 0.25, -radius * 0.25, radius * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCart(ctx, body) {
    this.drawQuad(ctx, { points: body.meta.bedCorners }, '#c08a4e', '#8a5f33');
    const wheelL = body.meta.wheelL;
    const wheelR = body.meta.wheelR;
    this.drawWheel(ctx, { points: [wheelL], meta: { radius: body.meta.wheelRadius, spin: body.meta.spinL } });
    this.drawWheel(ctx, { points: [wheelR], meta: { radius: body.meta.wheelRadius, spin: body.meta.spinR } });
  }

  /** The suspension deck: a sagging wooden walkway through its points. */
  drawDeck(ctx, body) {
    ctx.strokeStyle = '#b07d4a';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(body.points[0].x, body.points[0].y);
    for (const p of body.points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = '#8a5f33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(body.points[0].x, body.points[0].y);
    for (const p of body.points.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  drawParticles(ctx, dt) {
    const keep = [];
    for (const pt of this.particles) {
      pt.step(dt);
      if (pt.life <= 0) continue;
      keep.push(pt);
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'stick' || pt.shape === 'confetti') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillRect(-pt.size / 2, -pt.size / 4, pt.size, pt.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    this.particles = keep;
  }

  drawGhost(ctx, tool, mouse, dragStart, valid) {
    if (!mouse) return;
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = valid ? '#2f7d3a' : '#c0392b';
    ctx.lineWidth = 2;
    if ((tool === 'beam' || tool === 'plank' || tool === 'rope') && dragStart) {
      ctx.beginPath();
      ctx.moveTo(dragStart.x, dragStart.y);
      ctx.lineTo(mouse.x, mouse.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = valid ? '#2f7d3a' : '#c0392b';
      ctx.beginPath();
      ctx.arc(dragStart.x, dragStart.y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === 'crate') {
      ctx.strokeRect(mouse.x - 23, mouse.y - 23, 46, 46);
    } else if (tool === 'ball' || tool === 'barrel' || tool === 'wheel') {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, tool === 'wheel' ? 18 : 21, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'balloon') {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y - 70, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(mouse.x - 17, mouse.y - 17, 34, 34);
    } else if (tool === 'wrecking') {
      ctx.beginPath();
      ctx.moveTo(mouse.x, mouse.y - 170);
      ctx.lineTo(mouse.x, mouse.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 30, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === 'bomb') {
      ctx.beginPath();
      ctx.arc(mouse.x, mouse.y, 60, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawBanner(ctx) {
    if (!this.banner) return;
    const now = performance.now() / 1000;
    if (now > this.banner.until) {
      this.banner = null;
      return;
    }
    const alpha = Math.min(1, (this.banner.until - now) / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillText(this.banner.text, WORLD_WIDTH / 2 + 3, 200 + 3);
    ctx.fillStyle = '#ffd94a';
    ctx.fillText(this.banner.text, WORLD_WIDTH / 2, 200);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(this.banner.sub, WORLD_WIDTH / 2, 238);
    ctx.restore();
  }
}
