import { Container, Graphics } from 'pixi.js';
import { INK, rng } from './art.js';
import { PAL, title } from './fairground.js';
import { blob, loop, pen, wash } from './sketch.js';

// The sky, drawn the way the crowd is: loose pen lines, colour laid down
// separately and slightly off, no two things built from the same template.

const PALE = 0xf1e6cf; // pen colour for dark sky

function inked(c: Container, poly: number[], fill: number, seed: number, w = 3.4, pc = INK, off = 3.5) {
  wash(c, poly, fill, seed, off);
  loop(c, poly, w, seed + 3, pc);
}

// a few loose hatch strokes, random angle and gap, never filling the whole shape
function scrib(
  c: Container,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  seed: number,
  n = 4,
  a = 0.5,
) {
  const r = rng(seed);
  const g = new Graphics();
  const ang = -0.6 + r() * 0.5;
  let cx = x + r() * w * 0.3;
  for (let i = 0; i < n; i++) {
    const L = h * (0.4 + r() * 0.6);
    const sx = cx,
      sy = y + h * (0.3 + r() * 0.5);
    g.moveTo(sx, sy).lineTo(
      sx + Math.cos(ang) * L * 0.5 + (r() - 0.5) * 2,
      sy - Math.sin(-ang) * L * 0.9 + (r() - 0.5) * 2,
    );
    cx += 4 + r() * 11 + (r() < 0.2 ? 14 : 0);
    if (cx > x + w) break;
  }
  g.stroke({ width: 1.6 + r() * 1.2, color, alpha: a, cap: 'round' });
  c.addChild(g);
}

function place(c: Container, g: Container, x: number, y: number, s = 1, rot = 0) {
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = rot;
  c.addChild(g);
  g.cacheAsTexture({ resolution: 1.25, antialias: true });
}

// one-of-a-kind cloud: lumpy top, sagging belly, a couple of inner curls
function cloud(
  c: Container,
  x: number,
  y: number,
  s: number,
  seed: number,
  tint = 0xfff6e2,
  shade = 0xc9bfd8,
  mood: 'plain' | 'grumpy' = 'plain',
) {
  const r = rng(seed);
  const g = new Container();
  const W = 170 + r() * 150;
  const bumps = 3 + Math.floor(r() * 3);
  const pts: number[] = [];
  let x0 = -W / 2;
  pts.push(x0, 10 + r() * 8);
  const widths: number[] = [];
  let tot = 0;
  for (let i = 0; i < bumps; i++) {
    const w = 0.6 + r() * 1.0;
    widths.push(w);
    tot += w;
  }
  const lift = r() * 20 - 10;
  for (let i = 0; i < bumps; i++) {
    const bw = (widths[i] / tot) * W;
    const bh = 26 + r() * 34 - Math.abs(i - (bumps - 1) / 2) * 6;
    for (let k = 1; k <= 7; k++) {
      const t = k / 7;
      pts.push(
        x0 + bw * t,
        -Math.pow(Math.sin(Math.PI * t), 0.55) * bh + lift * (i / bumps) + (r() - 0.5) * 3,
      );
    }
    x0 += bw;
  }
  pts.push(x0 + 4, 10 + r() * 10);
  for (let k = 1; k < 6; k++)
    pts.push(x0 - (W * k) / 6 + (r() - 0.5) * 8, 20 + Math.sin(k * 1.3 + seed) * 5 + r() * 6);
  wash(g, pts, shade, seed + 1, 7);
  wash(g, pts, tint, seed + 2, 2);
  loop(g, pts, 3.6, seed + 4, INK);
  const kx = -W * 0.2 + r() * W * 0.3;
  pen(g, [kx, -22, kx + 14, -34, kx + 28, -24, kx + 22, -16], 2.2, seed + 5, 0x8a809e);
  if (r() < 0.6) pen(g, [W * 0.1, -14, W * 0.2, -22, W * 0.3, -12], 2, seed + 6, 0x8a809e);
  if (mood === 'grumpy') {
    pen(g, [-34, -38, -33, -26], 5, seed + 7);
    pen(g, [26, -40, 25, -28], 5, seed + 8);
    pen(g, [-48, -52, -20, -44], 3.4, seed + 9);
    pen(g, [44, -56, 14, -46], 3.4, seed + 10);
    pen(g, [-18, -6, -4, -12, 8, -10, 20, -4], 3, seed + 11);
  }
  place(c, g, x, y, s);
}

function waterTower(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  pen(g, [-34, 0, -38, 70, -43, 150], 5, seed + 1);
  pen(g, [36, 0, 40, 75, 47, 148], 5, seed + 2);
  pen(g, [-36, 80, 40, 142], 3, seed + 3);
  pen(g, [38, 84, -34, 130, -30, 135], 3, seed + 4);
  const tank = [-52, 0, -49, -92, -8, -97, 46, -94, 51, 0];
  inked(g, tank, PAL.wood, seed, 4);
  pen(g, [-50, -62, 0, -58, 50, -64], 3, seed + 5);
  pen(g, [-51, -26, 2, -22, 50, -28], 3, seed + 6);
  scrib(g, -44, -90, 70, 70, PAL.wood2, seed + 7, 5, 0.7);
  const roof = [-64, -94, -2, -144, 62, -92];
  inked(g, roof, PAL.red2, seed + 8, 3.6);
  pen(g, [6, -140, 14, -170], 3, seed + 9);
  place(c, g, x, y, s, (seed % 7) * 0.012 - 0.03);
}

function chimney(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  const b = [-24, 0, -26, -100, 27, -104, 25, 0];
  inked(g, b, PAL.red2, seed, 3.8);
  const r = rng(seed);
  for (let i = 0; i < 4; i++) {
    const yy = -88 + i * 24 + r() * 8;
    pen(g, [-26, yy, -4 + r() * 8, yy + (r() - 0.5) * 4, 26, yy + 2], 1.8, seed + i);
    if (i % 2 === 0) pen(g, [-6, yy, -6, yy + 22], 1.6, seed + 20 + i);
    else pen(g, [10, yy, 10, yy + 22], 1.6, seed + 30 + i);
  }
  inked(g, [-33, -104, 34, -108, 32, -122, -34, -118], 0x8d857a, seed + 4, 3.4);
  pen(g, [6, -126, 30, -158, 4, -190, 26, -228, 10, -260], 3.2, seed + 5, 0x8a8478, { over: 0 });
  place(c, g, x, y, s);
}

function antenna(c: Container, x: number, y: number, seed: number) {
  const g = new Container();
  pen(g, [0, 0, 2, -100, -2, -190], 4, seed);
  const r = rng(seed);
  for (let i = 0; i < 5; i++) {
    const yy = -50 - i * 30,
      hw = 46 - i * 7 + r() * 8;
    pen(g, [-hw * (0.8 + r() * 0.3), yy + r() * 5, hw, yy - r() * 6], 3, seed + i + 1);
  }
  pen(g, [-3, -190, -44, -230], 2.4, seed + 9);
  place(c, g, x, y, 1, 0.04);
}

function pigeons(c: Container, x: number, y: number, seed: number, n = 3) {
  const r = rng(seed);
  const g = new Container();
  for (let i = 0; i < n; i++) {
    const px = i * (26 + r() * 22) - (r() < 0.3 ? 8 : 0),
      s = 0.8 + r() * 0.4,
      d = r() < 0.7 ? 1 : -1;
    const b = new Container();
    inked(b, blob(0, -14, 15, 11, seed + i, 9), 0xa7a29c, seed + i, 2.6, INK, 2);
    inked(b, blob(14, -26, 7, 7, seed + i + 9, 8), 0x8d8a86, seed + i + 4, 2.4, INK, 2);
    pen(b, [20, -26, 28, -24, 20, -22], 2, seed + i + 2);
    pen(b, [-14, -10, -26, -2], 2.4, seed + i + 3);
    pen(b, [-3, -3, -3, 6], 1.8, seed + i + 5);
    pen(b, [4, -3, 5, 6], 1.8, seed + i + 6);
    b.scale.set(s * d, s);
    b.position.set(px, 0);
    g.addChild(b);
  }
  place(c, g, x, y);
}

function washing(c: Container, x: number, y: number, seed: number) {
  const g = new Container();
  const r = rng(seed);
  pen(g, [0, 0, 60, 10, 130, 6, 200, 14], 2.6, seed);
  let px = 22;
  const cols = [PAL.teal, PAL.mustard, PAL.red, 0xfff6e2];
  for (let i = 0; i < 3; i++) {
    const w = 22 + r() * 24,
      h = 28 + r() * 34;
    const yy = 4 + px * 0.05;
    inked(
      g,
      [px, yy, px + w, yy + 1, px + w + (r() - 0.5) * 6, yy + h, px + 2, yy + h - r() * 5],
      cols[Math.floor(r() * 4)],
      seed + i,
      2.6,
      INK,
      2.5,
    );
    px += w + 20 + r() * 22;
  }
  place(c, g, x, y, 1, -0.04);
}

// a sun drawn with a crayon: lopsided disc, rays of different lengths
function sun(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  const r = rng(seed);
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + (r() - 0.5) * 0.2,
      d0 = 58 + r() * 6,
      d1 = d0 + 16 + r() * 34;
    pen(
      g,
      [Math.cos(a) * d0, Math.sin(a) * d0, Math.cos(a) * d1, Math.sin(a) * d1],
      3.2,
      seed + i,
      0xb8452f,
      { over: 0 },
    );
  }
  const disc = blob(0, 0, 52, 50, seed, 13);
  wash(g, disc, 0xf6d23a, seed + 1, 5);
  loop(g, disc, 3.4, seed + 2, 0xb8452f);
  pen(g, [-14, -4, -12, -2], 4, seed + 3);
  pen(g, [12, -5, 14, -3], 4, seed + 4);
  pen(g, [-14, 14, 0, 20, 16, 12], 3, seed + 5);
  place(c, g, x, y, s);
}

function ringPlanet(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  const body = blob(0, 0, 70, 68, seed, 14);
  wash(g, body, 0xc9703a, seed + 1, 6);
  loop(g, body, 3.4, seed + 2, PALE);
  for (let i = 0; i < 3; i++)
    pen(
      g,
      [-62 + i * 6, -26 + i * 24, -10, -34 + i * 24 + (i % 2) * 6, 56 - i * 8, -22 + i * 24],
      3,
      seed + 3 + i,
      0x8a3f1f,
    );
  const ring: number[] = [];
  for (let k = 0; k <= 22; k++) {
    const a = (k / 22) * Math.PI * 2;
    ring.push(Math.cos(a) * 130, Math.sin(a) * 28 - 0);
  }
  pen(g, ring.slice(0, 40), 3.4, seed + 9, PALE);
  pen(g, ring.slice(28), 3.4, seed + 10, PALE);
  g.rotation = -0.3;
  place(c, g, x, y, s);
}

function hotAirBalloon(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  const env = blob(0, -66, 54 + (seed % 3) * 4, 74, seed, 14);
  inked(g, env, seed % 2 ? PAL.mustard : PAL.teal, seed, 3.6);
  pen(g, [-8, -140, -16, -70, -12, -4], 2.4, seed + 1);
  pen(g, [14, -138, 22, -70, 16, -6], 2.4, seed + 2);
  inked(g, [-50, -76, 52, -80, 48, -58, -46, -54], PAL.red, seed + 3, 2.4, INK, 2);
  pen(g, [-20, 4, -17, 36], 2.2, seed + 4);
  pen(g, [18, 6, 16, 36], 2.2, seed + 5);
  inked(g, [-18, 36, 18, 35, 16, 58, -17, 60], PAL.wood, seed + 6, 2.8);
  place(c, g, x, y, s, (seed % 5) * 0.03 - 0.06);
}

function kite(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  inked(g, [1, -62, 38, 0, -2, 70, -35, 4], PAL.red, seed, 3.2);
  pen(g, [1, -62, 0, 70], 2, seed + 1);
  pen(g, [-35, 4, 38, 0], 2, seed + 2);
  pen(g, [-2, 70, -28, 120, 20, 160, -16, 210, 14, 250, -4, 300], 2, seed + 3);
  const r = rng(seed);
  for (let i = 0; i < 3; i++)
    inked(
      g,
      [-8 - r() * 4, 118 + i * 58 + r() * 12, 12, 126 + i * 58, -4, 142 + i * 58],
      i % 2 ? PAL.mustard : PAL.teal,
      seed + 10 + i,
      2,
      INK,
      2,
    );
  place(c, g, x, y, s, 0.25);
}

function pig(c: Container, x: number, y: number, s: number, dir: number, seed: number) {
  const g = new Container();
  const pk = seed % 2 ? 0xf0a6a0 : 0xe8b98f;
  const body = blob(0, 0, 54 - (seed % 2) * 8, 36 + (seed % 2) * 6, seed, 13);
  inked(g, body, pk, seed, 3.4);
  inked(g, blob(58, -6, 22, 20, seed + 1, 10), 0xf0a6a0, seed + 1, 3.2);
  inked(g, blob(78, -2, 9, 8, seed + 2, 8), 0xe08882, seed + 2, 2.4, INK, 1.5);
  pen(g, [76, -4, 77, -2], 3, seed + 3);
  pen(g, [82, -3, 82, -1], 3, seed + 4);
  inked(g, [48, -24, 58, -42, 64, -24], 0xe08882, seed + 5, 2.6, INK, 1.5);
  pen(g, [64, -14, 65, -12], 4.2, seed + 6);
  inked(g, [-8, -30, -50, -80, -62, -52, -26, -24], PALE, seed + 7, 3, INK);
  inked(g, [10, -32, 36, -98, 50, -64, 30, -26], PALE, seed + 8, 3, INK, 4);
  pen(g, [-30, 28, -34, 50], 4, seed + 9);
  pen(g, [22, 30, 24, 52], 4, seed + 10);
  pen(g, [-54, -4, -66, -22, -58, -26, -70, -34], 2.6, seed + 11);
  place(c, g, x, y, s * dir);
  g.scale.set(s * dir, s);
}

function biplane(c: Container, x: number, y: number, s: number, dir: number, seed: number) {
  const g = new Container();
  const r = rng(seed);
  inked(g, [-92, -2, -66, -26 - r() * 4, 70, -22, 98, 2, 72, 20, -66, 16], PAL.mustard, seed, 3.6);
  inked(g, [-92, -6, -126, -50 - r() * 8, -104, -48, -78, -12], PAL.red, seed + 1, 3);
  inked(g, [-60, -70 + r() * 4, 64, -66, 62, -54, -62, -58], PAL.red, seed + 2, 3);
  inked(g, [-62, 26, 62, 24 + r() * 4, 64, 38, -58, 40], PAL.red, seed + 3, 3);
  pen(g, [-34, -58, -30, 26], 3, seed + 4);
  pen(g, [-44, -58, -22, 26], 2, seed + 5);
  pen(g, [36, -56, 34, 26], 3, seed + 6);
  inked(g, blob(-8, -26, 12, 12, seed + 7, 8), 0xd9a98a, seed + 7, 2.4, INK, 2);
  pen(g, [-16, -34, 2, -34], 3.4, seed + 8);
  pen(g, [-14, -28, -13, -27], 4, seed + 9);
  pen(g, [98, 0, 108, -2, 108, 10], 3.4, seed + 10);
  const pg = new Graphics();
  pg.ellipse(112, 3, 4, 34).fill({ color: 0xffffff, alpha: 0.4 });
  g.addChild(pg);
  inked(g, blob(-38, 30, 15, 15, seed + 11, 10), 0x3a3430, seed + 11, 2.6, INK, 1.5);
  place(c, g, x, y, s * dir);
  g.scale.set(s * dir, s);
  g.rotation = (r() - 0.5) * 0.12;
}

function contrail(c: Container, x: number, y: number, len: number, dir: number, seed: number) {
  const r = rng(seed);
  const g = new Graphics();
  const pts: number[] = [];
  for (let k = 0; k <= 16; k++)
    pts.push(x - dir * ((len * k) / 16), y + Math.sin(k * 0.5 + seed) * 6 + (r() - 0.5) * 4);
  g.poly(pts, false).stroke({ width: 4, color: 0xffffff, alpha: 0.55, cap: 'round' });
  c.addChild(g);
}

function geese(c: Container, x: number, y: number, n: number, seed: number) {
  const r = rng(seed);
  const g = new Graphics();
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1,
      k = Math.ceil(i / 2);
    const px = x + side * k * (28 + r() * 14),
      py = y + k * (16 + r() * 12),
      s = 0.7 + r() * 0.6;
    g.moveTo(px - 16 * s, py + 3 * s)
      .quadraticCurveTo(px - 8 * s, py - 14 * s - r() * 4, px, py - 1)
      .quadraticCurveTo(px + 8 * s, py - 12 * s, px + 17 * s, py + 4 * s);
  }
  g.stroke({ width: 3.2, color: INK, cap: 'round', join: 'round' });
  c.addChild(g);
}

function armchairGuy(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  inked(g, [-50, -72, 52, -68, 58, 10, -54, 12], PAL.red2, seed, 3.6);
  inked(g, [-68, -22, -42, -22, -44, 42, -66, 40], PAL.red, seed + 1, 3.2);
  inked(g, [44, -20, 68, -24, 66, 44, 46, 40], PAL.red, seed + 2, 3.2);
  inked(g, [-60, 8, 60, 6, 56, 36, -56, 38], PAL.red, seed + 3, 3.2);
  inked(g, blob(2, -54, 16, 17, seed + 4, 10), 0xd9a98a, seed + 4, 2.6, INK, 2);
  pen(g, [-4, -56, -3, -55], 3, seed + 5);
  pen(g, [8, -56, 9, -55], 3, seed + 6);
  inked(g, [-26, -38, 28, -36, 22, 8, -22, 8], PAL.teal, seed + 7, 3);
  inked(g, [-14, -28, 12, -26, 12, -4, -12, -3], PAL.cream, seed + 8, 2.4, INK, 2);
  pen(g, [-8, -20, 8, -19], 1.4, seed + 9);
  pen(g, [-8, -13, 6, -12], 1.4, seed + 10);
  pen(g, [-46, 38, -54, 62], 4.2, seed + 11);
  pen(g, [48, 40, 52, 58], 4.2, seed + 12);
  place(c, g, x, y, s, 0.2);
}

function signPost(c: Container, x: number, y: number, s: number, txt: string, seed: number, rot = -0.04) {
  const g = new Container();
  pen(g, [0, 0, 2, 60, -1, 130], 6, seed);
  const w = 52 + txt.length * 9;
  inked(g, [-w, -34, w - 6, -42, w + 4, 2, -w + 4, 8], PAL.cream, seed + 1, 3.6);
  const t = title(txt, 22, PAL.red, 'Rye');
  t.position.set(-2, -16);
  t.rotation = -0.03;
  g.addChild(t);
  pen(g, [-w + 6, 4, -w + 30, 5], 1.6, seed + 2, 0x8a6a3a);
  place(c, g, x, y, s, rot);
}

function bunting(c: Container, x: number, y: number, n: number, seed: number) {
  const r = rng(seed);
  const g = new Container();
  const cols = [PAL.red, PAL.mustard, PAL.teal, PAL.cream];
  const span = n * 38;
  const pts: number[] = [];
  for (let k = 0; k <= 10; k++) pts.push((span * k) / 10, Math.sin((k / 10) * Math.PI) * 22);
  pen(g, pts, 2.6, seed);
  for (let i = 0; i < n; i++) {
    if (r() < 0.12) continue;
    const t = (i + 0.5) / n,
      fx = span * t,
      fy = Math.sin(t * Math.PI) * 22;
    inked(
      g,
      [fx - 11, fy, fx + 11 + (r() - 0.5) * 4, fy + 1, fx + (r() - 0.5) * 5, fy + 26 + r() * 6],
      cols[i % 4],
      seed + i,
      2.2,
      INK,
      2,
    );
  }
  place(c, g, x, y, 1, (r() - 0.5) * 0.1);
}

function starfield(c: Container, y0: number, y1: number, n: number, seed: number) {
  const r = rng(seed);
  const g = new Graphics();
  const d = new Graphics();
  const clumps = Array.from({ length: 12 }, () => [-300 + r() * 600, y0 + r() * (y1 - y0)]);
  for (let i = 0; i < n; i++) {
    const cl = clumps[Math.floor(r() * clumps.length)];
    const near = r() < 0.65;
    const x = near ? cl[0] + (r() - 0.5) * 220 : -350 + r() * 700;
    const y = near ? cl[1] + (r() - 0.5) * 260 : y0 + r() * (y1 - y0);
    const k = r();
    if (k < 0.55) d.circle(x, y, 1.2 + r() * 2.2);
    else if (k < 0.85) {
      const s = 3 + r() * 5,
        a = (r() - 0.5) * 0.6;
      g.moveTo(x - s * Math.cos(a), y - s * Math.sin(a)).lineTo(x + s * Math.cos(a), y + s * Math.sin(a));
      g.moveTo(x + s * 0.7 * Math.sin(a), y - s * 0.9).lineTo(x - s * 0.4 * Math.sin(a), y + s * 0.9);
    } else {
      const s = 4 + r() * 4;
      for (let q = 0; q < 3; q++) {
        const a = q * 1.05 + r() * 0.2;
        g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s).lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      }
    }
  }
  d.fill({ color: 0xfff3d6, alpha: 0.85 });
  g.stroke({ width: 1.5, color: 0xfff3d6, alpha: 0.9, cap: 'round' });
  c.addChild(d, g);
}

function satellite(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  inked(g, [-26, -24, 28, -28, 26, 26, -28, 28], PAL.brass, seed, 3.2, PALE);
  inked(g, [40, -20, 108, -26, 112, 20, 42, 24], PAL.teal, seed + 1, 2.8, PALE);
  inked(g, [-44, -14, -108, -22, -104, 30, -44, 22], PAL.teal, seed + 2, 2.8, PALE);
  pen(g, [60, -22, 62, 22], 1.6, seed + 3, PALE);
  pen(g, [84, -24, 86, 20], 1.6, seed + 4, PALE);
  pen(g, [-62, -17, -64, 26], 1.6, seed + 5, PALE);
  pen(g, [-104, -22, -92, 4, -100, 30], 2.4, seed + 6, PALE); // crack
  pen(g, [2, -28, -2, -52, 10, -62], 2.6, seed + 7, PALE);
  inked(g, blob(12, -66, 8, 8, seed + 8, 8), PAL.red, seed + 8, 2.4, PALE, 1.5);
  place(c, g, x, y, s, rot);
}

function ufo(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  const beam = new Graphics();
  beam.poly([-26, 18, 32, 20, 100, 240, -88, 232]).fill({ color: 0xfff3a8, alpha: 0.22 });
  g.addChild(beam);
  scrib(g, -60, 40, 120, 200, 0xfff3a8, seed + 30, 5, 0.5);
  inked(g, [-28, -4, -22, -34, 6, -42, 30, -26, 30, -2], 0x8fd3c8, seed, 3, PALE);
  inked(g, [-86, 8, -44, -6, 44, -8, 90, 10, 50, 26, -50, 24], 0xb8b2a2, seed + 1, 3.4, PALE);
  for (const [lx, c2] of [
    [-48, PAL.red],
    [-10, PAL.mustard],
    [24, PAL.red],
    [56, PAL.mustard],
  ] as [number, number][]) {
    const d = new Graphics();
    d.circle(lx, 11, 4.2 + (lx % 3)).fill(c2);
    g.addChild(d);
  }
  inked(g, blob(2, -22, 6, 7, seed + 2, 7), 0x9ec25a, seed + 2, 2, PALE, 1);
  place(c, g, x, y, s, -0.12);
}

function rocket(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  inked(g, [-24, 42, -28, -26, -2, -94, 26, -32, 22, 42], 0xe9e4d6, seed, 3.4, PALE);
  inked(g, [-28, -26, -2, -94, 26, -32, 4, -38], PAL.red, seed + 1, 3, PALE, 2);
  inked(g, [-24, 16, -58, 60, -24, 42], PAL.red, seed + 2, 3, PALE);
  inked(g, [22, 18, 46, 48, 22, 40], PAL.red, seed + 3, 3, PALE);
  inked(g, blob(-1, -8, 11, 12, seed + 4, 9), PAL.teal, seed + 4, 2.6, PALE, 1.5);
  inked(g, [-14, 44, 18, 44, 6, 100, -2, 72, -10, 96], PAL.mustard, seed + 5, 2.6, PALE, 5);
  pen(g, [-16, 30, 14, 31], 1.6, seed + 6, PALE);
  place(c, g, x, y, s, rot);
}

function sock(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  inked(g, [-12, -34, 14, -36, 16, 4, 38, 22, 28, 36, -4, 30, -14, 6], 0xe9e4d6, seed, 3, PALE);
  pen(g, [-12, -22, 14, -24], 3, seed + 1, PAL.red);
  place(c, g, x, y, s, rot);
}

function moonDisc(c: Container, x: number, y: number, r: number) {
  const g = new Container();
  const rr = rng(71);
  const body: number[] = [];
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2,
      k = 1 + (rr() - 0.5) * 0.02 + Math.sin(a * 3 + 1) * 0.006;
    body.push(Math.cos(a) * r * k, Math.sin(a) * r * k);
  }
  wash(g, body, 0xb5b09f, 72, 14);
  wash(g, body, 0xd9d4c4, 73, 4);
  loop(g, body, 5, 74, 0x3a3a46);
  for (let i = 0; i < 9; i++) {
    const a = rr() * Math.PI * 2,
      d = rr() * r * 0.7,
      cr = 12 + rr() * 44;
    const cx = Math.cos(a) * d,
      cy = Math.sin(a) * d;
    const cp = blob(cx, cy, cr, cr * (0.7 + rr() * 0.25), 80 + i, 11);
    wash(g, cp, 0xa9a493, 90 + i, 3);
    loop(g, cp, 2.6 + rr() * 1.2, 100 + i, 0x3a3a46);
    if (rr() < 0.5) scrib(g, cx - cr * 0.5, cy - cr * 0.3, cr, cr * 0.8, 0x6c6858, 120 + i, 3, 0.5);
  }
  place(c, g, x, y);
}

function duck(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  inked(g, blob(0, 12, 46, 30, seed, 12), 0xf3cf43, seed, 3.4, PALE);
  inked(g, [-46, 2, -80, -14, -76, 2, -50, 20], 0xf3cf43, seed + 1, 3, PALE);
  inked(g, blob(34, -22, 24, 23, seed + 2, 10), 0xf3cf43, seed + 2, 3.2, PALE);
  inked(g, [54, -28, 84, -20, 54, -10], 0xe5791f, seed + 3, 2.6, PALE, 2);
  pen(g, [40, -31, 41, -30], 5, seed + 4, PALE);
  pen(g, [-16, 16, 10, 8, 4, 32], 2.6, seed + 5, 0xb98b18);
  place(c, g, x, y, s, rot);
}

function teacup(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  inked(g, [-40, -26, 40, -28, 32, 20, 12, 34, -12, 32, -32, 20], 0xe9e4d6, seed, 3, PALE);
  inked(g, [-38, -27, 0, -34, 38, -28, 4, -18], 0x6b4226, seed + 1, 2, PALE, 1);
  pen(g, [40, -14, 62, -12, 62, 8, 36, 8], 3, seed + 2, PALE);
  pen(g, [-10, -44, -2, -58, -12, -72], 2, seed + 3, PALE);
  place(c, g, x, y, s, rot);
}

function door(c: Container, x: number, y: number, s: number) {
  const g = new Container();
  inked(g, [-34, 2, -33, -90, 0, -110, 35, -88, 33, 0], 0x6b2f2a, 901, 3.2, 0xcfcfcf);
  const k = new Graphics();
  k.circle(18, -44, 4).fill(PAL.brass);
  g.addChild(k);
  pen(g, [-20, -70, -20, -20], 1.6, 902, 0xcfcfcf);
  place(c, g, x, y, s, 0.05);
}

// hand-lettered biome ribbons: every one cut and painted differently
export function banner(txt: string, variant = 0): Container {
  const c = new Container();
  const t0 = title(txt, [34, 38, 32, 36, 40, 26, 30][variant % 7], PAL.red, 'Rye');
  const tw = Math.max(t0.width, 120);
  const w = tw / 2 + 36 + (variant % 3) * 8;
  const seed = 40 + variant * 13;
  let tcol = PAL.red;
  if (variant === 0) {
    // cardboard scrap on a string
    pen(c, [-w * 0.7, -52, -w * 0.5, -22], 2, seed, INK);
    pen(c, [w * 0.7, -50, w * 0.45, -22], 2, seed + 1, INK);
    inked(
      c,
      [-w, -26, -w * 0.3, -30, w * 0.4, -24, w, -28, w - 6, 8, w * 0.5, 30, -w * 0.4, 26, -w + 4, 30],
      0xdcc08e,
      seed + 2,
      3.6,
      INK,
      5,
    );
    scrib(c, -w + 10, -24, w * 2 - 30, 40, 0xa88a52, seed + 3, 4, 0.4);
    tcol = PAL.red2;
  } else if (variant === 1) {
    // ribbon, one end flipped
    inked(c, [-w, -28, w, -32, w + 20, 0, w - 2, 30, -w, 26, -w + 18, 0], PAL.cream, seed, 3.6, INK, 3);
    inked(c, [w, -32, w + 34, -22, w + 20, 0, w + 38, 22, w, 30], PAL.red2, seed + 1, 3, INK, 3);
    pen(c, [-w + 8, 20, -w * 0.3, 22], 1.6, seed + 2, 0x8a6a3a);
  } else if (variant === 2) {
    // painted plank with nails and a patch
    inked(c, [-w, -28, w, -32, w + 4, 30, -w - 6, 28], PAL.wood, seed, 3.8, INK, 4);
    pen(c, [-w + 4, -6, 0, -3, w, -9], 1.6, seed + 1, PAL.wood2);
    for (const nx of [-w + 14, w - 14]) {
      const d = new Graphics();
      d.circle(nx, -14 + (nx > 0 ? 3 : 0), 3).fill(INK);
      c.addChild(d);
    }
    inked(c, [w * 0.35, 8, w * 0.8, 6, w * 0.78, 30, w * 0.38, 32], PAL.teal, seed + 2, 2.4, INK, 2);
    pen(c, [w * 0.4, 12, w * 0.4 + 5, 12], 1.6, seed + 3);
    pen(c, [w * 0.74, 28, w * 0.74 + 5, 27], 1.6, seed + 4);
    tcol = PAL.cream;
  } else if (variant === 3) {
    // navy scrap with a crossed-out first try
    inked(c, [-w, -26, w, -30, w - 8, 28, -w + 10, 30], 0x1f2b52, seed, 3.4, PALE, 4);
    const x1 = title('HIGH', 15, PALE, 'Rye');
    x1.position.set(-w + 36, -40);
    x1.rotation = -0.1;
    c.addChild(x1);
    pen(c, [-w + 8, -36, -w + 66, -48], 2.6, seed + 1, PAL.red);
    tcol = PAL.mustard;
  } else if (variant === 4) {
    // pale paper, a long ink drip
    inked(c, [-w, -30, w + 6, -26, w - 2, 28, -w + 6, 32], 0xe6e0d0, seed, 3.4, 0x3a3a46, 4);
    pen(c, [w * 0.3, 28, w * 0.31, 50, w * 0.3, 62], 3, seed + 1, 0x3a3a46);
    inked(c, blob(w * 0.3, 66, 3.5, 5, seed + 2, 6), 0x3a3a46, seed + 2, 1, 0x3a3a46, 0);
    tcol = 0x3a3a46;
  } else if (variant === 5) {
    // barely there: letters on a torn corner
    inked(c, [-w + 20, -22, w - 10, -26, w, 4, w - 30, 28, -w + 6, 22, -w, 0], 0x2a2a38, seed, 2.6, PALE, 3);
    tcol = 0xcfcfcf;
    pen(c, [w + 8, -4, w + 40, -4, w + 30, -12], 2.6, seed + 1, PALE);
  } else {
    // scorched
    inked(c, [-w, -28, w, -32, w + 8, 4, w - 6, 30, -w + 6, 28, -w - 4, 0], 0x1a1412, seed, 3.4, PAL.red, 2);
    scrib(c, -w, -28, w * 2, 56, PAL.red, seed + 1, 6, 0.6);
    tcol = PAL.mustard;
  }
  const t = title(txt, [34, 38, 32, 36, 40, 26, 30][variant % 7], tcol, 'Rye');
  t.rotation = (variant % 2 ? 1 : -1) * 0.025;
  t.position.set(((variant % 3) - 1) * 4, 2);
  c.addChild(t);
  c.rotation = (((variant * 37) % 9) - 4) * 0.008;
  return c;
}

export function buildSky(yOf: (alt: number) => number, altOf: (floors: number) => number): Container {
  const c = new Container();
  const Y = (f: number) => yOf(altOf(f));

  sun(c, -250, Y(160) - 220, 1.2, 77);
  // rooftop row: 30 .. 300. Crowded in one corner, empty in the other.
  waterTower(c, -270, Y(48), 1.05, 101);
  signPost(c, 215, Y(36), 1, 'ROUTE 9', 330);
  chimney(c, 262, Y(98), 1.15, 200);
  pigeons(c, 238, Y(98) - 128, 12, 4);
  antenna(c, -290, Y(130), 220);
  washing(c, -120, Y(170) - 200, 140);
  hotAirBalloon(c, 190, Y(225), 0.78, 341);
  bunting(c, -300, Y(280), 8, 150);

  // clouds: 300 .. 3000. Few of them, none alike.
  cloud(c, -190, Y(330), 1.25, 301);
  cloud(c, 215, Y(520), 0.8, 302, 0xf6dde0);
  grumpy(c);
  cloud(c, -230, Y(1000), 0.9, 304);
  armchairGuy(c, 150, Y(1180), 1, 380);
  kite(c, -260, Y(1450), 0.85, 350);
  cloud(c, 40, Y(1500), 1.5, 305, 0xfff6e2);
  pig(c, -120, Y(2150), 1, 1, 390);
  cloud(c, 230, Y(2400), 1.1, 306, 0xf6dde0);
  cloud(c, -290, Y(2750), 0.7, 307);

  function grumpy(cc: Container) {
    cloud(cc, 120, Y(720), 1.3, 303, 0xd8dbe8, 0x8a8aa6, 'grumpy');
  }

  // jet lane: 3000 .. 10000
  contrail(c, -150, Y(3300), 520, 1, 401);
  biplane(c, -210, Y(3300), 0.95, 1, 410);
  geese(c, 160, Y(3900), 7, 441);
  contrail(c, 380, Y(4700), 640, -1, 402);
  biplane(c, 190, Y(4700), 0.7, -1, 417);
  hotAirBalloon(c, -230, Y(5500), 0.6, 450);
  signPost(c, 215, Y(6300), 0.9, 'LANE 2', 460, 0.05);
  contrail(c, -40, Y(7900), 480, 1, 403);
  biplane(c, -150, Y(7900), 1.15, 1, 424);
  pig(c, 190, Y(9100), 0.8, -1, 470);

  // low orbit: 10000 .. 40000
  starfield(c, Y(100000), Y(10200), 170, 77);
  ringPlanet(c, 130, Y(16500), 0.9, 88);
  satellite(c, -230, Y(12500), 0.9, 0.5, 500);
  ufo(c, 190, Y(14200), 1, 480);
  rocket(c, -200, Y(19000), 0.85, 0.7, 490);
  sock(c, 200, Y(23000), 1, 2.4, 495);
  satellite(c, 190, Y(28500), 0.7, -0.6, 509);
  rocket(c, -240, Y(34500), 0.6, -0.5, 497);
  armchairGuy(c, 160, Y(38000), 0.8, 499);

  // the moon: 40000 .. 70000
  moonDisc(c, -120, Y(52000), 270);
  const fl = new Graphics();
  fl.moveTo(128, Y(52000) - 262)
    .lineTo(134, Y(52000) - 420)
    .stroke({ width: 6, color: 0x3a3a46, cap: 'round' });
  c.addChild(fl);
  inked(
    c,
    [134, Y(52000) - 420, 212, Y(52000) - 404, 196, Y(52000) - 386, 214, Y(52000) - 370, 133, Y(52000) - 366],
    PAL.red,
    600,
    3,
    0x3a3a46,
  );

  // deep nothing: things that should not be here
  duck(c, -190, Y(78000), 1.4, 0.4, 700);
  teacup(c, 180, Y(86000), 1.1, -0.5, 710);
  door(c, -60, Y(92000), 1.1);
  duck(c, 220, Y(96000), 0.5, -1.1, 720);
  const hello = title('hello?', 40, 0xbdbdbd, 'Rye');
  hello.position.set(150, Y(99000));
  hello.alpha = 0.55;
  c.addChild(hello);
  return c;
}
