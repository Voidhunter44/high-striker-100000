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
  const cy = -r - 40;
  // A-frame legs
  shape(g, [-r * 0.78, 0, -r * 0.62, 0, 4, cy + 4, -10, cy + 4], PAL.wood2, { seed, amp: 2, w: 4 });
  shape(g, [r * 0.78, 0, r * 0.62, 0, 10, cy + 4, -4, cy + 4], PAL.wood2, { seed: seed + 1, amp: 2, w: 4 });
  const rim = new Graphics();
  rim.poly(ellipsePts(0, cy, r, r, 40)).stroke({ width: 9, color: INK });
  rim.poly(ellipsePts(0, cy, r, r, 40)).stroke({ width: 5, color: PAL.cream2 });
  rim.poly(ellipsePts(0, cy, r * 0.62, r * 0.62, 30)).stroke({ width: 5, color: INK });
  rim.poly(ellipsePts(0, cy, r * 0.62, r * 0.62, 30)).stroke({ width: 2.5, color: PAL.cream2 });
  g.addChild(rim);
  const cols = [PAL.red, PAL.mustard, PAL.teal, PAL.cream];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.1;
    const px = Math.cos(a) * r, py = cy + Math.sin(a) * r;
    line(g, 0, cy, px, py, 3.5, INK, seed + i);
    // gondola hangs straight down
    shape(g, [px - 17, py + 6, px + 17, py + 6, px + 14, py + 40, px - 14, py + 40], cols[i % 4], { seed: seed + 10 + i, amp: 1.6, w: 3.5, shade: INK });
    shape(g, [px - 20, py + 6, px, py - 6, px + 20, py + 6], PAL.red2, { seed: seed + 30 + i, amp: 1.2, w: 3 });
    // lamp
    const lamp = new Graphics();
    lamp.circle(px, py - 2, 14).fill({ color: 0xffe38a, alpha: 0.22 });
    lamp.circle(px, py - 2, 4.5).fill(0xffe9a8);
    g.addChild(lamp);
  }
  // hub
  shape(g, ellipsePts(0, cy, 22, 22, 18), PAL.brass, { seed: seed + 50, amp: 1.4, w: 4.5, light: 0xffffff });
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
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    pts.push(x0 + (x1 - x0) * t, y + 4 * t * (1 - t) * sag);
  }
  g.poly(pts, false).stroke({ width: 3.5, color: INK });
  c.addChild(g);
  const cols = [PAL.red, PAL.mustard, PAL.teal, PAL.cream];
  for (let i = 1; i < 24; i += 1) {
    const t = i / 24;
    const x = x0 + (x1 - x0) * t;
    const yy = y + 4 * t * (1 - t) * sag;
    const wob = (r() - 0.5) * 4;
    shape(c, [x - 15, yy, x + 15, yy + 2, x + wob, yy + 38 + r() * 6], cols[i % 4], { seed: seed + i, amp: 1.4, w: 3, off: 2 });
  }
}

function bulbs(c: Container, pts: number[]) {
  const g = new Graphics();
  for (let i = 0; i < pts.length; i += 2) g.circle(pts[i], pts[i + 1], 15).fill({ color: 0xffe38a, alpha: 0.2 });
  for (let i = 0; i < pts.length; i += 2) g.circle(pts[i], pts[i + 1], 5).fill(0xffeeb8);
  for (let i = 0; i < pts.length; i += 2) g.circle(pts[i], pts[i + 1], 5).stroke({ width: 2, color: INK });
  c.addChild(g);
}

function person(c: Container, x: number, y: number, s: number, col: number, hat: number, seed: number) {
  const r = rng(seed);
  const g = new Container();
  shape(g, [-16, 0, -12, -52, 12, -52, 16, 0], col, { seed, amp: 1.6, w: 3.5, shade: INK });
  shape(g, ellipsePts(0, -66, 12, 13, 14), 0xd9a98a, { seed: seed + 1, amp: 1, w: 3.5 });
  if (hat) {
    shape(g, [-18, -72, 18, -72, 14, -80, 6, -92 - r() * 6, -6, -92 - r() * 6, -14, -80], hat, { seed: seed + 2, amp: 1.2, w: 3.5 });
  }
  g.position.set(x, y);
  g.scale.set(s);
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

  // faint rollercoaster against the hills
  const rc = new Graphics();
  const rcPts: number[] = [];
  for (let x = -520; x <= 520; x += 20) rcPts.push(x, -150 - Math.abs(Math.sin(x * 0.012)) * 150 - (x > 100 ? (x - 100) * 0.1 : 0));
  rc.poly(rcPts, false).stroke({ width: 5, color: 0x7a4a43, alpha: 0.65 });
  for (let i = 0; i < rcPts.length; i += 8) rc.moveTo(rcPts[i], rcPts[i + 1]).lineTo(rcPts[i], -80).stroke({ width: 3, color: 0x7a4a43, alpha: 0.55 });
  c.addChild(rc);

  ferris(c, -250, 190, 300);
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
  bunting(c, -330, -48, -310, 70, 800);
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

  // crowd
  const shirts = [PAL.red, PAL.teal, PAL.mustard, PAL.navy, PAL.cream2];
  const hats = [0, PAL.navy, PAL.red2, 0, PAL.wood2];
  [[-200, 110, 1.1], [-150, 135, 1.2], [-250, 140, 1.0], [165, 120, 1.15], [215, 150, 1.2], [120, 160, 1.1], [270, 130, 1.0]].forEach((p, i) => {
    person(c, p[0], p[1], p[2], shirts[i % 5], hats[i % 5], 2000 + i * 13);
  });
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
  const t1 = title('STRIKE!', 44, PAL.red, 'Rye');
  t1.position.set(0, -84);
  c.addChild(t1);
  const t2 = title('TEST YOUR LUNGS', 17, PAL.navy, 'Bowlby One');
  t2.position.set(0, -44);
  c.addChild(t2);
  shape(c, rectPts(-124, -156, 248, 26), PAL.mustard, { seed: 37, amp: 1.6, w: 5 });
  // plates on the post
  marks.forEach((m, i) => {
    const y = m.y;
    shape(c, [-62, y - 24, 62, y - 24, 70, y, 62, y + 24, -62, y + 24, -70, y], PAL.brass, { seed: 90 + i, amp: 1.2, w: 4.5, light: 0xffffff, shade: 0x8a5a20 });
    const t = title(m.text, 30, INK, 'Bowlby One');
    t.position.set(0, y);
    c.addChild(t);
  });
  return c;
}

export function buildSign(): Container {
  const c = new Container();
  shape(c, [-250, -60, 250, -60, 262, -20, 250, 22, -250, 22, -262, -20], PAL.navy, { seed: 51, amp: 2.2, w: 6, shade: INK, light: 0x5a78b0 });
  shape(c, [-232, -46, 232, -46, 240, -18, 232, 8, -232, 8, -240, -18], PAL.navy, { seed: 52, amp: 1.5, w: 2.5, noInk: false });
  const t = title('HIGH STRIKER', 66, PAL.cream, 'Rye', INK, 0);
  t.position.set(0, -20);
  c.addChild(t);
  const b: number[] = [];
  for (let i = 0; i < 13; i++) b.push(-236 + i * 39.3, -58);
  for (let i = 0; i < 13; i++) b.push(-236 + i * 39.3, 20);
  bulbs(c, b);
  return c;
}
