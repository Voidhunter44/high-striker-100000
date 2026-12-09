import { Container, Graphics, Text } from 'pixi.js';
import { drawFolk } from './folk.js';
import { INK, dots, ellipsePts, line, rectPts, rng, shape } from './art.js';
import { blob, loop, pen, wash } from './sketch.js';
export const PAL = {
    cream: 0xf3e3bf,
    cream2: 0xe6cf9c,
    red: 0xb8412f,
    red2: 0x8e2f24,
    mustard: 0xe3a72f,
    teal: 0x2f7f7a,
    navy: 0x24365e,
    grass: 0x7f8f4a,
    grass2: 0x65763a,
    dirt: 0xb98a58,
    dirt2: 0x946a42,
    wood: 0x8a5a36,
    wood2: 0x6b4226,
    brass: 0xd9a441,
    hillA: 0xd8a98b,
    hillB: 0xc58f78,
    hillC: 0xad7a6a,
};
function oneText(txt, size, fill, font, stroke, sw, wrap) {
    return new Text({
        text: txt,
        style: {
            fontFamily: `"${font}", Georgia, serif`,
            fontSize: size,
            fill,
            stroke: sw ? { color: stroke, width: sw, join: 'round' } : undefined,
            align: 'center',
            wordWrap: wrap > 0,
            wordWrapWidth: wrap,
            letterSpacing: 1,
            lineHeight: size * 1.1,
        },
    });
}
export function plain(txt, size, fill, font = 'Rye', wrap = 0, stroke = INK, sw = 0) {
    const t = oneText(txt, size, fill, font, stroke, sw, wrap);
    t.anchor.set(0.5);
    return t;
}
// Lettering. Static words are set glyph by glyph, each a little off in size, slant, baseline and spacing,
// like a sign painter working freehand. Dynamic text (empty or wrapped) stays a plain Text.
export function title(txt, size, fill, _font = 'Rye', stroke = INK, sw = 0, wrap = 0) {
    const font = 'Rye';
    if (!txt || wrap > 0) {
        const t = oneText(txt, size, fill, font, stroke, sw, wrap);
        t.anchor.set(0.5);
        return t;
    }
    let h = 7;
    for (let i = 0; i < txt.length; i++)
        h = (h * 31 + txt.charCodeAt(i) + size) >>> 0;
    const r = rng(h);
    const c = new Container();
    let x = 0;
    const glyphs = [];
    for (const ch of txt) {
        const t = oneText(ch, size, fill, font, stroke, sw, 0);
        t.anchor.set(0, 0.5);
        const sx = 0.88 + r() * 0.26, sy = 0.9 + r() * 0.2;
        t.scale.set(sx, sy);
        t.rotation = (r() - 0.5) * 0.11;
        t.alpha = 0.9 + r() * 0.1;
        t.position.set(x, (r() - 0.5) * size * 0.12);
        x += (ch === ' ' ? size * 0.34 : t.width) + (r() - 0.45) * size * 0.07;
        glyphs.push(t);
        c.addChild(t);
    }
    glyphs.forEach((g) => (g.x -= x / 2));
    return c;
}
function tent(c, x, w, h, a, b, seed) {
    const g = new Container();
    const r = rng(seed);
    const bodyH = h * 0.5;
    const cuts = (n) => {
        const ws = Array.from({ length: n }, () => 0.6 + r() * 0.9);
        const sum = ws.reduce((p, q) => p + q, 0);
        let acc = 0;
        return ws.map((q) => {
            const o = acc;
            acc += q / sum;
            return [o, acc];
        });
    };
    const n = 6;
    // wall stripes, not even, and one gone off colour
    cuts(n).forEach(([u0, u1], i) => {
        const col = i === 3 ? PAL.cream2 : i % 2 ? a : PAL.cream;
        const top = -bodyH - r() * 4;
        shape(g, [-w / 2 + w * u0, top, -w / 2 + w * u1, top, -w / 2 + w * u1 + (r() - 0.5) * 3, 0, -w / 2 + w * u0, 0], col, { seed: seed + i, amp: 2 + r() * 1.5, w: 2.6 + r() * 1.8, shade: INK });
    });
    // doorway, a bit off centre and crooked
    const dx = (r() - 0.3) * w * 0.12;
    shape(g, [
        dx - w * 0.1,
        0,
        dx - w * 0.09,
        -bodyH * 0.62,
        dx + 2,
        -bodyH * 0.8,
        dx + w * 0.11,
        -bodyH * 0.6,
        dx + w * 0.1,
        0,
    ], PAL.navy, { seed: seed + 20, amp: 2, w: 4 });
    // roof wedges
    const apex = (r() - 0.5) * 10;
    cuts(n).forEach(([u0, u1], i) => {
        const x0 = -w / 2 - 12 + (w + 24) * u0, x1 = -w / 2 - 12 + (w + 24) * u1;
        shape(g, [x0, -bodyH, x1, -bodyH, apex, -h], i % 2 ? PAL.cream2 : b, {
            seed: seed + 40 + i,
            amp: 1.6 + r() * 2,
            w: 2.4 + r() * 2,
            shade: INK,
        });
    });
    // scalloped valance, widths and depths all different, one flag missing
    const sc = 8;
    cuts(sc).forEach(([u0, u1], i) => {
        const x0 = -w / 2 - 12 + (w + 24) * u0;
        const sw = (w + 24) * (u1 - u0);
        const dep = 14 + r() * 18;
        const pts = [x0, -bodyH];
        for (let k = 0; k <= 8; k++) {
            const a2 = (k / 8) * Math.PI;
            pts.push(x0 + sw / 2 - Math.cos(a2) * (sw / 2), -bodyH + Math.sin(a2) * dep);
        }
        pts.push(x0 + sw, -bodyH);
        shape(g, pts, i === 5 ? PAL.teal : r() > 0.5 ? PAL.mustard : PAL.red, {
            seed: seed + 60 + i,
            amp: 1.2,
            w: 2.4 + r() * 1.6,
        });
    });
    // finial + pennant
    line(g, apex, -h, apex + 3, -h - 50 - r() * 14, 5, INK, seed);
    shape(g, [apex + 3, -h - 56, apex + 3 + 30 + r() * 26, -h - 42 + r() * 8, apex + 3, -h - 28], PAL.red, {
        seed: seed + 90,
        amp: 2,
        w: 3.5,
    });
    g.position.set(x, 0);
    c.addChild(g);
}
function ferris(c, x, r, seed) {
    const g = new Container();
    const rr = rng(seed);
    const cy = -r - 70;
    const hx = 5, hy = cy + 4; // hub sits a little off the rim's centre
    // legs: uneven, one with a prop beam, a brace that is not level
    shape(g, [-r * 0.7, 0, -r * 0.52, 0, hx + 4, hy + 6, hx - 11, hy + 4], PAL.wood2, {
        seed,
        amp: 2.4,
        w: 4.5,
    });
    shape(g, [r * 0.55, 0, r * 0.42, 0, hx + 11, hy + 8, hx - 3, hy + 6], PAL.wood2, {
        seed: seed + 1,
        amp: 2,
        w: 3.6,
    });
    line(g, -r * 0.46, -r * 0.5, r * 0.4, -r * 0.38, 4, PAL.wood2, seed + 2);
    line(g, r * 0.2, 0, hx + 4, hy + 30, 3, PAL.wood2, seed + 3);
    // rim: slightly squashed, drawn in three sweeps that overlap and miss
    const rim = new Graphics();
    const sweep = (rad, a0, len, w, col, wob, sq) => {
        const p = [];
        const n = Math.ceil(len * 14);
        for (let i = 0; i <= n; i++) {
            const a = a0 + (i / n) * len;
            const k = rad + (rr() - 0.5) * wob + Math.sin(a * 3 + seed) * wob * 1.4 + Math.sin(a * 1.3) * 2;
            p.push(Math.cos(a) * k * sq, cy + Math.sin(a) * k);
        }
        rim.poly(p, false).stroke({ width: w, color: col, cap: 'round', join: 'round' });
    };
    sweep(r, 0.3, 2.3, 8, INK, 1.8, 0.97);
    sweep(r + 1, 2.4, 2.1, 7, INK, 1.5, 0.97);
    sweep(r - 1, 4.4, 2.1, 8.5, INK, 2.1, 0.97);
    sweep(r, 0.5, 2.0, 3.2, PAL.mustard, 1.2, 0.97);
    sweep(r, 2.7, 2.6, 3.8, PAL.mustard, 1.2, 0.97);
    sweep(r - 1, 5.0, 1.6, 3, PAL.mustard, 1.2, 0.97);
    g.addChild(rim);
    // spokes: unevenly spaced, a couple doubled up, one missing
    const angs = [];
    let a0 = 0.15;
    for (let i = 0; i < 11; i++) {
        angs.push(a0);
        a0 += ((Math.PI * 2) / 11) * (0.55 + rr() * 0.9);
        if (a0 > Math.PI * 2 + 0.15)
            break;
    }
    angs.forEach((a, i) => {
        if (i === 4)
            return;
        line(g, hx, hy, Math.cos(a) * r * 0.97, cy + Math.sin(a) * r, 1.8 + rr() * 1.6, INK, seed + i);
    });
    const cols = [PAL.red, PAL.mustard, PAL.teal, PAL.cream, PAL.red, PAL.navy, PAL.mustard];
    angs.forEach((a, i) => {
        if (i % 4 === 3 && i > 5)
            return; // a car was taken off for repairs
        const px = Math.cos(a) * r * 0.97, py = cy + Math.sin(a) * r;
        const gc = new Container();
        const w2 = 12 + rr() * 8, h2 = 22 + rr() * 12;
        line(gc, 0, 0, -w2 * 0.7, 24, 2 + rr(), INK, seed + 20 + i);
        line(gc, 0, 0, w2 * 0.8, 22 + rr() * 5, 2 + rr(), INK, seed + 40 + i);
        shape(gc, [-w2, 22, w2, 22 + rr() * 3, w2 - 3, 22 + h2, -w2 + 2, 22 + h2 + rr() * 4], cols[(i * 5 + 2) % 7], { seed: seed + 60 + i, amp: 1.6, w: 2.6 + rr() * 1.4 });
        if (rr() > 0.35)
            shape(gc, [-w2 - 4, 22, 0, 10 + rr() * 6, w2 + 4, 22], rr() > 0.5 ? PAL.cream2 : PAL.mustard, {
                seed: seed + 80 + i,
                amp: 1.2,
                w: 2.8,
            });
        gc.position.set(px, py);
        gc.rotation = (rr() - 0.5) * 0.7;
        g.addChild(gc);
    });
    shape(g, ellipsePts(hx, hy, 15, 13, 14), PAL.brass, { seed: seed + 99, amp: 1.6, w: 4.5, light: 0xffffff });
    g.position.set(x, 0);
    g.rotation = -0.012;
    c.addChild(g);
}
function post(c, x, h, seed) {
    shape(c, rectPts(x - 7, -h, 14, h), PAL.wood2, { seed, amp: 1.8, w: 3.5, shade: INK });
}
function bunting(c, x0, x1, y, sag, seed) {
    const r = rng(seed);
    const g = new Graphics();
    const pts = [];
    const sagAt = (t) => 4 * t * (1 - t) * sag + Math.sin(t * 9 + seed) * 3;
    for (let i = 0; i <= 28; i++) {
        const t = i / 28;
        pts.push(x0 + (x1 - x0) * t, y + sagAt(t));
    }
    g.poly(pts, false).stroke({ width: 3, color: INK, cap: 'round' });
    c.addChild(g);
    // only red, mustard and cream, in no fixed order; some flags missing or torn short
    const cols = [PAL.red, PAL.mustard, PAL.cream, PAL.red, PAL.mustard];
    let t = 0.03;
    while (t < 0.97) {
        const x = x0 + (x1 - x0) * t;
        const yy = y + sagAt(t);
        const wd = 9 + r() * 12;
        const hh = 22 + r() * 22;
        if (r() > 0.12)
            shape(c, [x - wd, yy - 1, x + wd, yy + 1 + r() * 3, x + (r() - 0.5) * 8, yy + hh], cols[Math.floor(r() * cols.length)], { seed: seed + Math.floor(t * 100), amp: 1.4, w: 2.8 });
        t += (wd * 2 + 2 + r() * 8) / Math.abs(x1 - x0);
    }
}
function bulbs(c, pts) {
    const g = new Graphics();
    const r = rng(pts.length * 7 + 3);
    for (let i = 0; i < pts.length; i += 2) {
        if (r() < 0.1)
            continue; // one burnt out now and then
        const rad = 4 + r() * 1.6;
        const x = pts[i] + (r() - 0.5) * 3, y = pts[i + 1] + (r() - 0.5) * 3;
        g.circle(x, y, rad).fill(r() < 0.8 ? 0xfff0c0 : 0xf2d98a);
        g.circle(x, y, rad).stroke({ width: 1.8 + r(), color: INK });
    }
    c.addChild(g);
}
function person(c, p, seed) {
    const kinds = { '': 0, arm: 4, balloon: 2, skirt: 1 };
    let k = kinds[p.kind ?? ''] ?? 0;
    if (!p.kind && p.w > 18)
        k = 3;
    else if (!p.kind && p.h < 70)
        k = seed % 2 ? 0 : 1;
    const skins = [0xd9a98a, 0xc58b66, 0x9a6444, 0xe8bf9f];
    const g = drawFolk({
        kind: k,
        shirt: p.col,
        skin: skins[seed % 4],
        hat: p.hat === 1 ? PAL.navy : p.hat === 2 ? PAL.wood2 : p.hat === 3 ? PAL.mustard : PAL.red2,
        seed,
    });
    if (p.kind === 'balloon') {
        line(g, 6, -40, 22, -120, 2, INK, seed + 5);
        shape(g, ellipsePts(24, -142, 19, 24, 14), PAL.red, {
            seed: seed + 6,
            amp: 1.4,
            w: 3.2,
            light: 0xffffff,
        });
    }
    g.position.set(p.x, p.y);
    g.scale.set((p.h / 65) * (p.flip === -1 ? -1 : 1), p.h / 65);
    c.addChild(g);
}
function hay(c, x, y, s, seed) {
    const g = new Container();
    shape(g, [-44, 0, -46, -44, 44, -44, 46, 0], 0xd8b24a, {
        seed,
        amp: 2.2,
        w: 4,
        shade: INK,
        light: 0xfff0b0,
    });
    for (let i = -3; i <= 3; i++)
        line(g, i * 12, -4, i * 12 + 4, -40, 2, INK, seed + i);
    g.position.set(x, y);
    g.scale.set(s);
    c.addChild(g);
}
function crate(c, x, y, s, seed) {
    const g = new Container();
    shape(g, rectPts(-30, -56, 60, 56), PAL.wood, { seed, amp: 1.6, w: 4, shade: INK });
    line(g, -30, -56, 30, 0, 3, INK, seed + 1);
    line(g, 30, -56, -30, 0, 3, INK, seed + 2);
    g.position.set(x, y);
    g.scale.set(s);
    c.addChild(g);
}
// Everything at ground level: distant hills to the foreground crowd. Origin is the ground line, x centred.
export function buildFairground() {
    const c = new Container();
    const r = rng(4242);
    // distant hills in three muted layers
    const hills = [
        { y: -120, a: 60, col: PAL.hillC, seed: 1 },
        { y: -70, a: 46, col: PAL.hillB, seed: 2 },
        { y: -30, a: 34, col: PAL.hillA, seed: 3 },
    ];
    hills.forEach((h) => {
        const pts = [-1700, 40];
        for (let x = -1700; x <= 1700; x += 70)
            pts.push(x, h.y - Math.sin(x * 0.006 + h.seed * 2) * h.a - r() * 14);
        pts.push(1700, 40);
        shape(c, pts, h.col, { seed: h.seed, amp: 3, w: 4, off: 0 });
    });
    ferris(c, -190, 135, 300);
    person(c, { x: 176, y: 4, h: 62, w: 16, col: PAL.mustard, hat: 2, flip: -1 }, 2900);
    person(c, { x: -20, y: 2, h: 56, w: 15, col: PAL.cream2, hat: 1, kind: 'arm' }, 2910);
    tent(c, 285, 250, 280, PAL.teal, PAL.teal, 500);
    tent(c, -48, 170, 190, PAL.red, PAL.red, 600);
    // ground
    const gr = new Container();
    const topPts = [-1800, 0];
    for (let x = -1800; x <= 1800; x += 40)
        topPts.push(x, 2 + Math.sin(x * 0.03) * 4 + r() * 6);
    topPts.push(1800, 700, -1800, 700);
    shape(gr, topPts, PAL.grass, { seed: 7, amp: 2, w: 5, shade: PAL.grass2, off: 0 });
    // dirt path
    shape(gr, [-90, 4, 90, 4, 260, 400, -260, 400], PAL.dirt, {
        seed: 8,
        amp: 4,
        w: 4,
        shade: PAL.dirt2,
        off: 0,
    });
    dots(gr, -240, 40, 480, 320, PAL.dirt2, 16, 0.35, 11);
    // grass tufts
    for (let i = 0; i < 100; i++) {
        const x = -1700 + r() * 3400, y = 30 + r() * 300;
        if (Math.abs(x) < 140 + y * 0.45)
            continue;
        const nb = 1 + Math.floor(r() * 4);
        for (let q = 0; q < nb; q++) {
            const lh = 10 + r() * 26;
            line(gr, x + q * 3, y, x + (r() - 0.5) * 24, y - lh, 2 + r() * 2.2, r() > 0.25 ? PAL.grass2 : PAL.dirt2, i * 7 + q);
        }
    }
    c.addChild(gr);
    // poles, bunting and bulbs
    post(c, -330, 330, 700);
    post(c, 400, 360, 701);
    bunting(c, -330, -250, -312, 24, 800);
    bunting(c, -48, 400, -330, 80, 900);
    const bp = [];
    for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        bp.push(-330 + 730 * t, -250 + 40 * Math.sin(t * Math.PI * 3) * 0.2 + 4 * t * (1 - t) * 90);
    }
    bulbs(c, bp);
    // far out to the sides, for wide windows: more tents, poles, crowd
    tent(c, -820, 210, 230, PAL.mustard, PAL.red, 520);
    tent(c, 880, 190, 210, PAL.red, PAL.teal, 540);
    tent(c, -1380, 240, 250, PAL.teal, PAL.mustard, 560);
    tent(c, 1420, 220, 220, PAL.navy, PAL.red, 580);
    post(c, -1100, 300, 710);
    post(c, 1150, 330, 711);
    bunting(c, -1100, -820, -290, 60, 810);
    bunting(c, 400, 1150, -300, 90, 910);
    hay(c, -1000, 66, 1.1, 1040);
    hay(c, 1050, 60, 0.9, 1050);
    crate(c, 1250, 50, 1, 1060);
    crate(c, -1230, 56, 0.9, 1070);
    [
        [-920, 140, 80, PAL.red, 1],
        [-880, 150, 60, PAL.teal, 0],
        [-1180, 190, 88, PAL.mustard, 2],
        [-700, 180, 74, PAL.navy, 3],
        [-1450, 150, 70, PAL.cream2, 0],
        [900, 150, 82, PAL.teal, 2],
        [950, 160, 58, PAL.red, 0],
        [760, 200, 90, PAL.navy, 1],
        [1200, 170, 76, PAL.mustard, 3],
        [1480, 140, 68, PAL.red, 0],
    ].forEach((q, i) => person(c, { x: q[0], y: q[1], h: q[2], w: 17, col: q[3], hat: q[4], flip: i % 2 ? -1 : 1 }, 3300 + i * 17));
    // props
    hay(c, -420, 60, 1, 1000);
    person(c, { x: 425, y: 60, h: 66, w: 16, col: PAL.red, hat: 3 }, 2920);
    hay(c, 440, 70, 1.15, 1010);
    crate(c, -330, 52, 1, 1020);
    crate(c, 345, 40, 0.8, 1030);
    // picket fence along the front
    for (let x = -1760; x <= 1760; x += 40 + r() * 14) {
        if (Math.abs(x) < 70 || r() < 0.07)
            continue;
        const hh = 300 + r() * 14, lw = 10 + r() * 6, lean = (r() - 0.5) * 7;
        shape(c, [x - lw, 372, x - lw + lean, hh + 14, x + lean, hh, x + lw + lean, hh + 14 + r() * 4, x + lw, 372], r() < 0.15 ? PAL.cream2 : PAL.cream, { seed: 3000 + Math.floor(x), amp: 1.6, w: 3 + r() * 2, shade: 0x8a6a3a });
    }
    shape(c, rectPts(-1760, 326, 1690, 12), PAL.cream2, { seed: 3101, amp: 1.2, w: 3.5 });
    shape(c, rectPts(70, 326, 1690, 12), PAL.cream2, { seed: 3102, amp: 1.2, w: 3.5 });
    // crowd: uneven groups, different heights, kids, a couple pointing
    const P = [
        { x: -255, y: 118, h: 84, w: 17, col: PAL.red, hat: 2, kind: 'arm', flip: 1 },
        { x: -222, y: 128, h: 70, w: 18, col: PAL.teal, hat: 0, kind: 'skirt' },
        { x: -190, y: 112, h: 44, w: 11, col: PAL.mustard, hat: 0, kind: 'balloon' },
        { x: -330, y: 190, h: 90, w: 19, col: PAL.navy, hat: 1 },
        { x: -150, y: 170, h: 78, w: 16, col: PAL.cream2, hat: 3, flip: -1 },
        { x: 150, y: 125, h: 92, w: 18, col: PAL.mustard, hat: 1, kind: 'arm', flip: -1 },
        { x: 178, y: 133, h: 62, w: 16, col: PAL.red, hat: 0, kind: 'skirt', flip: -1 },
        { x: 262, y: 160, h: 76, w: 17, col: PAL.teal, hat: 2, flip: -1 },
        { x: 296, y: 168, h: 40, w: 10, col: PAL.red, hat: 0, flip: -1 },
        { x: 118, y: 205, h: 86, w: 18, col: PAL.navy, hat: 0 },
    ];
    P.forEach((p, i) => person(c, p, 2000 + i * 13));
    return c;
}
// the strongman machine itself, base and a tall post with brass plates.
// The post is a stack of sawn planks, not one machined extrusion: it narrows a
// little toward the top, wanders a hair off plumb, each plank butts the next with
// its own step and seam, and the face carries knots, grain that wavers, a worn
// rub strip where the puck rides, and a couple of mended repairs.
export function buildTower(top, marks) {
    const c = new Container();
    const H = -top; // post height in px (base at y=0, rising to -H)
    const r = rng(31);
    const bend = (y) => 4.6 * Math.sin(y * 0.00092) + 2.6 * Math.sin(y * 0.00023 + 2.1);
    const hwAt = (y) => 27 - (y / H) * 4.5; // half width: 54 at the base to 45 at the top
    // uneven plank heights
    const nPl = 14;
    const seams = [0];
    {
        let acc = 0;
        for (let i = 0; i < nPl - 1; i++) {
            acc += (H / nPl) * (0.82 + r() * 0.36);
            seams.push(acc);
        }
        seams.push(H);
    }
    // saw-cut width steps at each butt joint, fixed per plank
    const stepAt = (y) => {
        let s = 0;
        for (let i = 1; i < seams.length - 1; i++)
            if (y >= seams[i])
                s = (((i * 37) % 5) - 2) * 0.9;
        return s;
    };
    // post outline: up the left edge, down the right
    const outline = [];
    const N = 110;
    for (let i = 0; i <= N; i++) {
        const y = (H * i) / N;
        outline.push(bend(y) - hwAt(y) - stepAt(y), -y);
    }
    for (let i = N; i >= 0; i--) {
        const y = (H * i) / N;
        outline.push(bend(y) + hwAt(y) + stepAt(y), -y);
    }
    shape(c, outline, PAL.wood, { seed: 31, amp: 2.6, w: 6, shade: PAL.wood2, light: 0xffe2b0 });
    // per-plank stain variation and butt seams with nail heads
    for (let i = 0; i < nPl; i++) {
        const y0 = seams[i], y1 = seams[i + 1];
        if (i % 3 !== 1) {
            const g = new Graphics();
            const dark = r() < 0.5;
            const pts = [];
            for (let k = 0; k <= 8; k++) {
                const y = y0 + ((y1 - y0) * k) / 8;
                pts.push(bend(y) - hwAt(y) - stepAt(y) + 2, -y);
            }
            for (let k = 8; k >= 0; k--) {
                const y = y0 + ((y1 - y0) * k) / 8;
                pts.push(bend(y) + hwAt(y) + stepAt(y) - 2, -y);
            }
            g.poly(pts).fill({ color: dark ? 0x4a2c16 : 0xd89a58, alpha: 0.05 + r() * 0.05 });
            c.addChild(g);
        }
        if (i > 0) {
            const x0 = bend(y0) - hwAt(y0) - stepAt(y0) + 1, x1 = bend(y0) + hwAt(y0) + stepAt(y0) - 1;
            pen(c, [x0, -y0, (x0 + x1) / 2 + (r() - 0.5) * 6, -y0 + (r() - 0.5) * 4, x1, -y0 + (r() - 0.5) * 3], 2.2, 3100 + i, PAL.wood2, { over: 1 });
            if (r() > 0.25) {
                const d = new Graphics();
                for (const nx of [x0 + 8 + r() * 4, x1 - 8 - r() * 4])
                    d.circle(nx, -y0 - 7 + (r() - 0.5) * 5, 1.7 + r() * 0.7).fill(INK);
                c.addChild(d);
            }
        }
    }
    // wood grain: streaks that waver and taper, clustered, a few doubled up
    for (let i = 0; i < 100; i++) {
        const y0 = 40 + r() * (H - 120);
        const len = 40 + r() * 140;
        const x0 = bend(y0) + (r() - 0.5) * (hwAt(y0) * 2 - 18);
        pen(c, [x0, -y0, x0 + (r() - 0.5) * 6, -(y0 + len * 0.5), x0 + (r() - 0.5) * 8, -(y0 + len)], 1.3 + r() * 1.3, 3300 + i, PAL.wood2, { over: 0, shake: 0.5 });
    }
    // knots, each with a dark heart
    for (let i = 0; i < 9; i++) {
        const y = 120 + r() * (H - 300);
        const x = bend(y) + (r() - 0.5) * (hwAt(y) - 9) * 1.5;
        const k = blob(x, -y, 3.6 + r() * 3, 5 + r() * 4, 3400 + i, 9);
        wash(c, k, PAL.wood2, 3410 + i, 1.5);
        loop(c, k, 1.8, 3420 + i, INK);
        wash(c, blob(x, -y, 1.5, 2.1, 3430 + i, 7), INK, 3440 + i, 0.5);
    }
    // the rub strip: the puck has polished a wandering line up the face
    {
        const g = new Graphics();
        const pts = [];
        for (let i = 0; i <= 60; i++) {
            const y = (H * i) / 60;
            pts.push(bend(y) + Math.sin(y * 0.004 + 1) * 2.5, -y);
        }
        g.poly(pts, false).stroke({ width: 9, color: 0xffe2b0, alpha: 0.13, cap: 'round', join: 'round' });
        c.addChild(g);
    }
    // repairs: two patches screwed over old cracks
    for (const [fy, col, sd] of [
        [0.23, PAL.wood2, 3500],
        [0.61, PAL.brass, 3510],
    ]) {
        const y = H * fy, x = bend(y) + (r() - 0.5) * 10;
        pen(c, [x - 4, -y + 26, x + 2, -y + 4, x - 3, -y - 18], 1.8, sd, INK, { over: 0 });
        shape(c, [x - 15, -y - 8, x + 14, -y - 10, x + 16, -y + 9, x - 14, -y + 8], col, {
            seed: sd,
            amp: 1.4,
            w: 2.6,
        });
        const d = new Graphics();
        for (const [sx, sy] of [
            [-10, -4],
            [10, -5],
            [-9, 5],
            [11, 4],
        ])
            d.circle(x + sx, -y + sy, 1.5).fill(INK);
        c.addChild(d);
    }
    // brass strapping: follows the post, screwed on, not one machined strip
    for (const side of [-1, 1]) {
        const g = new Graphics();
        const pts = [];
        for (let i = 0; i <= 90; i++) {
            const y = (H * i) / 90;
            pts.push(bend(y) + side * (hwAt(y) + stepAt(y) - 13) + Math.sin(y * 0.0021 + side * 4) * 1.2, -y);
        }
        g.poly(pts, false).stroke({ width: 5.5, color: PAL.brass, alpha: 0.92, cap: 'round', join: 'round' });
        c.addChild(g);
        const d = new Graphics();
        for (let y = 130; y < H - 60; y += 480 + ((y * 7) % 170)) {
            d.circle(bend(y) + side * (hwAt(y) + stepAt(y) - 13) + Math.sin(y * 0.0021 + side * 4) * 1.2, -y, 1.8).fill(0x8a5a20);
        }
        c.addChild(d);
    }
    // base: big painted cabinet
    shape(c, rectPts(-110, -140, 220, 140), PAL.red, {
        seed: 35,
        amp: 2.6,
        w: 6,
        shade: PAL.red2,
        light: 0xffc9a0,
    });
    shape(c, rectPts(-92, -118, 184, 96), PAL.cream, { seed: 36, amp: 2, w: 4 });
    const t1 = title('STRIKE', 36, PAL.red, 'Rye');
    t1.position.set(0, -92);
    c.addChild(t1);
    const t2 = title('TEST YOUR LUNGS', 12, PAL.navy, 'Rye');
    t2.position.set(0, -52);
    c.addChild(t2);
    shape(c, rectPts(-124, -156, 248, 26), PAL.mustard, { seed: 37, amp: 1.6, w: 5 });
    // plates on the post
    marks.forEach((m, i) => {
        const y = m.y;
        line(c, 27, y, 68, y, 6, PAL.wood2, 95 + i);
        shape(c, [48, y - 22, 172, y - 22, 180, y, 172, y + 22, 48, y + 22, 40, y], PAL.brass, {
            seed: 90 + i,
            amp: 1.2,
            w: 4.5,
            light: 0xffffff,
            shade: 0x8a5a20,
        });
        const t = title(m.text, 30, INK, 'Bowlby One');
        t.position.set(110, y);
        c.addChild(t);
    });
    return c;
}
// arched masthead lettering: each letter placed on an arc with its own bounce, a second ink plate underneath
export function buildSign() {
    const c = new Container();
    const word = 'HIGH STRIKER';
    const R = 900;
    const r = rng(91);
    const adv = 0.058;
    const start = (-adv * (word.length - 1)) / 2;
    [
        { dx: 5, dy: 5, col: PAL.red },
        { dx: 0, dy: 0, col: PAL.navy },
    ].forEach((pass) => {
        for (let i = 0; i < word.length; i++) {
            if (word[i] === ' ')
                continue;
            const a = start + i * adv;
            const sz = 80 + (i % 3) * 5;
            const t = title(word[i], sz, pass.col, 'Rye');
            const bounce = Math.sin(i * 1.7) * 5;
            t.position.set(Math.sin(a) * R + pass.dx, -Math.cos(a) * R + R - 40 + bounce + pass.dy);
            t.rotation = a + Math.sin(i * 2.3) * 0.04;
            c.addChild(t);
        }
    });
    void r;
    // ribbon underneath
    shape(c, [-190, 118, 190, 108, 176, 140, 190, 170, -190, 176, -178, 144], PAL.red, {
        seed: 61,
        amp: 2,
        w: 4.5,
        shade: PAL.red2,
    });
    const rt = title('100,000 FLOORS', 26, PAL.cream, 'Bowlby One');
    rt.position.set(0, 142);
    rt.rotation = -0.012;
    c.addChild(rt);
    return c;
}
