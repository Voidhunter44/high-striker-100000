import { Container, Graphics } from 'pixi.js';
import { INK, rng } from './art.js';

// A small pen. Strokes are lists of loose points (x, y), like waypoints a hand
// would hit. The pen smooths between them, swells and thins with pressure,
// overshoots at the end and sometimes lifts early.
export type Stroke = number[];

function smooth(p: number[], per = 6): number[] {
  const n = p.length / 2;
  if (n < 3) return p.slice();
  const out: number[] = [];
  const g = (i: number, k: number) => p[Math.max(0, Math.min(n - 1, i)) * 2 + k];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < per; j++) {
      const t = j / per,
        t2 = t * t,
        t3 = t2 * t;
      for (let k = 0; k < 2; k++) {
        const p0 = g(i - 1, k),
          p1 = g(i, k),
          p2 = g(i + 1, k),
          p3 = g(i + 2, k);
        out.push(
          0.5 *
            (2 * p1 +
              (-p0 + p2) * t +
              (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
              (-p0 + 3 * p1 - 3 * p2 + p3) * t3),
        );
      }
    }
  }
  out.push(p[(n - 1) * 2], p[(n - 1) * 2 + 1]);
  return out;
}

export function pen(
  parent: Container,
  stroke: Stroke,
  w: number,
  seed: number,
  color = INK,
  opts: { over?: number; shake?: number } = {},
) {
  const r = rng(seed * 31 + 7);
  const shake = opts.shake ?? 0.9;
  let pts = smooth(stroke);
  // overshoot the last segment a little
  const n = pts.length / 2;
  if (n > 3) {
    const dx = pts[n * 2 - 2] - pts[n * 2 - 6],
      dy = pts[n * 2 - 1] - pts[n * 2 - 5];
    const l = Math.hypot(dx, dy) || 1;
    const o = (opts.over ?? 2.5) * (0.4 + r());
    pts.push(pts[n * 2 - 2] + (dx / l) * o, pts[n * 2 - 1] + (dy / l) * o);
  }
  const m = pts.length / 2;
  const g = new Graphics();
  const ph = r() * 6;
  for (let i = 0; i < m - 1; i++) {
    const t = i / (m - 1);
    const press = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.55 + 0.45; // light at the ends
    const ww = w * (0.55 + 0.7 * press) * (0.88 + 0.24 * Math.sin(ph + i * 0.35));
    const jx = (r() - 0.5) * shake,
      jy = (r() - 0.5) * shake;
    g.moveTo(pts[i * 2] + jx, pts[i * 2 + 1] + jy).lineTo(pts[i * 2 + 2] + jx, pts[i * 2 + 3] + jy);
    g.stroke({ width: ww, color, cap: 'round', join: 'round' });
  }
  parent.addChild(g);
  return g;
}

// a flat colour area that was laid down separately from the line work, so it lands slightly off
export function wash(parent: Container, poly: number[], color: number, seed: number, off = 3) {
  const r = rng(seed * 17 + 3);
  const a = r() * Math.PI * 2;
  const dx = Math.cos(a) * off * (0.6 + r() * 0.8),
    dy = Math.sin(a) * off * (0.6 + r() * 0.8);
  const g = new Graphics();
  g.poly(poly.map((v, i) => v + (i % 2 ? dy : dx))).fill(color);
  parent.addChild(g);
  return g;
}

export function blob(cx: number, cy: number, rx: number, ry: number, seed: number, n = 12): number[] {
  const r = rng(seed);
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.92 + r() * 0.16;
    p.push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
  }
  return p;
}

// closed loop stroke from a polygon, started at an odd point and not quite closed
export function loop(parent: Container, poly: number[], w: number, seed: number, color = INK) {
  const n = poly.length / 2;
  const r = rng(seed);
  const s = Math.floor(r() * n);
  const pts: number[] = [];
  for (let i = 0; i <= n + 1; i++) {
    const k = (s + i) % n;
    pts.push(poly[k * 2] + (r() - 0.5) * 1.5, poly[k * 2 + 1] + (r() - 0.5) * 1.5);
  }
  return pen(parent, pts, w, seed, color);
}
