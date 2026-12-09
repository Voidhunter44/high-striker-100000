import { Container, Graphics } from 'pixi.js';
import { skyAt } from './biomes.js';

const BANDS = 7;
const EDGE_STEP = 40;
const STAR_FADE_START = 0.78;
const STAR_FADE_LENGTH = 0.12;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// the sky: stepped bands with soft hand-cut edges, like a graded print run
export function drawBackdrop(bg: Graphics, stars: Container, alt: number, W: number, H: number) {
  const { top, bottom } = skyAt(alt);
  bg.clear();
  const r1 = (top >> 16) & 255,
    g1 = (top >> 8) & 255,
    b1 = top & 255;
  const r2 = (bottom >> 16) & 255,
    g2 = (bottom >> 8) & 255,
    b2 = bottom & 255;
  for (let i = 0; i < BANDS; i++) {
    const t = i / (BANDS - 1);
    const color = (mix(r1, r2, t) << 16) | (mix(g1, g2, t) << 8) | mix(b1, b2, t) | 0;
    const y0 = i === 0 ? -EDGE_STEP : (H / BANDS) * i;
    const points: number[] = [0, y0];
    for (let x = 0; x <= W + EDGE_STEP; x += EDGE_STEP) {
      const wobble =
        Math.sin(x * 0.013 + i * 2.1) * (5.5 + ((i * 2.3) % 6)) + Math.sin(x * (0.031 + i * 0.005) + i) * 4;
      points.push(x, y0 + wobble);
    }
    points.push(W + EDGE_STEP, H + 10, 0, H + 10);
    bg.poly(points).fill(color);
  }
  stars.alpha = Math.max(0, Math.min(1, (alt - STAR_FADE_START) / STAR_FADE_LENGTH));
}
