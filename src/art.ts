import { Container, Graphics } from 'pixi.js';

// Hand-printed look helpers: wobbly ink lines, fills that sit slightly off
// the outline (like a misregistered print), and hatching for shade.
export const INK = 0x2b1a16;

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// break each edge into short segments and nudge them, so lines are not ruler straight
export function wobble(pts: number[], amp: number, r: () => number, seg = 26, closed = true): number[] {
  const out: number[] = [];
  const n = pts.length / 2;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const x0 = pts[i * 2],
      y0 = pts[i * 2 + 1];
    const x1 = pts[((i + 1) % n) * 2],
      y1 = pts[((i + 1) % n) * 2 + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const k = Math.max(1, Math.round(len / seg));
    for (let j = 0; j < k; j++) {
      const t = j / k;
      const edge = j === 0 ? 0.35 : 1; // keep corners fairly crisp
      out.push(x0 + (x1 - x0) * t + (r() - 0.5) * amp * edge, y0 + (y1 - y0) * t + (r() - 0.5) * amp * edge);
    }
  }
  if (!closed) out.push(pts[(n - 1) * 2], pts[(n - 1) * 2 + 1]);
  return out;
}

export function ellipsePts(cx: number, cy: number, rx: number, ry: number, n = 22): number[] {
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return p;
}

export function rectPts(x: number, y: number, w: number, h: number): number[] {
  return [x, y, x + w, y, x + w, y + h, x, y + h];
}

export interface ShapeOpts {
  amp?: number;
  w?: number;
  seed?: number;
  // darker colour hatched into the lower-right of the shape
  shade?: number;
  // lighter highlight blob toward upper-left
  light?: number;
  off?: number;
  noInk?: boolean;
  closed?: boolean;
  // outline colour, for dark scenes
  ink?: number;
}

let uid = 1;

// One illustrated shape: offset flat fill, hatch shade, ink outline.
export function shape(parent: Container, pts: number[], fill: number, o: ShapeOpts = {}): Container {
  const r = rng((o.seed ?? 0) + uid++ * 7919);
  const amp = o.amp ?? 3;
  const w = o.w ?? 5;
  const ang = r() * Math.PI * 2;
  const mag = o.off ?? 2 + r() * 4;
  const ox = Math.cos(ang) * mag,
    oy = Math.sin(ang) * mag;
  const j = wobble(pts, amp, r);
  const c = new Container();

  const fillG = new Graphics();
  fillG.poly(j.map((v, i) => v + (i % 2 ? oy : ox))).fill(fill);
  c.addChild(fillG);

  let minX = 1e9,
    minY = 1e9,
    maxX = -1e9,
    maxY = -1e9;
  for (let i = 0; i < j.length; i += 2) {
    minX = Math.min(minX, j[i]);
    maxX = Math.max(maxX, j[i]);
    minY = Math.min(minY, j[i + 1]);
    maxY = Math.max(maxY, j[i + 1]);
  }

  if (o.shade !== undefined || o.light !== undefined) {
    const m = new Graphics();
    m.poly(j).fill(0xffffff);
    c.addChild(m);
    const tex = new Graphics();
    if (o.shade !== undefined) {
      // diagonal hatch over the lower-right half
      const slope = 0.35 + r() * 1.1;
      const span = maxX - minX + (maxY - minY);
      const gap = Math.max(7, Math.min(13, (maxX - minX) / 14));
      for (let d = 0; d < span; d += gap) {
        const x0 = minX + d,
          y0 = maxY;
        tex.moveTo(x0 + (r() - 0.5) * 2, y0).lineTo(x0 - (maxY - minY) * slope, y0 - (maxY - minY) * 0.9);
      }
      tex.stroke({ width: 2.2, color: o.shade, alpha: 0.5 });
      // solid shadow band along the bottom-right
      const sb = new Graphics();
      sb.poly(j).fill({ color: o.shade, alpha: 0.18 });
      sb.position.set(-(maxX - minX) * 0.06, -(maxY - minY) * 0.06);
      const sbc = new Container();
      sbc.addChild(sb);
      // inverse: draw shade everywhere then lift the light part, cheap trick: base shade at 0.18 then light blob over it
      tex.alpha = 1;
    }
    if (o.light !== undefined) {
      const lg = new Graphics();
      lg.poly(j.map((v, i) => (i % 2 ? minY + (v - minY) * 0.5 : minX + (v - minX) * 0.55) - 2)).fill({
        color: o.light,
        alpha: 0.5,
      });
      tex.addChild(lg);
    }
    c.addChild(tex);
    tex.mask = m;
  }

  if (!o.noInk) {
    const ink = new Graphics();
    // pen-like line: width swells and thins along the outline, with a few overshoots
    const n = j.length / 2;
    const closedPath = o.closed ?? true;
    const step = 4;
    let ph = r() * 6;
    for (let i = 0; i < n - (closedPath ? 0 : 1); i += step) {
      ph += 0.9;
      const ww = w * (0.55 + 0.75 * (0.5 + 0.5 * Math.sin(ph)) + (r() - 0.5) * 0.2);
      ink.moveTo(j[i * 2], j[i * 2 + 1]);
      for (let k = 1; k <= step + 1; k++) {
        const q = (i + k) % n;
        if (!closedPath && i + k >= n) break;
        ink.lineTo(j[q * 2], j[q * 2 + 1]);
      }
      ink.stroke({ width: ww, color: o.ink ?? INK, join: 'round', cap: 'round' });
    }
    c.addChild(ink);
    const ink2 = new Graphics();
    ink2
      .poly(wobble(pts, amp * 1.2, r), o.closed ?? true)
      .stroke({ width: Math.max(1.5, w * 0.35), color: o.ink ?? INK, alpha: 0.5, join: 'round' });
    c.addChild(ink2);
  }
  parent.addChild(c);
  return c;
}

// a loose hand-drawn line
export function line(
  parent: Container,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w = 4,
  color = INK,
  seed = 1,
) {
  const g = new Graphics();
  const r = rng(seed + uid++);
  const p = wobble([x0, y0, x1, y1], 2.2, r, 30, false);
  g.poly(p, false).stroke({ width: w, color, cap: 'round', join: 'round' });
  parent.addChild(g);
  return g;
}

export function dots(
  parent: Container,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  gap: number,
  alpha = 0.35,
  seed = 5,
) {
  const g = new Graphics();
  const r = rng(seed);
  for (let yy = y; yy < y + h; yy += gap) {
    for (let xx = x + (((yy - y) / gap) % 2 ? gap / 2 : 0); xx < x + w; xx += gap) {
      g.circle(xx + (r() - 0.5), yy + (r() - 0.5), 1.4 + r() * 1.4);
    }
  }
  g.fill({ color, alpha });
  parent.addChild(g);
  return g;
}
