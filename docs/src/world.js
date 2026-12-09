import { Container } from 'pixi.js';
import { BIOMES, altOf } from './biomes.js';
import { INK, rng, shape, ellipsePts } from './art.js';
import { PAL, buildFairground, buildSign, buildTower, plain } from './fairground.js';
import { banner, buildSky } from './sky.js';
export { INK };
export const WORLD_H = 9000; // pixels from the ground to the bell
export const yOfAlt = (a) => -a * WORLD_H;
export function label(txt, size, fill = 0xfff3d6, stroke = INK, sw = 8) {
    return plain(txt, size, fill, 'Rye', 0, stroke, sw);
}
export function buildWorld() {
    const w = new Container();
    w.addChild(buildFairground());
    const TOP = yOfAlt(1);
    const marks = [10, 100, 1000, 10000].map((f) => ({ y: yOfAlt(altOf(f)), text: f.toLocaleString('en-US') }));
    w.addChild(buildTower(TOP, marks));
    const sign = buildSign();
    sign.position.set(0, -790);
    w.sign = sign;
    w.addChild(sign);
    w.addChild(buildSky(yOfAlt, altOf));
    // biome banners: painted ribbons across the tower
    BIOMES.forEach((b, bi) => {
        if (b.from === 0)
            return;
        const bn = banner(b.name, bi - 1);
        bn.position.set(((bi * 137) % 55) - 27, yOfAlt(altOf(b.from)));
        bn.label = 'banner';
        w.addChild(bn);
    });
    // the bell, at the very top: brass, with a clapper and a bracket
    const bell = new Container();
    // starburst behind the bell: uneven rays, two inks
    const burst = [];
    const rb = rng(77);
    for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        const rad = i % 2 ? 105 + rb() * 25 : 215 + rb() * 70;
        burst.push(Math.cos(a) * rad, -60 + Math.sin(a) * rad);
    }
    shape(bell, burst, PAL.cream, { seed: 790, amp: 1.5, w: 4, off: 6 });
    const R = rng(5);
    void R;
    shape(bell, [-70, 0, -74, -70, -40, -128, 0, -146, 40, -128, 74, -70, 70, 0], PAL.brass, {
        seed: 801,
        amp: 2.4,
        w: 7,
        shade: 0x8a5a14,
        light: 0xfff2b8,
    });
    shape(bell, [-84, 0, 84, 0, 90, 18, -90, 18], 0xc08a2c, { seed: 802, amp: 2, w: 6 });
    shape(bell, ellipsePts(0, 36, 17, 17, 14), PAL.brass, { seed: 803, amp: 1.2, w: 5, light: 0xffffff });
    shape(bell, [-12, -146, 12, -146, 8, -176, -8, -176], PAL.wood2, { seed: 804, amp: 1.4, w: 5 });
    bell.position.set(0, TOP - 36);
    bell.label = 'bell';
    // the bell was approved as-is; do not restyle it here
    w.addChild(bell);
    return w;
}
