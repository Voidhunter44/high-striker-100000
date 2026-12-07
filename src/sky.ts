import { Container, Graphics } from 'pixi.js';
import { INK, dots, ellipsePts, line, rectPts, rng, shape } from './art';
import { PAL, title } from './fairground';

const CREAM_LIGHT = 0xfff6e2;

function cloud(c: Container, x: number, y: number, s: number, seed: number, tint = 0xfff6e2, shade = 0x9a8fb0) {
  const r = rng(seed);
  const g = new Container();
  const n = 4 + Math.floor(r() * 3);
  const puffs: { x: number; y: number; rx: number; ry: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5;
    const mid = 1 - Math.abs(t) * 1.3;
    puffs.push({ x: t * 230 + (r() - 0.5) * 30, y: -mid * 34 - r() * 12, rx: 44 + mid * 30 + r() * 16, ry: 32 + mid * 26 + r() * 10 });
  }
  puffs.sort((a, b) => a.y - b.y);
  shape(g, [-125, 2, 125, 2, 110, 22, -110, 24], tint, { seed: seed + 40, amp: 2.5, w: 4, shade });
  puffs.forEach((p, i) => shape(g, ellipsePts(p.x, p.y, p.rx, p.ry, 18), tint, { seed: seed + i, amp: 3.5, w: 4.2, shade, light: 0xffffff }));
  // flat belly so it sits like a drawn cloud, not a ball pile
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

function chimney(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  shape(g, rectPts(-26, -110, 52, 110), PAL.red2, { seed, amp: 2, w: 4.5, shade: INK });
  for (let i = 0; i < 5; i++) line(g, -26, -100 + i * 22, 26, -100 + i * 22, 2, INK, seed + i);
  shape(g, rectPts(-34, -126, 68, 18), 0x9a9288, { seed: seed + 9, amp: 1.5, w: 4 });
  // smoke
  for (let i = 0; i < 3; i++) shape(g, ellipsePts(8 + i * 10, -160 - i * 40, 22 + i * 6, 16 + i * 4, 14), 0xf0e8d8, { seed: seed + 20 + i, amp: 2, w: 3, noInk: false });
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

function waterTower(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  for (const lx of [-34, 34]) line(g, lx, 0, lx * 1.25, 150, 7, INK, seed + lx);
  line(g, -40, 90, 40, 150, 4, INK, seed + 1);
  line(g, 40, 90, -40, 150, 4, INK, seed + 2);
  shape(g, [-52, 0, -48, -96, 48, -96, 52, 0], PAL.wood, { seed, amp: 2.4, w: 5, shade: PAL.wood2, light: 0xffe2b0 });
  for (const hy of [-72, -24]) shape(g, rectPts(-53, hy - 5, 106, 10), 0x6a6258, { seed: seed + hy, amp: 1, w: 3 });
  shape(g, [-62, -96, 0, -142, 62, -96], PAL.red2, { seed: seed + 3, amp: 2, w: 5, shade: INK });
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

function antenna(c: Container, x: number, y: number, seed: number) {
  line(c, x, y, x, y - 190, 5, INK, seed);
  for (let i = 0; i < 4; i++) line(c, x - 44 + i * 4, y - 60 - i * 36, x + 44 - i * 4, y - 60 - i * 36, 4, INK, seed + i);
  shape(c, rectPts(x - 36, y - 6, 72, 20), PAL.wood2, { seed: seed + 9, amp: 1, w: 3.5 });
}

function bird(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Graphics();
  g.moveTo(-26, 4).quadraticCurveTo(-13, -22, 0, -2).quadraticCurveTo(13, -22, 26, 4);
  g.stroke({ width: 5, color: INK, cap: 'round', join: 'round' });
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
  void seed;
}

function blimp(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  shape(g, ellipsePts(0, 0, 150, 56, 28), 0xe9dfc4, { seed, amp: 3, w: 5.5, shade: 0x8a7a5a, light: 0xffffff });
  shape(g, [-150, -4, 150, -4, 150, 12, -150, 12], PAL.red, { seed: seed + 1, amp: 2, w: 3, off: 0 });
  shape(g, [-132, 0, -190, -46, -166, 4], PAL.red2, { seed: seed + 2, amp: 2, w: 4.5 });
  shape(g, [-132, 8, -190, 52, -166, 8], PAL.red2, { seed: seed + 3, amp: 2, w: 4.5 });
  shape(g, [-34, 52, 34, 52, 30, 80, -30, 80], PAL.wood, { seed: seed + 4, amp: 1.6, w: 4.5 });
  const t = title('HIGH STRIKER', 20, PAL.navy, 'Bowlby One');
  t.position.set(0, -4);
  g.addChild(t);
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

function biplane(c: Container, x: number, y: number, s: number, dir: number, seed: number) {
  const g = new Container();
  shape(g, [-96, -4, -70, -26, 74, -22, 100, 0, 76, 20, -70, 18], PAL.mustard, { seed, amp: 2.4, w: 5, shade: 0x9a6a14, light: 0xfff0b0 });
  shape(g, [-96, -8, -134, -52, -110, -52, -80, -14], PAL.red, { seed: seed + 1, amp: 2, w: 4.5 });
  shape(g, rectPts(-62, -70, 124, 14), PAL.red, { seed: seed + 2, amp: 1.6, w: 4.5, shade: INK });
  shape(g, rectPts(-62, 24, 124, 14), PAL.red, { seed: seed + 3, amp: 1.6, w: 4.5, shade: INK });
  for (const sx of [-34, 34]) {
    line(g, sx, -56, sx, 24, 4, INK, seed + sx);
    line(g, sx - 10, -56, sx + 10, 24, 2.5, INK, seed + sx + 1);
  }
  shape(g, ellipsePts(-6, -22, 14, 14, 12), 0xd9a98a, { seed: seed + 4, amp: 1, w: 3.5 });
  shape(g, [-14, -32, 4, -32, 2, -44, -12, -44], PAL.wood2, { seed: seed + 5, amp: 1, w: 3.5 });
  shape(g, [96, -4, 106, -8, 106, 10, 96, 6], 0x6a6258, { seed: seed + 6, amp: 1, w: 3.5 });
  // blurred prop
  const pg = new Graphics();
  pg.ellipse(110, 0, 5, 36).fill({ color: 0xffffff, alpha: 0.45 });
  g.addChild(pg);
  shape(g, ellipsePts(-40, 26, 18, 18, 12), 0x3a3430, { seed: seed + 7, amp: 1, w: 3.5 });
  g.position.set(x, y);
  g.scale.set(s * dir, s);
  c.addChild(g);
}

function contrail(c: Container, x: number, y: number, len: number, dir: number, seed: number) {
  const r = rng(seed);
  for (let i = 0; i < 3; i++) {
    const g = new Graphics();
    const pts: number[] = [];
    for (let k = 0; k <= 12; k++) pts.push(x - dir * (len * k) / 12, y + (i - 1) * 9 + (r() - 0.5) * 5);
    g.poly(pts, false).stroke({ width: 3, color: 0xffffff, alpha: 0.7 - i * 0.12 });
    c.addChild(g);
  }
}

function sparkle(c: Container, x: number, y: number, s: number, col = 0xfff3d6) {
  const g = new Graphics();
  g.poly([0, -s, s * 0.18, -s * 0.18, s, 0, s * 0.18, s * 0.18, 0, s, -s * 0.18, s * 0.18, -s, 0, -s * 0.18, -s * 0.18]).fill(col);
  g.position.set(x, y);
  c.addChild(g);
}

function satellite(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  const INKL = 0xf1e6cf;
  shape(g, rectPts(-28, -28, 56, 56), PAL.brass, { seed, amp: 2, w: 4, ink: INKL, shade: 0x6a4a10, light: 0xffffff });
  for (const sx of [-1, 1]) {
    const x0 = sx > 0 ? 40 : -112;
    shape(g, rectPts(x0, -22, 72, 44), PAL.teal, { seed: seed + sx + 3, amp: 1.5, w: 3.5, ink: INKL, shade: 0x0b2a2a });
    for (let i = 1; i < 4; i++) line(g, x0 + i * 18, -22, x0 + i * 18, 22, 2, INKL, seed + i);
    line(g, x0, 0, x0 + 72, 0, 2, INKL, seed);
  }
  line(g, 0, -28, 0, -58, 4, INKL, seed + 9);
  shape(g, ellipsePts(0, -62, 9, 9, 10), PAL.red, { seed: seed + 8, amp: 1, w: 3, ink: INKL });
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = rot;
  c.addChild(g);
}

function moonDisc(c: Container, x: number, y: number, r: number) {
  const g = new Container();
  const INKL = 0x3a3a46;
  shape(g, ellipsePts(0, 0, r, r, 44), 0xd9d4c4, { seed: 71, amp: 5, w: 8, shade: 0x6c6858, light: 0xffffff, ink: INKL });
  const R = rng(77);
  for (let i = 0; i < 11; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.72, cr = 14 + R() * 42;
    shape(g, ellipsePts(Math.cos(a) * d, Math.sin(a) * d, cr, cr * 0.82, 16), 0xb2ad9c, { seed: 80 + i, amp: 2, w: 4, ink: INKL, shade: 0x6c6858 });
    shape(g, ellipsePts(Math.cos(a) * d + 4, Math.sin(a) * d + 6, cr * 0.6, cr * 0.46, 12), 0x9a9584, { seed: 120 + i, amp: 1.4, w: 2, ink: INKL, noInk: true });
  }
  g.position.set(x, y);
  c.addChild(g);
}

function duck(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  const INKL = INK;
  shape(g, ellipsePts(0, 12, 46, 30, 18), 0xf3cf43, { seed, amp: 2, w: 5, shade: 0xa87a14, light: 0xfff3a8, ink: INKL });
  shape(g, [-48, 0, -78, -16, -50, 18], 0xf3cf43, { seed: seed + 1, amp: 1.6, w: 4.5, ink: INKL });
  shape(g, ellipsePts(34, -22, 24, 24, 14), 0xf3cf43, { seed: seed + 2, amp: 1.6, w: 5, light: 0xfff3a8, ink: INKL });
  shape(g, [54, -26, 82, -18, 54, -10], 0xe5791f, { seed: seed + 3, amp: 1.2, w: 4, ink: INKL });
  const e = new Graphics();
  e.circle(40, -30, 4.5).fill(INK);
  g.addChild(e);
  shape(g, [-16, 14, 12, 6, 6, 32], 0xe0b92c, { seed: seed + 4, amp: 1, w: 3.5, ink: INKL });
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = rot;
  c.addChild(g);
}

function teacup(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  const INKL = 0xf1e6cf;
  shape(g, [-40, -26, 40, -26, 32, 20, 12, 34, -12, 34, -32, 20], 0xe9e4d6, { seed, amp: 1.8, w: 4, ink: INKL, shade: 0x5a5a6a, light: 0xffffff });
  shape(g, ellipsePts(0, -26, 40, 9, 16), 0x6b4226, { seed: seed + 1, amp: 1, w: 3.5, ink: INKL });
  shape(g, [40, -14, 62, -12, 62, 8, 36, 8, 36, 0, 52, 0, 52, -6, 38, -6], 0xe9e4d6, { seed: seed + 2, amp: 1, w: 3.5, ink: INKL });
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = rot;
  c.addChild(g);
}

function door(c: Container, x: number, y: number, s: number) {
  const g = new Container();
  const INKL = 0xcfcfcf;
  shape(g, [-34, 0, -34, -88, 0, -108, 34, -88, 34, 0], 0x6b2f2a, { seed: 901, amp: 1.6, w: 4, ink: INKL, shade: INK });
  const k = new Graphics();
  k.circle(18, -44, 4).fill(PAL.brass);
  g.addChild(k);
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

function balloon(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  shape(g, ellipsePts(0, -70, 62, 78, 22), PAL.mustard, { seed, amp: 3, w: 5, shade: 0x9a6a14, light: 0xfff0b0 });
  shape(g, [-12, -146, 12, -146, 22, -20, -22, -20], PAL.red, { seed: seed + 1, amp: 2.4, w: 3, off: 2 });
  shape(g, [-62, -66, 62, -66, 56, -50, -56, -48], PAL.teal, { seed: seed + 2, amp: 2.4, w: 3 });
  line(g, -26, 0, -16, 40, 3, INK, seed + 3);
  line(g, 26, 0, 16, 40, 3, INK, seed + 4);
  shape(g, rectPts(-20, 40, 40, 26), PAL.wood, { seed: seed + 5, amp: 1.6, w: 4 });
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = (seed % 5) * 0.03 - 0.06;
  c.addChild(g);
}

function kite(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  shape(g, [0, -60, 38, 0, 0, 74, -38, 0], PAL.red, { seed, amp: 2, w: 4.5, shade: INK, light: 0xff9a7a });
  line(g, 0, -60, 0, 74, 2.5, INK, seed + 1);
  line(g, -38, 0, 38, 0, 2.5, INK, seed + 2);
  const t = new Graphics();
  t.moveTo(0, 74).bezierCurveTo(-30, 120, 30, 150, -4, 210).bezierCurveTo(-30, 250, 20, 270, 0, 320).stroke({ width: 2.5, color: INK });
  g.addChild(t);
  for (let i = 0; i < 3; i++) shape(g, [-12, 120 + i * 60, 12, 130 + i * 60, -2, 146 + i * 60], i % 2 ? PAL.mustard : PAL.teal, { seed: seed + 10 + i, amp: 1.2, w: 3 });
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = 0.25;
  c.addChild(g);
}

function pigFly(c: Container, x: number, y: number, s: number, dir: number, seed: number) {
  const g = new Container();
  shape(g, ellipsePts(0, 0, 54, 38, 18), 0xf0a6a0, { seed, amp: 2.4, w: 5, shade: 0xa8554e, light: 0xffd6cf });
  shape(g, ellipsePts(58, -6, 24, 22, 14), 0xf0a6a0, { seed: seed + 1, amp: 2, w: 5, light: 0xffd6cf });
  shape(g, ellipsePts(76, -2, 11, 9, 10), 0xdc7f7a, { seed: seed + 2, amp: 1, w: 3 });
  shape(g, [50, -26, 62, -42, 66, -24], 0xdc7f7a, { seed: seed + 3, amp: 1, w: 3.5 });
  shape(g, [-8, -30, -60, -92, -30, -22], 0xfff6e2, { seed: seed + 4, amp: 2.4, w: 4, shade: 0x9a8fb0 });
  shape(g, [6, -32, 24, -96, 40, -28], 0xfff6e2, { seed: seed + 5, amp: 2.4, w: 4, shade: 0x9a8fb0 });
  for (const lx of [-30, 24]) line(g, lx, 30, lx - 2, 52, 6, INK, seed + lx);
  line(g, -54, -4, -70, -14, 4, INK, seed + 6);
  const e = new Graphics(); e.circle(62, -12, 3.5).fill(INK); g.addChild(e);
  g.position.set(x, y);
  g.scale.set(s * dir, s);
  c.addChild(g);
}

function ufo(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  const beam = new Graphics();
  beam.poly([-30, 20, 30, 20, 90, 230, -90, 230]).fill({ color: 0xfff3a8, alpha: 0.28 });
  g.addChild(beam);
  shape(g, ellipsePts(0, -14, 30, 26, 14), 0x8fd3c8, { seed, amp: 1.6, w: 4, ink: 0xf1e6cf, light: 0xffffff });
  shape(g, ellipsePts(0, 8, 84, 22, 20), 0xb8b2a2, { seed: seed + 1, amp: 2.2, w: 4.5, ink: 0xf1e6cf, shade: 0x5a5a6a, light: 0xffffff });
  for (const lx of [-50, -16, 16, 50]) { const d = new Graphics(); d.circle(lx, 10, 4.5).fill(lx % 2 ? PAL.red : PAL.mustard); g.addChild(d); }
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = -0.1;
  c.addChild(g);
}

function rocket(c: Container, x: number, y: number, s: number, rot: number, seed: number) {
  const g = new Container();
  const INKL = 0xf1e6cf;
  shape(g, [-26, 40, -26, -30, 0, -92, 26, -30, 26, 40], 0xe9e4d6, { seed, amp: 1.8, w: 4.5, ink: INKL, shade: 0x5a5a6a, light: 0xffffff });
  shape(g, [-26, -30, 0, -92, 26, -30], PAL.red, { seed: seed + 1, amp: 1.4, w: 4, ink: INKL });
  shape(g, [-26, 14, -54, 56, -26, 40], PAL.red, { seed: seed + 2, amp: 1.4, w: 4, ink: INKL });
  shape(g, [26, 14, 54, 56, 26, 40], PAL.red, { seed: seed + 3, amp: 1.4, w: 4, ink: INKL });
  shape(g, ellipsePts(0, -8, 11, 11, 10), PAL.teal, { seed: seed + 4, amp: 1, w: 3.5, ink: INKL });
  shape(g, [-16, 42, 16, 42, 4, 96, -2, 70, -8, 90], PAL.mustard, { seed: seed + 5, amp: 2.4, w: 3.5, ink: INKL });
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = rot;
  c.addChild(g);
}

function signPost(c: Container, x: number, y: number, s: number, txt: string, seed: number) {
  const g = new Container();
  line(g, 0, 0, 0, 120, 8, INK, seed);
  shape(g, [-110, -34, 100, -40, 108, 4, -104, 10], PAL.cream, { seed, amp: 2.4, w: 5, shade: 0x8a6a3a, light: 0xffffff });
  const t = title(txt, 22, PAL.red, 'Rye');
  t.position.set(0, -14);
  t.rotation = -0.03;
  g.addChild(t);
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

function armchair(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  shape(g, [-50, -70, 50, -70, 56, 10, -56, 10], PAL.red2, { seed, amp: 2.4, w: 5, shade: INK, light: 0xff9a7a });
  shape(g, [-64, -20, -44, -20, -44, 40, -64, 40], PAL.red, { seed: seed + 1, amp: 2, w: 4.5 });
  shape(g, [44, -20, 64, -20, 64, 40, 44, 40], PAL.red, { seed: seed + 2, amp: 2, w: 4.5 });
  shape(g, [-58, 10, 58, 10, 54, 36, -54, 36], PAL.red, { seed: seed + 3, amp: 2, w: 4.5 });
  shape(g, ellipsePts(0, -52, 17, 18, 12), 0xd9a98a, { seed: seed + 4, amp: 1.2, w: 3.5 });
  shape(g, [-26, -38, 26, -38, 22, 8, -22, 8], PAL.teal, { seed: seed + 5, amp: 1.6, w: 4 });
  shape(g, [-12, -26, 12, -26, 12, -4, -12, -4], PAL.cream, { seed: seed + 6, amp: 1, w: 3 });
  line(g, -44, 36, -50, 56, 6, INK, seed + 7);
  line(g, 44, 36, 50, 56, 6, INK, seed + 8);
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = 0.2;
  c.addChild(g);
}

function grumpyCloud(c: Container, x: number, y: number, s: number, seed: number) {
  cloud(c, x, y, s, seed, 0xd8dbe8, 0x6a6a86);
  const g = new Container();
  for (const ex of [-34, 34]) { const e = new Graphics(); e.ellipse(ex, -34, 8, 12).fill(INK); g.addChild(e); }
  line(g, -56, -64, -16, -52, 5, INK, seed);
  line(g, 56, -66, 16, -52, 5, INK, seed + 1);
  line(g, -26, -4, 0, -14, 4, INK, seed + 2);
  line(g, 0, -14, 26, -4, 4, INK, seed + 3);
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

export function banner(txt: string, w = 520): Container {
  const c = new Container();
  const pts = [-w / 2, -28, w / 2, -28, w / 2 + 18, 0, w / 2, 28, -w / 2, 28, -w / 2 - 18, 0];
  shape(c, pts, PAL.cream, { seed: txt.length * 31, amp: 2.2, w: 5, shade: 0x8a6a3a, light: 0xffffff });
  const t = title(txt, 36, PAL.red, 'Rye');
  c.addChild(t);
  return c;
}

export function buildSky(yOf: (alt: number) => number, altOf: (floors: number) => number): Container {
  const c = new Container();
  const r = rng(2468);
  const Y = (f: number) => yOf(altOf(f));

  // rooftop row: 30 .. 300 floors
  for (let i = 0; i < 4; i++) waterTower(c, i % 2 ? 230 + r() * 70 : -290 - r() * 50, Y(40 + i * 55), 0.9 + r() * 0.3, 100 + i);
  chimney(c, -250, Y(70), 1, 200);
  chimney(c, 270, Y(150), 1.2, 210);
  antenna(c, -300, Y(120), 220);
  blimp(c, -150, Y(240), 1, 230);
  for (let i = 0; i < 9; i++) bird(c, -300 + r() * 600, Y(35 + r() * 250), 0.7 + r() * 0.7, i);

  // rooftop gags
  signPost(c, 250, Y(55), 1, 'YOU ARE HERE', 330);
  balloon(c, -230, Y(95), 0.9, 340);
  kite(c, 260, Y(190), 0.9, 350);
  balloon(c, 200, Y(260), 0.7, 360);

  // clouds: 300 .. 3000 floors
  for (let i = 0; i < 11; i++) {
    const f = 260 * Math.pow(11.5, i / 10);
    cloud(c, (i % 2 ? 1 : -1) * (150 + r() * 150), Y(f), 0.8 + r() * 0.9, 300 + i, i % 5 === 0 ? 0xf6dde0 : 0xfff6e2);
  }

  grumpyCloud(c, 190, Y(700), 1.1, 370);
  armchair(c, -180, Y(1300), 1, 380);
  pigFly(c, 170, Y(1650), 1, -1, 390);
  balloon(c, -240, Y(2500), 0.8, 395);
  kite(c, 240, Y(620), 0.8, 398);

  // jet lane: 3000 .. 10000
  for (let i = 0; i < 7; i++) {
    const f = 3000 * Math.pow(10000 / 3000, i / 6);
    const dir = i % 2 ? -1 : 1;
    const x = (i % 2 ? 1 : -1) * (120 + r() * 120);
    contrail(c, x - dir * 110, Y(f), 560, dir, 400 + i);
    biplane(c, x, Y(f), 0.8 + r() * 0.35, dir, 410 + i * 7);
  }
  for (let v = 0; v < 2; v++) for (let i = 0; i < 7; i++) bird(c, (v ? 120 : -200) + i * 30, Y(6000 + v * 900) + Math.abs(i - 3) * 22, 0.9, i);

  pigFly(c, -200, Y(4000), 0.8, 1, 440);
  balloon(c, 250, Y(6050), 0.6, 450);
  signPost(c, 235, Y(9100), 0.9, 'WRONG WAY UP', 460);

  // orbit: 10000 .. 40000
  for (let i = 0; i < 70; i++) sparkle(c, -340 + r() * 680, Y(10000 + r() * 90000), 3 + r() * 9);
  for (let i = 0; i < 6; i++) satellite(c, -280 + r() * 560, Y(10500 + i * 4800), 0.8 + r() * 0.4, r() * 6, 500 + i * 9);

  ufo(c, 210, Y(12900), 1, 480);
  rocket(c, -220, Y(17700), 0.9, 0.5, 490);
  ufo(c, -200, Y(22500), 0.8, 495);
  rocket(c, 230, Y(27300), 0.8, -0.4, 497);
  armchair(c, 150, Y(32100), 0.9, 499);

  // moon: 40000 .. 70000
  moonDisc(c, -120, Y(52000), 270);
  const fl = new Graphics();
  fl.moveTo(130, Y(52000) - 265).lineTo(130, Y(52000) - 420).stroke({ width: 7, color: 0x3a3a46 });
  c.addChild(fl);
  shape(c, [130, Y(52000) - 420, 214, Y(52000) - 398, 130, Y(52000) - 368], PAL.red, { seed: 600, amp: 2, w: 4, ink: 0x3a3a46 });

  // deep nothing: things that should not be here
  duck(c, -190, Y(78000), 1.4, 0.4, 700);
  teacup(c, 180, Y(86000), 1.1, -0.5, 710);
  door(c, -60, Y(92000), 1.1);
  duck(c, 220, Y(96000), 0.5, -1.1, 720);
  const hello = title('hello?', 40, 0xbdbdbd, 'Rye');
  hello.position.set(150, Y(99000));
  hello.alpha = 0.55;
  c.addChild(hello);
  dots(c, -360, Y(100000) - 300, 720, 600, 0xffffff, 18, 0.12, 9);
  return c;
}
