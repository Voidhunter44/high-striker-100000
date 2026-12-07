import { Container, Graphics, Text } from 'pixi.js';
import { BIOMES, MAX_FLOORS, altOf } from './biomes';

export const WORLD_H = 9000; // pixels from the ground to the bell
export const INK = 0x2a1a14;
export const yOfAlt = (a: number) => -a * WORLD_H;

// small seeded rng so the world is the same every run
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const outline = (g: Graphics, w = 6) => g.stroke({ width: w, color: INK, join: 'round', cap: 'round' });

export function label(txt: string, size: number, fill = 0xfff3d6, stroke = INK, sw = 8) {
  const t = new Text({
    text: txt,
    style: { fontFamily: 'Impact, "Arial Black", sans-serif', fontSize: size, fill, stroke: { color: stroke, width: sw, join: 'round' }, align: 'center', letterSpacing: 2 },
  });
  t.anchor.set(0.5);
  return t;
}

function cloud(x: number, y: number, s: number, col = 0xffffff) {
  const g = new Graphics();
  g.circle(-60, 10, 42).circle(-10, -14, 56).circle(48, 2, 46).circle(90, 20, 30).rect(-100, 10, 220, 42);
  g.fill(col);
  outline(g, 5);
  g.position.set(x, y);
  g.scale.set(s);
  return g;
}

function balloon(x: number, y: number, col: number) {
  const g = new Graphics();
  g.ellipse(0, 0, 26, 32).fill(col);
  outline(g, 5);
  g.moveTo(0, 32).lineTo(-6, 48).lineTo(6, 48).lineTo(0, 32).fill(col);
  outline(g, 4);
  g.moveTo(0, 48).bezierCurveTo(14, 70, -14, 90, 0, 120);
  g.stroke({ width: 3, color: INK });
  g.ellipse(-9, -10, 6, 10).fill({ color: 0xffffff, alpha: 0.5 });
  g.position.set(x, y);
  return g;
}

function plane(x: number, y: number, s: number, dir: number) {
  const g = new Graphics();
  g.roundRect(-90, -16, 180, 32, 16).fill(0xf4efe6);
  outline(g, 5);
  g.poly([-20, 0, 30, -4, 10, -62, -14, -62]).fill(0xd9534f);
  outline(g, 5);
  g.poly([-20, 4, 30, 8, 10, 62, -14, 62]).fill(0xc9453f);
  outline(g, 5);
  g.poly([-84, -10, -100, -48, -66, -12]).fill(0xd9534f);
  outline(g, 5);
  for (let i = 0; i < 6; i++) g.circle(-50 + i * 20, -2, 5).fill(0x6f9ed8);
  g.position.set(x, y);
  g.scale.set(s * dir, s);
  return g;
}

function satellite(x: number, y: number, s: number, rot: number) {
  const g = new Graphics();
  g.rect(-22, -22, 44, 44).fill(0xd8b04a);
  outline(g, 5);
  for (const sx of [-1, 1]) {
    g.rect(sx * 36 - (sx > 0 ? 0 : 70), -16, 70, 32).fill(0x3566c9);
    outline(g, 4);
    for (let i = 1; i < 4; i++) g.moveTo(sx * 36 - (sx > 0 ? 0 : 70) + i * 17.5, -16).lineTo(sx * 36 - (sx > 0 ? 0 : 70) + i * 17.5, 16).stroke({ width: 2, color: INK });
  }
  g.moveTo(0, -22).lineTo(0, -48).stroke({ width: 4, color: INK });
  g.circle(0, -52, 7).fill(0xd9534f);
  outline(g, 3);
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = rot;
  return g;
}

function moon(x: number, y: number, r: number) {
  const g = new Graphics();
  g.circle(0, 0, r).fill(0xdcd9cf);
  outline(g, 10);
  const R = rng(77);
  for (let i = 0; i < 9; i++) {
    const a = R() * Math.PI * 2, d = R() * r * 0.7, cr = 14 + R() * 40;
    g.circle(Math.cos(a) * d, Math.sin(a) * d, cr).fill(0xb9b5a8);
    outline(g, 4);
  }
  g.position.set(x, y);
  return g;
}

function duck(x: number, y: number, s: number, rot: number) {
  const g = new Graphics();
  g.ellipse(0, 10, 40, 28).fill(0xf6d23a);
  outline(g, 5);
  g.circle(34, -20, 22).fill(0xf6d23a);
  outline(g, 5);
  g.poly([52, -22, 76, -16, 52, -10]).fill(0xf28c28);
  outline(g, 4);
  g.circle(40, -26, 4).fill(INK);
  g.position.set(x, y);
  g.scale.set(s);
  g.rotation = rot;
  return g;
}

function tent(x: number, w: number, h: number, c1: number, c2: number) {
  const g = new Graphics();
  g.rect(-w / 2, -h * 0.55, w, h * 0.55).fill(c2);
  outline(g, 6);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + (w / n) * i;
    g.poly([x0, -h * 0.55, x0 + w / n, -h * 0.55, 0, -h]).fill(i % 2 ? c1 : 0xfff3d6);
  }
  g.poly([-w / 2, -h * 0.55, w / 2, -h * 0.55, 0, -h]);
  outline(g, 6);
  g.moveTo(0, -h).lineTo(0, -h - 40).stroke({ width: 5, color: INK });
  g.poly([0, -h - 40, 34, -h - 30, 0, -h - 20]).fill(0xd9534f);
  outline(g, 4);
  g.position.set(x, 0);
  return g;
}

function wheel(x: number, r: number) {
  const g = new Graphics();
  g.moveTo(x - r * 0.7, 0).lineTo(x, -r).lineTo(x + r * 0.7, 0).stroke({ width: 8, color: INK });
  g.circle(x, -r - 20, r).stroke({ width: 8, color: INK });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.moveTo(x, -r - 20).lineTo(x + Math.cos(a) * r, -r - 20 + Math.sin(a) * r).stroke({ width: 4, color: INK });
    g.roundRect(x + Math.cos(a) * r - 14, -r - 20 + Math.sin(a) * r - 10, 28, 24, 6).fill(i % 2 ? 0xd9534f : 0xf6d23a);
    outline(g, 4);
  }
  g.circle(x, -r - 20, 14).fill(0xd8b04a);
  outline(g, 5);
  return g;
}

function waterTower(x: number, y: number) {
  const g = new Graphics();
  g.poly([-50, 0, -40, 90, 40, 90, 50, 0]).fill(0xa06a45);
  outline(g, 6);
  g.rect(-52, 0, 104, 30).fill(0x7c4e32);
  outline(g, 5);
  g.poly([-56, 0, 0, -44, 56, 0]).fill(0x8a5a3b);
  outline(g, 6);
  for (const lx of [-34, 34]) g.moveTo(lx, 90).lineTo(lx * 1.2, 190).stroke({ width: 6, color: INK });
  g.position.set(x, y);
  return g;
}

function blimp(x: number, y: number, s: number) {
  const g = new Graphics();
  g.ellipse(0, 0, 130, 50).fill(0xe8e2d0);
  outline(g, 6);
  g.rect(-130, -6, 260, 12).fill(0xd9534f);
  g.ellipse(0, 0, 130, 50);
  outline(g, 6);
  g.poly([-120, 0, -160, -34, -150, 0]).fill(0xd9534f);
  outline(g, 5);
  g.roundRect(-30, 46, 60, 22, 6).fill(0x7c4e32);
  outline(g, 5);
  g.position.set(x, y);
  g.scale.set(s);
  return g;
}

function bird(x: number, y: number, s: number) {
  const g = new Graphics();
  g.moveTo(-24, 6).quadraticCurveTo(-12, -16, 0, 0).quadraticCurveTo(12, -16, 24, 6);
  g.stroke({ width: 5, color: INK, cap: 'round', join: 'round' });
  g.position.set(x, y);
  g.scale.set(s);
  return g;
}

export interface World {
  root: Container;
  setStatic(): void;
}

export function buildWorld(): Container {
  const w = new Container();
  const R = rng(1234);

  // ---- the tower itself: a striped pole with decade markers ----
  const tw = new Graphics();
  const TOP = yOfAlt(1);
  const segH = 90;
  for (let y = 0; y > TOP; y -= segH) {
    tw.rect(-20, y - segH, 40, segH).fill(Math.round(-y / segH) % 2 ? 0xd9534f : 0xfff3d6);
  }
  tw.rect(-20, TOP, 40, -TOP);
  outline(tw, 6);
  tw.rect(-70, -26, 140, 26).fill(0x7c4e32);
  outline(tw, 6);
  w.addChild(tw);

  // tick marks at 10, 100, 1k, 10k, 100k floors
  [1, 10, 100, 1000, 10000, 100000].forEach((f) => {
    const y = yOfAlt(altOf(f));
    const g = new Graphics();
    g.rect(-40, y - 4, 80, 8).fill(0xf6d23a);
    outline(g, 4);
    w.addChild(g);
    const t = label(f.toLocaleString('en-US'), 34, 0xfff3d6, INK, 6);
    t.anchor.set(0, 0.5);
    t.position.set(52, y);
    w.addChild(t);
  });

  // ---- fairground ----
  w.addChild(tent(-260, 220, 190, 0xd9534f, 0xf1c27d));
  w.addChild(tent(250, 260, 230, 0x3566c9, 0xe8d2a6));
  w.addChild(wheel(-90 - 200, 130));
  const ground = new Graphics();
  ground.rect(-1000, 0, 2000, 1200).fill(0x6f9a4a);
  outline(ground, 7);
  ground.rect(-1000, 0, 2000, 18).fill(0x86b35a);
  w.addChildAt(ground, 0);
  // bunting
  const bunt = new Graphics();
  bunt.moveTo(-340, -260).quadraticCurveTo(0, -150, 340, -260).stroke({ width: 4, color: INK });
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = -340 + 680 * t;
    const y = -260 + 4 * t * (1 - t) * 110;
    bunt.poly([x - 14, y, x + 14, y, x, y + 34]).fill([0xd9534f, 0xf6d23a, 0x3566c9, 0xfff3d6][i % 4]);
    outline(bunt, 3);
  }
  w.addChild(bunt);
  const sign = label('HIGH STRIKER', 64, 0xf6d23a, INK, 10);
  sign.position.set(0, 90);
  w.addChild(sign);
  for (let i = 0; i < 14; i++) w.addChild(balloon(-330 + R() * 660, yOfAlt(0.02 + R() * 0.25), [0xd9534f, 0xf6d23a, 0x3566c9, 0x58b368][i % 4]));

  // ---- rooftop row ----
  for (let i = 0; i < 4; i++) w.addChild(waterTower(i % 2 ? 230 + R() * 60 : -280 - R() * 60, yOfAlt(0.31 + i * 0.045)));
  w.addChild(blimp(-200, yOfAlt(0.44), 1));
  for (let i = 0; i < 9; i++) w.addChild(bird(-300 + R() * 600, yOfAlt(0.3 + R() * 0.18), 0.8 + R() * 0.6));

  // ---- clouds ----
  for (let i = 0; i < 26; i++) {
    const a = 0.5 + R() * 0.2;
    w.addChild(cloud(-320 + R() * 640, yOfAlt(a), 0.8 + R() * 1.2, 0xffffff));
  }

  // ---- jet lane ----
  for (let i = 0; i < 7; i++) {
    const a = 0.705 + R() * 0.09;
    const dir = i % 2 ? -1 : 1;
    const x = -240 + R() * 480;
    const y = yOfAlt(a);
    const trail = new Graphics();
    trail.rect(dir > 0 ? x - 700 : x + 90, y - 6, 610, 12).fill({ color: 0xffffff, alpha: 0.65 });
    w.addChild(trail);
    w.addChild(plane(x, y, 0.9 + R() * 0.5, dir));
  }

  // ---- orbit ----
  for (let i = 0; i < 6; i++) w.addChild(satellite(-280 + R() * 560, yOfAlt(0.805 + R() * 0.105), 0.8 + R() * 0.5, R() * 6));

  // ---- moon ----
  w.addChild(moon(-120, yOfAlt(0.945), 260));
  const flag = new Graphics();
  flag.moveTo(120, yOfAlt(0.945) - 270).lineTo(120, yOfAlt(0.945) - 400).stroke({ width: 6, color: INK });
  flag.poly([120, yOfAlt(0.945) - 400, 190, yOfAlt(0.945) - 380, 120, yOfAlt(0.945) - 355]).fill(0xd9534f);
  outline(flag, 4);
  w.addChild(flag);

  // ---- deep nothing: a few things that should not be here ----
  w.addChild(duck(-180, yOfAlt(0.978), 1.3, 0.4));
  w.addChild(duck(210, yOfAlt(0.989), 0.5, -1.1));
  const lonely = label('hello?', 40, 0xcfcfcf, 0x000000, 5);
  lonely.position.set(-130, yOfAlt(0.9715));
  lonely.alpha = 0.5;
  w.addChild(lonely);

  // ---- biome banners ----
  BIOMES.forEach((b) => {
    if (b.from === 0) return;
    const a = altOf(b.from);
    const t = label(b.name, 54, 0xfff3d6, INK, 9);
    t.position.set(0, yOfAlt(a));
    t.alpha = 0.95;
    w.addChild(t);
    const line = new Graphics();
    line.moveTo(-340, yOfAlt(a) + 40).lineTo(340, yOfAlt(a) + 40).stroke({ width: 3, color: 0xfff3d6, alpha: 0.5 });
    w.addChild(line);
  });

  // ---- the bell, at the very top ----
  const bell = new Graphics();
  bell.moveTo(-60, 0).quadraticCurveTo(-64, -90, 0, -110).quadraticCurveTo(64, -90, 60, 0).lineTo(-60, 0).fill(0xf6d23a);
  outline(bell, 7);
  bell.circle(0, 14, 14).fill(0xd8b04a);
  outline(bell, 5);
  bell.circle(0, -120, 10).fill(0xd8b04a);
  outline(bell, 5);
  bell.position.set(0, TOP - 30);
  bell.label = 'bell';
  w.addChild(bell);
  void MAX_FLOORS;
  return w;
}
