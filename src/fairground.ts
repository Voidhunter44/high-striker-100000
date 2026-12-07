import { Container, Graphics, Text } from 'pixi.js';
import { INK, dots, ellipsePts, line, rectPts, rng, shape } from './art';

export const PAL = {
  cream: 0xf3e3bf, cream2: 0xe6cf9c, red: 0xb8412f, red2: 0x8e2f24, mustard: 0xe3a72f, teal: 0x2f7f7a,
  navy: 0x24365e, grass: 0x7f8f4a, grass2: 0x65763a, dirt: 0xb98a58, dirt2: 0x946a42, wood: 0x8a5a36, wood2: 0x6b4226,
  brass: 0xd9a441, hillA: 0xd8a98b, hillB: 0xc58f78, hillC: 0xad7a6a,
};

export function title(txt: string, size: number, fill: number, font = 'Rye', stroke = INK, sw = 0, wrap = 0) {
  const t = new Text({
    text: txt,
    style: {
      fontFamily: `"${font}", Georgia, serif`, fontSize: size, fill,
      stroke: sw ? { color: stroke, width: sw, join: 'round' } : undefined,
      align: 'center', wordWrap: wrap > 0, wordWrapWidth: wrap, letterSpacing: 1, lineHeight: size * 1.1,
    },
  });
  t.anchor.set(0.5);
  return t;
}

function tent(c: Container, x: number, w: number, h: number, a: number, b: number, seed: number) {
  const g = new Container();
  const bodyH = h * 0.5;
  const n = 6;
  // wall stripes
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + (w / n) * i;
    shape(g, rectPts(x0, -bodyH, w / n, bodyH), i % 2 ? a : PAL.cream, { seed: seed + i, amp: 2, w: 3.5, shade: INK });
  }
  // doorway
  shape(g, [-w * 0.1, 0, -w * 0.1, -bodyH * 0.62, 0, -bodyH * 0.78, w * 0.1, -bodyH * 0.62, w * 0.1, 0], PAL.navy, { seed: seed + 20, amp: 2, w: 4 });
  // roof wedges
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 - 12 + ((w + 24) / n) * i;
    const x1 = x0 + (w + 24) / n;
    shape(g, [x0, -bodyH, x1, -bodyH, 0, -h], i % 2 ? PAL.cream2 : b, { seed: seed + 40 + i, amp: 2.4, w: 3.5, shade: INK });
  }
  // scalloped valance
  const sc = 9;
  for (let i = 0; i < sc; i++) {
    const x0 = -w / 2 - 12 + ((w + 24) / sc) * i;
    const sw = (w + 24) / sc;
    const pts: number[] = [x0, -bodyH];
    for (let k = 0; k <= 8; k++) {
      const a2 = (k / 8) * Math.PI;
      pts.push(x0 + sw / 2 - Math.cos(a2) * (sw / 2), -bodyH + Math.sin(a2) * 24);
    }
    pts.push(x0 + sw, -bodyH);
    shape(g, pts, i % 2 ? PAL.mustard : PAL.red, { seed: seed + 60 + i, amp: 1.2, w: 3 });
  }
  // finial + pennant
  line(g, 0, -h, 0, -h - 56, 5, INK, seed);
  shape(g, [0, -h - 56, 46, -h - 42, 0, -h - 28], PAL.red, { seed: seed + 90, amp: 2, w: 3.5 });
  g.position.set(x, 0);
  c.addChild(g);
}

function ferris(c: Container, x: number, r: number, seed: number) {
  const g = new Container();
  const rr = rng(seed);
  const cy = -r - 70;
  // A-frame legs with a cross brace
  shape(g, [-r * 0.62, 0, -r * 0.5, 0, 5, cy + 6, -9, cy + 6], PAL.wood2, { seed, amp: 2, w: 4 });
  shape(g, [r * 0.62, 0, r * 0.5, 0, 9, cy + 6, -5, cy + 6], PAL.wood2, { seed: seed + 1, amp: 2, w: 4 });
  line(g, -r * 0.5, -r * 0.45, r * 0.5, -r * 0.45, 4, PAL.wood2, seed + 2);
  // rim: two passes that do not quite close, like a hand drawn circle
  const rim = new Graphics();
  const arc = (rad: number, a0: number, sweep: number, w: number, col: number, wob: number) => {
    const p: number[] = [];
    for (let i = 0; i <= 44; i++) {
      const a = a0 + (i / 44) * sweep;
      const k = rad + (rr() - 0.5) * wob + Math.sin(a * 3 + seed) * wob;
      p.push(Math.cos(a) * k, cy + Math.sin(a) * k);
    }
    rim.poly(p, false).stroke({ width: w, color: col, cap: 'round', join: 'round' });
  };
  arc(r, 0.4, Math.PI * 2 + 0.25, 8, INK, 1.6);
  arc(r, 0.46, Math.PI * 2 + 0.1, 3.5, PAL.mustard, 1.2);
  g.addChild(rim);
  const nsp = 10;
  for (let i = 0; i < nsp; i++) {
    const a = (i / nsp) * Math.PI * 2 + 0.2;
    line(g, 0, cy, Math.cos(a) * r, cy + Math.sin(a) * r, 2.6, INK, seed + i);
  }
  const cols = [PAL.red, PAL.mustard, PAL.red, PAL.teal, PAL.cream, PAL.red, PAL.mustard];
  for (let i = 0; i < nsp; i++) {
    const a = (i / nsp) * Math.PI * 2 + 0.2;
    const px = Math.cos(a) * r, py = cy + Math.sin(a) * r;
    const sw = (rr() - 0.5) * 0.35;
    const gc = new Container();
    // hanger lines to the pivot, then a small gondola with a striped roof
    line(gc, 0, 0, -13, 24, 2.4, INK, seed + 20 + i);
    line(gc, 0, 0, 13, 24, 2.4, INK, seed + 40 + i);
    shape(gc, [-17, 22, 17, 22, 14, 50, -14, 50], cols[(i * 3) % 7], { seed: seed + 60 + i, amp: 1.6, w: 3.2 });
    shape(gc, [-20, 22, 0, 12, 20, 22], PAL.cream2, { seed: seed + 80 + i, amp: 1.2, w: 3 });
    gc.position.set(px, py);
    gc.rotation = sw;
    g.addChild(gc);
  }
  shape(g, ellipsePts(0, cy, 16, 16, 14), PAL.brass, { seed: seed + 99, amp: 1.2, w: 4.5, light: 0xffffff });
  g.position.set(x, 0);
  c.addChild(g);
}

function post(c: Container, x: number, h: number, seed: number) {
  shape(c, rectPts(x - 7, -h, 14, h), PAL.wood2, { seed, amp: 1.8, w: 3.5, shade: INK });
}

function bunting(c: Container, x0: number, x1: number, y: number, sag: number, seed: number) {
  const r = rng(seed);
  const g = new Graphics();
  const pts: number[] = [];
  const sagAt = (t: number) => 4 * t * (1 - t) * sag + Math.sin(t * 9 + seed) * 3;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    pts.push(x0 + (x1 - x0) * t, y + sagAt(t));
  }
  g.poly(pts, false).stroke({ width: 3, color: INK, cap: 'round' });
  c.addChild(g);
  // only red, mustard and cream, in no fixed order; some flags missing or torn short
  const cols = [PAL.red, PAL.mustard, PAL.cream, PAL.red, PAL.mustard];
  let t = 0.03;
  while (t < 0.97) {
    const x = x0 + (x1 - x0) * t;
    const yy = y + sagAt(t);
    const wd = 9 + r() * 12;
    const hh = 22 + r() * 22;
    if (r() > 0.12) shape(c, [x - wd, yy - 1, x + wd, yy + 1 + r() * 3, x + (r() - 0.5) * 8, yy + hh], cols[Math.floor(r() * cols.length)], { seed: seed + Math.floor(t * 100), amp: 1.4, w: 2.8 });
    t += (wd * 2 + 2 + r() * 8) / Math.abs(x1 - x0);
  }
}

function bulbs(c: Container, pts: number[]) {
  const g = new Graphics();
  const r = rng(pts.length * 7 + 3);
  for (let i = 0; i < pts.length; i += 2) {
    if (r() < 0.1) continue; // one burnt out now and then
    const rad = 4 + r() * 1.6;
    const x = pts[i] + (r() - 0.5) * 3, y = pts[i + 1] + (r() - 0.5) * 3;
    g.circle(x, y, rad).fill(r() < 0.8 ? 0xfff0c0 : 0xf2d98a);
    g.circle(x, y, rad).stroke({ width: 1.8 + r(), color: INK });
  }
  c.addChild(g);
}

interface Spec { x: number; y: number; h: number; w: number; col: number; hat: number; kind?: 'kid' | 'arm' | 'balloon' | 'skirt'; flip?: number }
function person(c: Container, p: Spec, seed: number) {
  const r = rng(seed);
  const g = new Container();
  const H = p.h, W = p.w;
  const skin = [0xd9a98a, 0xc58b66, 0x9a6444, 0xe8bf9f][Math.floor(r() * 4)];
  const dir = p.flip ?? 1;
  if (p.kind === 'arm') {
    // arm up, pointing at the tower
    line(g, 8 * dir, -H * 0.7, 30 * dir, -H * 1.12, 6, INK, seed + 3);
    line(g, 8 * dir, -H * 0.7, 30 * dir, -H * 1.12, 3, skin, seed + 4);
  }
  if (p.kind === 'balloon') {
    line(g, 6 * dir, -H * 0.7, 18 * dir, -H * 2.0, 2, INK, seed + 5);
    shape(g, ellipsePts(20 * dir, -H * 2.3, 20, 25, 14), PAL.red, { seed: seed + 6, amp: 1.4, w: 3.2, light: 0xffffff });
  }
  const body = p.kind === 'skirt'
    ? [-W * 0.35, -H * 0.62, -W * 0.8, 0, W * 0.8, 0, W * 0.35, -H * 0.62]
    : [-W * 0.7, 0, -W * 0.5, -H * 0.66, W * 0.5, -H * 0.66, W * 0.7, 0];
  shape(g, body, p.col, { seed, amp: 1.6, w: 3.2, shade: INK });
  const hr = Math.min(13, H * 0.2);
  shape(g, ellipsePts(0, -H * 0.66 - hr * 0.9, hr, hr * 1.08, 14), skin, { seed: seed + 1, amp: 1, w: 3.2 });
  // eyes and a mouth, small
  const f = new Graphics();
  f.circle(-hr * 0.35 + dir * 2, -H * 0.66 - hr * 1.0, 1.5).fill(INK);
  f.circle(hr * 0.35 + dir * 2, -H * 0.66 - hr * 1.0, 1.5).fill(INK);
  f.ellipse(dir * 2, -H * 0.66 - hr * 0.45, 3, r() < 0.5 ? 3.5 : 1.2).fill(INK);
  g.addChild(f);
  if (p.hat === 1) shape(g, [-hr - 5, -H * 0.66 - hr * 1.5, hr + 5, -H * 0.66 - hr * 1.5, hr - 2, -H * 0.66 - hr * 2.9, -hr + 2, -H * 0.66 - hr * 2.9], PAL.navy, { seed: seed + 2, amp: 1.2, w: 3.2 });
  if (p.hat === 2) shape(g, [-hr - 9, -H * 0.66 - hr * 1.5, hr + 9, -H * 0.66 - hr * 1.5, hr, -H * 0.66 - hr * 1.9, hr - 2, -H * 0.66 - hr * 2.5, -hr + 2, -H * 0.66 - hr * 2.5, -hr, -H * 0.66 - hr * 1.9], PAL.wood2, { seed: seed + 2, amp: 1.2, w: 3.2 });
  if (p.hat === 3) shape(g, [-hr - 2, -H * 0.66 - hr * 1.6, hr + 2, -H * 0.66 - hr * 1.6, 0, -H * 0.66 - hr * 3.3], PAL.mustard, { seed: seed + 2, amp: 1.2, w: 3.2 });
  g.position.set(p.x, p.y);
  c.addChild(g);
}

function hay(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  shape(g, [-44, 0, -46, -44, 44, -44, 46, 0], 0xd8b24a, { seed, amp: 2.2, w: 4, shade: INK, light: 0xfff0b0 });
  for (let i = -3; i <= 3; i++) line(g, i * 12, -4, i * 12 + 4, -40, 2, INK, seed + i);
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

function crate(c: Container, x: number, y: number, s: number, seed: number) {
  const g = new Container();
  shape(g, rectPts(-30, -56, 60, 56), PAL.wood, { seed, amp: 1.6, w: 4, shade: INK });
  line(g, -30, -56, 30, 0, 3, INK, seed + 1);
  line(g, 30, -56, -30, 0, 3, INK, seed + 2);
  g.position.set(x, y);
  g.scale.set(s);
  c.addChild(g);
}

/** Everything at ground level: distant hills to the foreground crowd. Origin is the ground line, x centred. */
export function buildFairground(): Container {
  const c = new Container();
  const r = rng(4242);

  // distant hills in three muted layers
  const hills = [
    { y: -120, a: 60, col: PAL.hillC, seed: 1 },
    { y: -70, a: 46, col: PAL.hillB, seed: 2 },
    { y: -30, a: 34, col: PAL.hillA, seed: 3 },
  ];
  hills.forEach((h) => {
    const pts: number[] = [-760, 40];
    for (let x = -760; x <= 760; x += 70) pts.push(x, h.y - Math.sin(x * 0.006 + h.seed * 2) * h.a - r() * 14);
    pts.push(760, 40);
    shape(c, pts, h.col, { seed: h.seed, amp: 3, w: 4, off: 0 });
  });

  ferris(c, -190, 135, 300);
  tent(c, 285, 250, 280, PAL.teal, PAL.teal, 500);
  tent(c, -48, 170, 190, PAL.red, PAL.red, 600);

  // ground
  const gr = new Container();
  const topPts: number[] = [-800, 0];
  for (let x = -800; x <= 800; x += 40) topPts.push(x, 2 + Math.sin(x * 0.03) * 4 + r() * 6);
  topPts.push(800, 700, -800, 700);
  shape(gr, topPts, PAL.grass, { seed: 7, amp: 2, w: 5, shade: PAL.grass2, off: 0 });
  // dirt path
  shape(gr, [-90, 4, 90, 4, 260, 400, -260, 400], PAL.dirt, { seed: 8, amp: 4, w: 4, shade: PAL.dirt2, off: 0 });
  dots(gr, -240, 40, 480, 320, PAL.dirt2, 16, 0.35, 11);
  // grass tufts
  for (let i = 0; i < 44; i++) {
    const x = -740 + r() * 1480, y = 30 + r() * 300;
    if (Math.abs(x) < 140 + y * 0.45) continue;
    line(gr, x, y, x - 8, y - 22, 3, PAL.grass2, i);
    line(gr, x, y, x + 2, y - 28, 3, PAL.grass2, i + 100);
    line(gr, x, y, x + 10, y - 20, 3, PAL.grass2, i + 200);
  }
  c.addChild(gr);

  // poles, bunting and bulbs
  post(c, -330, 330, 700);
  post(c, 400, 360, 701);
  bunting(c, -330, -250, -312, 24, 800);
  bunting(c, -48, 400, -330, 80, 900);
  const bp: number[] = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    bp.push(-330 + 730 * t, -250 + 40 * Math.sin(t * Math.PI * 3) * 0.2 + 4 * t * (1 - t) * 90);
  }
  bulbs(c, bp);

  // props
  hay(c, -420, 60, 1, 1000);
  hay(c, 440, 70, 1.15, 1010);
  crate(c, -330, 52, 1, 1020);
  crate(c, 345, 40, 0.8, 1030);

  // picket fence along the front
  for (let x = -760; x <= 760; x += 46) {
    if (Math.abs(x) < 70) continue;
    shape(c, [x - 13, 372, x - 13, 318, x, 304, x + 13, 318, x + 13, 372], PAL.cream, { seed: 3000 + x, amp: 1.6, w: 4, shade: 0x8a6a3a });
  }
  shape(c, rectPts(-760, 326, 690, 12), PAL.cream2, { seed: 3101, amp: 1.2, w: 3.5 });
  shape(c, rectPts(70, 326, 690, 12), PAL.cream2, { seed: 3102, amp: 1.2, w: 3.5 });

  // crowd: uneven groups, different heights, kids, a couple pointing
  const P: Spec[] = [
    { x: -255, y: 118, h: 84, w: 17, col: PAL.red, hat: 2, kind: 'arm', flip: 1 },
    { x: -222, y: 128, h: 70, w: 18, col: PAL.teal, hat: 0, kind: 'skirt' },
    { x: -190, y: 112, h: 44, w: 11, col: PAL.mustard, hat: 0, kind: 'balloon' },
    { x: -330, y: 190, h: 90, w: 19, col: PAL.navy, hat: 1 },
    { x: -150, y: 170, h: 78, w: 16, col: PAL.cream2, hat: 3, flip: -1 },
    { x: 150, y: 125, h: 92, w: 18, col: PAL.mustard, hat: 1, kind: 'arm', flip: -1 },
    { x: 178, y: 133, h: 62, w: 16, col: PAL.red, hat: 0, kind: 'skirt', flip: -1 },
    { x: 262, y: 160, h: 76, w: 17, col: PAL.teal, hat: 2, flip: -1 },
    { x: 296, y: 168, h: 40, w: 10, col: PAL.red, hat: 0, flip: -1 },
    { x: 118, y: 205, h: 86, w: 18, col: PAL.navy, hat: 0 },
  ];
  P.forEach((p, i) => person(c, p, 2000 + i * 13));
  return c;
}

/** the strongman machine itself, base and a tall post with brass plates */
export function buildTower(top: number, marks: { y: number; text: string }[]): Container {
  const c = new Container();
  const w = 54;
  // post
  shape(c, rectPts(-w / 2, top, w, -top), PAL.wood, { seed: 31, amp: 2, w: 6, shade: PAL.wood2, light: 0xffe2b0 });
  // wood grain
  const grain = new Graphics();
  const r = rng(77);
  for (let i = 0; i < 90; i++) {
    const x = -w / 2 + 6 + r() * (w - 12);
    const y = top + r() * -top;
    grain.moveTo(x, y).lineTo(x + (r() - 0.5) * 3, y + 30 + r() * 120);
  }
  grain.stroke({ width: 1.8, color: PAL.wood2, alpha: 0.7 });
  c.addChild(grain);
  // brass rails
  shape(c, rectPts(-w / 2 + 11, top, 6, -top), PAL.brass, { seed: 32, amp: 1, w: 2.5, noInk: false });
  shape(c, rectPts(w / 2 - 17, top, 6, -top), PAL.brass, { seed: 33, amp: 1, w: 2.5 });
  // base: big painted cabinet
  shape(c, rectPts(-110, -140, 220, 140), PAL.red, { seed: 35, amp: 2.6, w: 6, shade: PAL.red2, light: 0xffc9a0 });
  shape(c, rectPts(-92, -118, 184, 96), PAL.cream, { seed: 36, amp: 2, w: 4 });
  const t1 = title('STRIKE', 36, PAL.red, 'Rye');
  t1.position.set(0, -92);
  c.addChild(t1);
  const t2 = title('TEST YOUR LUNGS', 12, PAL.navy, 'Rye');
  t2.position.set(0, -52);
  c.addChild(t2);
  shape(c, rectPts(-124, -156, 248, 26), PAL.mustard, { seed: 37, amp: 1.6, w: 5 });
  // plates on the post
  marks.forEach((m, i) => {
    const y = m.y;
    line(c, 27, y, 68, y, 6, PAL.wood2, 95 + i);
    shape(c, [48, y - 22, 172, y - 22, 180, y, 172, y + 22, 48, y + 22, 40, y], PAL.brass, { seed: 90 + i, amp: 1.2, w: 4.5, light: 0xffffff, shade: 0x8a5a20 });
    const t = title(m.text, 30, INK, 'Bowlby One');
    t.position.set(110, y);
    c.addChild(t);
  });
  return c;
}

/** arched masthead lettering: each letter placed on an arc with its own bounce, a second ink plate underneath */
export function buildSign(): Container {
  const c = new Container();
  const word = 'HIGH STRIKER';
  const R = 900;
  const r = rng(91);
  const adv = 0.058;
  const start = -adv * (word.length - 1) / 2;
  [{ dx: 5, dy: 5, col: PAL.red }, { dx: 0, dy: 0, col: PAL.navy }].forEach((pass) => {
    for (let i = 0; i < word.length; i++) {
      if (word[i] === ' ') continue;
      const a = start + i * adv;
      const sz = 80 + (i % 3) * 5;
      const t = title(word[i], sz, pass.col, 'Rye');
      const bounce = Math.sin(i * 1.7) * 5;
      t.position.set(Math.sin(a) * R + pass.dx, -Math.cos(a) * R + R - 40 + bounce + pass.dy);
      t.rotation = a + (Math.sin(i * 2.3) * 0.04);
      c.addChild(t);
    }
  });
  void r;
  // ribbon underneath
  shape(c, [-190, 118, 190, 108, 176, 140, 190, 170, -190, 176, -178, 144], PAL.red, { seed: 61, amp: 2, w: 4.5, shade: PAL.red2 });
  const rt = title('100,000 FLOORS', 26, PAL.cream, 'Bowlby One');
  rt.position.set(0, 142);
  rt.rotation = -0.012;
  c.addChild(rt);
  return c;
}
