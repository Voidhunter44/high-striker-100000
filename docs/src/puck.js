import { Container, Graphics } from 'pixi.js';
import { INK, rng } from './art.js';
import { blob, loop, pen, wash } from './sketch.js';
// The puck: a stamped brass washer, not a machined coin. Off-round, ink laid
// a hair off the colour, star stamped a touch off centre with uneven points.
export function buildPuck() {
    const puck = new Container();
    const shadow = new Graphics();
    shadow.poly(blob(5, 7, 34, 33, 11, 14)).fill({ color: INK, alpha: 0.35 });
    puck.addChild(shadow);
    const outer = blob(0, 0, 34, 33.2, 12, 16);
    wash(puck, outer, 0xdc9d2c, 13, 2);
    loop(puck, outer, 7, 14);
    const inner = blob(0.5, -0.5, 22, 21.2, 15, 14);
    wash(puck, inner, 0xf0c04a, 16, 1.5);
    loop(puck, inner, 3.5, 17);
    const STAR_POINTS = 10;
    const random = rng(18);
    const star = [];
    for (let i = 0; i < STAR_POINTS; i++) {
        const angle = -Math.PI / 2 + (i / STAR_POINTS) * Math.PI * 2 + (random() - 0.5) * 0.09;
        const radius = (i % 2 ? 6 : 14) * (0.85 + random() * 0.3);
        star.push(1 + Math.cos(angle) * radius, -0.5 + Math.sin(angle) * radius);
    }
    wash(puck, star, 0xb8412f, 19, 1);
    loop(puck, star, 3, 20);
    // a worn highlight along the upper left edge
    pen(puck, [-19, 12, -24, 2, -21, -10, -13, -18], 3, 21, 0xfff2b8, { over: 0 });
    return puck;
}
