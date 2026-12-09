import { Container } from 'pixi.js';
import { PAL, plain } from './fairground.js?v=f2989acc';
import { INK } from './world.js?v=f2989acc';
import { loop, pen, wash } from './sketch.js?v=f2989acc';
// personal best: a little pennant planted on the pole
export function buildPennant() {
    const flag = new Container();
    const cloth = new Container();
    pen(cloth, [0, 0, 1, -50, -1, -100], 4, 91);
    const points = [2, -100, 70, -88, 56, -76, 72, -62, 2, -56];
    wash(cloth, points, PAL.red, 92, 3);
    loop(cloth, points, 3, 93);
    const text = plain('BEST', 22, 0xfff3d6, 'Rye', 0, INK, 5);
    text.position.set(32, -78);
    text.rotation = 0.06;
    cloth.addChild(text);
    cloth.position.set(26, 0);
    flag.addChild(cloth);
    return flag;
}
