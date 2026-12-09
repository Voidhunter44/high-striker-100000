import { Container } from 'pixi.js';
import { blob, loop, pen, wash } from './sketch.js';
import { INK } from './art.js';
import { PAL } from './fairground.js';

// Extra fairground visitors that turn up once you have climbed high enough.
// Same pen and wash tools as the rest of the crowd. Feet at (0,0).
export interface Cameo {
  at: number;
  node: Container;
}

function eyes(c: Container, x: number, y: number, k: number, seed: number) {
  pen(c, [x - 4 * k, y, x - 4 * k + 0.5, y + 0.4], 2.6, seed);
  pen(c, [x + 4 * k, y - 0.5, x + 4 * k + 0.5, y], 2.6, seed + 1);
}

function dog(seed: number): Container {
  const c = new Container();
  const body = [-20, 0, -24, -18, -14, -30, 4, -28, 14, -18, 16, 0];
  wash(c, body, 0xc58b66, seed);
  pen(c, [-20, 0, -25, -18, -14, -31, 4, -29, 15, -18, 17, 0], 3, seed + 1);
  const hd = blob(14, -38, 11, 10, seed + 2, 10);
  wash(c, hd, 0xc58b66, seed + 3);
  loop(c, hd, 3, seed + 4);
  const ear = [20, -44, 30, -36, 24, -30];
  wash(c, ear, 0x7a4a2a, seed + 5);
  pen(c, [20, -44, 30, -37, 24, -30], 2.4, seed + 6);
  eyes(c, 15, -40, 1, seed + 7);
  pen(c, [22, -35, 25, -34], 3.6, seed + 8);
  pen(c, [-22, -12, -34, -22, -32, -34], 3.4, seed + 9);
  pen(c, [-8, 0, -8, -10], 2.6, seed + 10);
  pen(c, [6, 0, 7, -10], 2.6, seed + 11);
  pen(c, [18, -28, 20, -20, 17, -17], 2, seed + 12, 0xb8412f);
  return c;
}

function stilts(seed: number): Container {
  const c = new Container();
  pen(c, [-8, 0, -8, -90], 4, seed);
  pen(c, [9, 0, 8, -92], 4, seed + 1);
  pen(c, [-14, -34, -2, -34], 2.6, seed + 2);
  pen(c, [3, -36, 15, -36], 2.6, seed + 3);
  for (let i = 0; i < 5; i++)
    pen(c, [-9, -100 + i * 10, 9, -96 + i * 10], 3, seed + 5 + i, i % 2 ? PAL.red : PAL.cream, { over: 0 });
  const body = [-14, -100, -17, -140, -8, -164, 8, -164, 17, -140, 14, -100];
  wash(c, body, PAL.teal, seed + 11);
  pen(c, [-14, -100, -18, -140, -9, -164, 8, -165, 18, -140, 14, -100], 3, seed + 12);
  const hd = blob(0, -178, 10, 11, seed + 13, 10);
  wash(c, hd, 0xd9a98a, seed + 14);
  loop(c, hd, 3, seed + 15);
  eyes(c, 0, -179, 0.9, seed + 16);
  wash(c, [-12, -186, 12, -187, 8, -214, -8, -214], PAL.red, seed + 17);
  pen(c, [-12, -186, -8, -214, 8, -214, 12, -187], 3, seed + 18);
  pen(c, [-18, -186, 0, -188, 18, -186], 3, seed + 19);
  pen(c, [14, -150, 34, -166, 38, -190], 2.8, seed + 20);
  return c;
}

function astronaut(seed: number): Container {
  const c = new Container();
  const body = [-17, 0, -20, -30, -14, -52, 14, -52, 20, -30, 17, 0];
  wash(c, body, 0xe9e4d6, seed);
  pen(c, [-17, 0, -21, -30, -15, -53, 14, -53, 21, -30, 18, 0], 3.2, seed + 1);
  const hd = blob(0, -70, 16, 16, seed + 2, 12);
  wash(c, hd, 0xe9e4d6, seed + 3);
  loop(c, hd, 3.2, seed + 4);
  const vz = blob(1, -70, 10, 9, seed + 5, 9);
  wash(c, vz, 0x274a6a, seed + 6, 2);
  loop(c, vz, 2.4, seed + 7);
  pen(c, [-3, -74, 3, -76], 2, seed + 8, 0xbfd8e8);
  pen(c, [-8, -30, 8, -30], 2, seed + 9);
  wash(c, [-7, -44, 7, -44, 7, -34, -7, -34], PAL.red, seed + 10, 2);
  pen(c, [-8, 0, -8, -10], 3, seed + 11);
  pen(c, [8, 0, 9, -10], 3, seed + 12);
  pen(c, [17, -48, 30, -60, 34, -78], 3, seed + 13);
  return c;
}

function dapperDuck(seed: number): Container {
  const c = new Container();
  const b = blob(0, -16, 17, 14, seed, 10);
  wash(c, b, 0xf3cf43, seed + 1);
  loop(c, b, 3, seed + 2);
  const hd = blob(12, -34, 9, 9, seed + 3, 9);
  wash(c, hd, 0xf3cf43, seed + 4);
  loop(c, hd, 3, seed + 5);
  wash(c, [18, -36, 30, -32, 18, -28], 0xe5791f, seed + 6, 1.5);
  pen(c, [18, -36, 30, -32, 18, -28], 2.2, seed + 7);
  eyes(c, 13, -36, 0.8, seed + 8);
  wash(c, [4, -42, 20, -43, 18, -56, 6, -56], PAL.navy, seed + 9, 2);
  pen(c, [4, -42, 6, -56, 18, -56, 20, -43], 2.6, seed + 10);
  pen(c, [0, -4, -1, 4], 2.4, seed + 11, 0xe5791f);
  pen(c, [8, -4, 9, 4], 2.4, seed + 12, 0xe5791f);
  return c;
}

function crowned(seed: number): Container {
  const c = new Container();
  const body = [-14, 0, -16, -30, -11, -56, -2, -62, 8, -61, 14, -55, 17, -30, 14, 0];
  wash(c, body, PAL.mustard, seed);
  pen(c, [-14, 0, -17, -30, -12, -56, -3, -62, 8, -61, 14, -56, 18, -30, 14, 0], 3.2, seed + 1);
  const hd = blob(1, -75, 11, 12, seed + 2, 10);
  wash(c, hd, 0xc58b66, seed + 3);
  loop(c, hd, 3, seed + 4);
  eyes(c, 1, -76, 1, seed + 5);
  pen(c, [-3, -69, 1, -66, 6, -69], 2.4, seed + 6);
  const crown = [-11, -84, -12, -98, -6, -92, 1, -102, 8, -92, 14, -98, 13, -84];
  wash(c, crown, PAL.brass, seed + 7, 2);
  pen(c, [-11, -84, -12, -98, -6, -92, 1, -102, 8, -92, 14, -98, 13, -84, -11, -84], 2.8, seed + 8);
  pen(c, [-6, 0, -6, -15], 2.6, seed + 9);
  pen(c, [7, 0, 8, -14], 2.6, seed + 10);
  void INK;
  return c;
}

export function buildCameos(): Cameo[] {
  const mk = (at: number, n: Container, x: number, y: number, s: number, flip = 1): Cameo => {
    n.position.set(x, y);
    n.scale.set(s * flip, s);
    return { at, node: n };
  };
  return [
    mk(30, dog(7000), -430, 92, 1.1),
    mk(300, stilts(7100), 360, 40, 0.95),
    mk(3000, dapperDuck(7200), 262, 70, 1.15, -1),
    mk(10000, astronaut(7300), -300, 30, 1.0),
    mk(100000, crowned(7400), 20, 82, 1.1),
  ];
}
