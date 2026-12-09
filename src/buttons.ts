import { Container } from 'pixi.js';
import { INK } from './art.js';
import { PAL, plain } from './fairground.js';
import { shape } from './art.js';

// A hand-cut button: a lopsided painted plate with its caption on top. Starts hidden.
function plateButton(
  outline: number[],
  paint: { fill: number; shade: number; light: number; seed: number },
  caption: Container,
): Container {
  const button = new Container();
  shape(button, outline, paint.fill, {
    seed: paint.seed,
    amp: 2,
    w: 4.5,
    shade: paint.shade,
    light: paint.light,
  });
  button.addChild(caption);
  button.visible = false;
  return button;
}

export function buildShareButton(): Container {
  const outline = [-92, -22, 90, -26, 96, 2, 88, 24, -90, 26, -98, 0];
  const caption = plain('SHARE CARD', 26, PAL.navy, 'Rye', 0, 0xfff3d6, 0);
  return plateButton(outline, { fill: PAL.mustard, shade: 0x9a6a14, light: 0xfff0b0, seed: 555 }, caption);
}

export function buildBoardButton(): Container {
  const outline = [-80, -20, 78, -24, 84, 2, 76, 22, -78, 24, -86, 0];
  const caption = plain('BOARD', 26, PAL.cream, 'Rye', 0, INK, 4);
  return plateButton(outline, { fill: PAL.teal, shade: 0x0f4a4a, light: 0x9fe0d8, seed: 777 }, caption);
}
