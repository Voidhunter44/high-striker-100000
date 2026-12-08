import { Container, Graphics, Texture, TilingSprite } from 'pixi.js';

const CREAM = 0xfff3d6;

// Stars sit in screen space and fade in with altitude. Positions come from a fixed seed.
export function buildStars(): Graphics {
  const STAR_COUNT = 160;
  let seed = 99;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stars = new Graphics();
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.circle(random() * 1600 - 440, random() * 2400 - 560, 1 + random() * 3).fill(CREAM);
  }
  return stars;
}

// A square of grey noise, brightness between base and base + spread.
function noiseTexture(size: number, base: number, spread: number): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const v = base + Math.random() * spread;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
    image.data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return Texture.from(canvas);
}

function multiplyLayer(texture: Texture, alpha: number): TilingSprite {
  const layer = new TilingSprite({ texture, width: 10, height: 10 });
  layer.alpha = alpha;
  layer.blendMode = 'multiply';
  return layer;
}

// Fine grain plus a large soft blotch over everything, so flat colour reads painted.
export function addPaperGrain(stage: Container): TilingSprite[] {
  const grain = multiplyLayer(noiseTexture(192, 90, 120), 0.09);
  stage.addChild(grain);
  const blot = multiplyLayer(noiseTexture(64, 150, 105), 0.1);
  blot.tileScale.set(7);
  stage.addChild(blot);
  return [grain, blot];
}
