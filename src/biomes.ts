// The climb is on a log scale: 1 floor to 100,000 floors maps to 0..1.
export const MAX_FLOORS = 100000;
export const altOf = (floors: number) => Math.log10(1 + floors) / Math.log10(1 + MAX_FLOORS);
export const floorsOf = (alt: number) => Math.pow(1 + MAX_FLOORS, alt) - 1;

export interface Biome {
  name: string;
  from: number; // floors
  sky: number; // main sky colour
  low: number; // colour toward the horizon / bottom of the band
}

export const BIOMES: Biome[] = [
  { name: 'THE FAIRGROUND', from: 0, sky: 0xf2d6a2, low: 0xe9b873 },
  { name: 'ROOFTOPS', from: 30, sky: 0xf6c9b4, low: 0xf0a98f },
  { name: 'CLOUD DECK', from: 300, sky: 0xcfe3f2, low: 0xf7e3ee },
  { name: 'JET STREAM', from: 3000, sky: 0x6f9ed8, low: 0xb7d2ee },
  { name: 'LOW ORBIT', from: 10000, sky: 0x120b3a, low: 0x2c1b73 },
  { name: 'THE MOON', from: 40000, sky: 0x07061a, low: 0x15122f },
  { name: 'DEEP SPACE', from: 70000, sky: 0x020204, low: 0x0b0b12 },
  { name: 'BEYOND', from: 100000, sky: 0x151515, low: 0x151515 },
];

export function biomeAt(floors: number): Biome {
  let b = BIOMES[0];
  for (const x of BIOMES) if (floors >= x.from) b = x;
  return b;
}

export const lerpColor = (a: number, b: number, t: number) => {
  const ar = (a >> 16) & 255,
    ag = (a >> 8) & 255,
    ab = a & 255;
  const br = (b >> 16) & 255,
    bg = (b >> 8) & 255,
    bb = b & 255;
  return ((ar + (br - ar) * t) << 16) | ((ag + (bg - ag) * t) << 8) | (ab + (bb - ab) * t) | 0;
};

// sky colour at an altitude (0..1), blended smoothly between biomes
export function skyAt(alt: number): { top: number; bottom: number } {
  const fl = floorsOf(alt);
  let i = 0;
  for (let k = 0; k < BIOMES.length; k++) if (fl >= BIOMES[k].from) i = k;
  const a = BIOMES[i];
  const b = BIOMES[Math.min(i + 1, BIOMES.length - 1)];
  const span = altOf(b.from) - altOf(a.from) || 1;
  const t = Math.min(1, Math.max(0, (alt - altOf(a.from)) / span));
  const ease = t * t * (3 - 2 * t);
  const tt = i === BIOMES.length - 1 ? 0 : ease;
  return { top: lerpColor(a.sky, b.sky, tt), bottom: lerpColor(a.low, b.low, tt) };
}
