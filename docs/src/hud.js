import { Container, Graphics } from 'pixi.js';
import { INK, label } from './world.js?v=82b886c6';
import { PAL, plain } from './fairground.js?v=82b886c6';
import { shape, rng } from './art.js?v=82b886c6';
import { VH, VW } from './stage.js?v=82b886c6';
const PLATE_Y = 1120;
const METER_LEFT = 40;
const METER_WIDTH = VW - 80;
const LOUD_LEVEL = 0.85;
const MEDIUM_LEVEL = 0.5;
const COLOR_LOUD = 0xd9534f;
const COLOR_MEDIUM = 0xf6d23a;
const COLOR_QUIET = 0x58b368;
// the wooden trough the loudness meter sits in
function buildTrough() {
    const trough = new Container();
    const outline = [
        30,
        VH - 112,
        VW / 2,
        VH - 109,
        VW - 31,
        VH - 113,
        VW - 28,
        VH - 92,
        VW - 32,
        VH - 73,
        VW / 2 + 40,
        VH - 76,
        33,
        VH - 72,
        27,
        VH - 92,
    ];
    shape(trough, outline, 0x3a2620, { seed: 41, amp: 3.4, w: 6, shade: 0x201210, light: 0x6a4a3a, off: 2 });
    const r = rng(43);
    const details = new Graphics();
    for (const nailX of [46 + r() * 8, VW - 52 + r() * 8]) {
        details.circle(nailX, VH - 92 + (r() - 0.5) * 6, 3).fill(0x180c0a);
        details.circle(nailX - 0.8, VH - 92.8, 3).stroke({ width: 1.1, color: 0x6a4a3a });
    }
    // a couple of grain streaks along the trough
    for (let i = 0; i < 6; i++) {
        const x = 60 + r() * (VW - 140), y = VH - 108 + r() * 30;
        details.moveTo(x, y).lineTo(x + 30 + r() * 60, y + (r() - 0.5) * 5);
    }
    details.stroke({ width: 1.4, color: 0x201210, alpha: 0.8, cap: 'round' });
    trough.addChild(details);
    return trough;
}
// the readouts: floor counter, biome line, ticket plate with the prompt, best line and loudness meter
export class Hud {
    constructor() {
        this.view = new Container();
        this.plate = new Container();
        this.meterBack = buildTrough();
        this.meter = new Graphics();
        this.plateKey = '';
        this.counter = label('0', 120, 0xfff3d6, INK, 14);
        this.counter.position.set(VW / 2, 120);
        this.counter.rotation = -0.022;
        this.sub = label('FLOORS', 36, 0xf6d23a, INK, 8);
        this.sub.position.set(VW / 2, 200);
        this.sub.rotation = 0.015;
        this.biomeTxt = label('', 34, 0xfff3d6, INK, 7);
        this.biomeTxt.position.set(VW / 2, 250);
        this.prompt = plain('', 64, PAL.red, 'Rye', 560);
        this.small = plain('', 26, PAL.navy, 'Rye', 520);
        this.plate.position.set(VW / 2, PLATE_Y);
        this.best = label('', 25, 0xf6d23a, INK, 6);
        this.best.position.set(VW / 2, VH - 36);
        this.view.addChild(this.counter, this.sub, this.biomeTxt, this.plate, this.best);
    }
    // the meter goes on top of whatever was added after the readouts
    addMeter() {
        this.view.addChild(this.meterBack, this.meter);
    }
    setText(big, little = '') {
        this.prompt.text = big;
        this.small.text = little;
    }
    setSize(n) {
        if (this.prompt.style.fontSize !== n)
            this.prompt.style.fontSize = n;
    }
    // rebuild the ticket only when its text or size changed
    layoutPlate() {
        const { prompt, small, plate } = this;
        const key = prompt.text + '|' + small.text + '|' + prompt.style.fontSize;
        if (key === this.plateKey)
            return;
        this.plateKey = key;
        plate.removeChildren().forEach((c) => {
            if (c !== prompt && c !== small)
                c.destroy({ children: true });
        });
        if (!prompt.text)
            return;
        const ph = prompt.height, sh = small.text ? small.height : 0;
        const h = ph + sh + (sh ? 56 : 40);
        const w = Math.max(360, Math.min(640, Math.max(prompt.width, small.width) + 96));
        const top = -h / 2;
        // ticket with notched sides
        const n = 14;
        const pts = [-w / 2, top, w / 2, top, w / 2, -n + top + h / 2 - 8];
        pts.push(w / 2 - n, top + h / 2, w / 2, top + h / 2 + 8, w / 2, top + h, -w / 2, top + h, -w / 2, top + h / 2 + 8, -w / 2 + n, top + h / 2, -w / 2, top + h / 2 - 8);
        shape(plate, pts, PAL.cream, { seed: 321, amp: 2.4, w: 6, shade: 0x8a6a3a, light: 0xffffff });
        shape(plate, [-w / 2 + 14, top + 12, w / 2 - 14, top + 12, w / 2 - 14, top + h - 12, -w / 2 + 14, top + h - 12], PAL.cream, { seed: 322, amp: 1.2, w: 2.2, off: 0 });
        prompt.position.set(0, top + 22 + ph / 2);
        small.position.set(0, top + 22 + ph + 14 + sh / 2);
        plate.addChild(prompt, small);
    }
    drawMeter(level, show) {
        const { meter } = this;
        meter.clear();
        if (show) {
            const w = METER_WIDTH * Math.min(1, level);
            const col = level > LOUD_LEVEL ? COLOR_LOUD : level > MEDIUM_LEVEL ? COLOR_MEDIUM : COLOR_QUIET;
            if (w > 4) {
                const x1 = METER_LEFT + w;
                meter
                    .poly([
                    40,
                    VH - 103,
                    x1 * 0.5 + 20,
                    VH - 105,
                    x1,
                    VH - 102,
                    x1 + 2,
                    VH - 92,
                    x1 - 1,
                    VH - 82,
                    x1 * 0.5 + 18,
                    VH - 80,
                    41,
                    VH - 81,
                    38,
                    VH - 92,
                ])
                    .fill(col);
            }
        }
        this.meterBack.visible = show;
    }
    // painted ribbons slide out of the way of the big counter and the mic meter
    clearBanners(world) {
        const { counter, sub, meterBack } = this;
        const cb = counter.getBounds(), sb = sub.getBounds(), mb = meterBack.getBounds();
        const bands = [];
        if (counter.visible)
            bands.push([cb.y - 30, Math.max(cb.y + cb.height, sb.y + sb.height) + 30]);
        if (meterBack.visible)
            bands.push([mb.y - 26, mb.y + mb.height + 26]);
        for (const ch of world.children) {
            if (ch.label !== 'banner')
                continue;
            const gy = ch.getGlobalPosition().y;
            let d = 99;
            for (const [t, bt] of bands)
                d = Math.min(d, gy < t ? t - gy : gy > bt ? gy - bt : 0);
            ch.alpha = Math.max(0, Math.min(1, (d - 4) / 10));
        }
    }
}
