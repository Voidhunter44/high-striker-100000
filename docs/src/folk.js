import { Container } from 'pixi.js';
import { rng } from './art.js?v=82b886c6';
import { blob, loop, pen, wash } from './sketch.js?v=82b886c6';
export function drawFolk(f) {
    const c = new Container();
    const s = f.seed;
    const r = rng(s);
    const j = () => (r() - 0.5) * 2.2;
    const W = 3.2;
    const face = (hx, hy, k, mouth, stache = false) => {
        const dots = new Container();
        pen(dots, [hx - 4 * k + j(), hy - 1, hx - 4 * k + 0.5, hy - 0.4], 2.6, s + 1);
        pen(dots, [hx + 4 * k + j(), hy - 1, hx + 4 * k + 0.5, hy - 0.4], 2.6, s + 2);
        if (mouth === 'o')
            pen(dots, [hx - 1.5, hy + 5, hx, hy + 7, hx + 1.5, hy + 5.5, hx - 1, hy + 4.6], 1.8, s + 3);
        if (mouth === 'flat')
            pen(dots, [hx - 3, hy + 5.5, hx + 3, hy + 5], 1.8, s + 3);
        if (mouth === 'grin')
            pen(dots, [hx - 4, hy + 4, hx - 1, hy + 7, hx + 3, hy + 6.5, hx + 5, hy + 3.5], 1.8, s + 3);
        if (stache)
            pen(dots, [hx - 6, hy + 4, hx - 2, hy + 2.6, hx, hy + 4, hx + 2, hy + 2.6, hx + 6, hy + 4.4], 2.6, s + 4);
        c.addChild(dots);
    };
    if (f.kind === 0) {
        // man with a bowler and a moustache
        const body = [-15, 0, -17, -30, -12, -57, -3, -63, 7, -62, 14, -56, 18, -31, 15, 0];
        wash(c, body, f.shirt, s);
        pen(c, [-15, 0, -17, -28, -13, -56, -4, -63, 7, -62, 14, -56, 18, -31, 15, 0], W, s + 5);
        pen(c, [-3, -62, 1, -34, 3, -62], 2, s + 6); // vest edge
        pen(c, [-6, 0, -6, -16], 2.6, s + 7);
        pen(c, [7, 0, 8, -15], 2.6, s + 8);
        const hd = blob(1, -76, 11, 12, s + 9);
        wash(c, hd, f.skin, s + 1);
        loop(c, hd, W - 0.4, s + 10);
        face(1, -77, 1, 'flat', true);
        wash(c, [-13, -83, 15, -84, 11, -96, 2, -100, -8, -96], f.hat, s + 2);
        pen(c, [-15, -83, -9, -97, 1, -101, 10, -96, 14, -84], W, s + 11);
        pen(c, [-17, -83, 0, -85, 18, -84], W, s + 12);
    }
    else if (f.kind === 1) {
        // woman in a long skirt and a bonnet
        wash(c, [-8, -58, -24, 0, 26, 0, 9, -58], f.shirt, s);
        pen(c, [-8, -58, -17, -30, -25, 0, 0, 2, 26, -1, 17, -30, 9, -58], W, s + 5);
        pen(c, [-12, -22, -2, -18, 12, -22], 1.8, s + 6); // hem line
        pen(c, [-9, -57, -12, -46, -10, -40], 2.2, s + 7); // arm
        const hd = blob(0, -72, 10, 11, s + 9);
        wash(c, hd, f.skin, s + 1);
        loop(c, hd, W - 0.4, s + 10);
        face(0, -73, 0.9, 'grin');
        wash(c, [-13, -73, -9, -86, 0, -91, 10, -86, 14, -72, 8, -80, -6, -80], f.hat, s + 2);
        pen(c, [-13, -72, -10, -86, 0, -92, 10, -86, 14, -71], W, s + 11);
        pen(c, [-12, -72, -8, -62, 0, -58], 1.8, s + 12); // bonnet ribbon
    }
    else if (f.kind === 2) {
        // kid: big head, short body, arms up
        wash(c, [-9, 0, -10, -22, -6, -34, 6, -34, 10, -22, 9, 0], f.shirt, s);
        pen(c, [-9, 0, -11, -22, -6, -34, 6, -34, 11, -22, 9, 0], W, s + 5);
        pen(c, [-7, -32, -17, -42, -20, -50], 2.8, s + 6);
        pen(c, [7, -32, 17, -44, 19, -53], 2.8, s + 7);
        const hd = blob(0, -48, 13, 13.5, s + 9);
        wash(c, hd, f.skin, s + 1);
        loop(c, hd, W - 0.4, s + 10);
        face(0, -49, 1.2, 'o');
        pen(c, [-4, -60, 0, -66, 5, -61], 2.6, s + 11); // cowlick
    }
    else if (f.kind === 3) {
        // stout man, belly, top hat
        wash(c, [-22, 0, -26, -28, -18, -54, 0, -60, 18, -54, 27, -26, 22, 0], f.shirt, s);
        pen(c, [-22, 0, -27, -28, -19, -54, 0, -61, 18, -55, 28, -26, 23, 0], W, s + 5);
        for (const y of [-40, -29, -19])
            pen(c, [0, y, 1, y + 3], 3, s + y);
        pen(c, [-9, 0, -9, -13], 2.6, s + 7);
        pen(c, [10, 0, 11, -14], 2.6, s + 8);
        const hd = blob(-1, -72, 11, 11.5, s + 9);
        wash(c, hd, f.skin, s + 1);
        loop(c, hd, W - 0.4, s + 10);
        face(-1, -73, 1, 'grin', true);
        wash(c, [-9, -82, 9, -82, 8, -106, -8, -106], f.hat, s + 2);
        pen(c, [-9, -82, -8, -106, 8, -107, 9, -82], W, s + 11);
        pen(c, [-15, -82, 0, -84, 16, -82], W, s + 12);
    }
    else {
        // tall thin man pointing up at the tower
        wash(c, [-9, 0, -10, -36, -7, -66, 7, -66, 10, -36, 9, 0], f.shirt, s);
        pen(c, [-9, 0, -10, -36, -7, -66, 7, -66, 11, -36, 9, 0], W, s + 5);
        pen(c, [7, -62, 19, -78, 24, -98], 3, s + 6);
        pen(c, [24, -98, 26, -103], 3.4, s + 7);
        const hd = blob(-1, -78, 9.5, 12, s + 9);
        wash(c, hd, f.skin, s + 1);
        loop(c, hd, W - 0.4, s + 10);
        face(-1, -79, 0.9, 'o');
        pen(c, [-9, -87, -4, -94, 4, -92, 8, -86], 2.6, s + 11);
        pen(c, [-5, 0, -5, -18], 2.6, s + 12);
        pen(c, [6, 0, 7, -17], 2.6, s + 13);
    }
    return c;
}
