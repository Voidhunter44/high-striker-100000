// Reasons to come back: ranks, a daily mark, a streak and a score poster.
// Everything lives in this browser. No names, no accounts, nothing sent anywhere.
export const RANKS = [
    [0, 'TRY AGAIN'],
    [10, 'WEAK'],
    [30, 'FAIR'],
    [300, 'GOOD'],
    [3000, 'LOUD'],
    [10000, 'VERY LOUD'],
    [40000, 'TOO LOUD'],
    [70000, 'FAR TOO LOUD'],
    [100000, 'THE BELL'],
];
export const rankOf = (floors) => {
    let r = RANKS[0][1];
    for (const [f, n] of RANKS)
        if (floors >= f)
            r = n;
    return r;
};
const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// the same mark for everyone on a given date: a floor count somewhere between a rooftop and the moon
export function dailyMark() {
    const s = today();
    let h = 2166136261;
    for (let i = 0; i < s.length; i++)
        h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
    const t = (h % 1000) / 1000;
    const mark = Math.pow(10, 1.6 + t * 2.9);
    return Math.round(mark / 10) * 10;
}
export function touchStreak() {
    try {
        const last = localStorage.getItem('hs-day') || '';
        let n = Number(localStorage.getItem('hs-streak') || 0);
        const t = today();
        if (last === t)
            return n || 1;
        const y = new Date();
        y.setDate(y.getDate() - 1);
        const ys = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
        n = last === ys ? n + 1 : 1;
        localStorage.setItem('hs-day', t);
        localStorage.setItem('hs-streak', String(n));
        return n;
    }
    catch {
        return 1;
    }
}
export const dailyBeaten = () => {
    try {
        return localStorage.getItem('hs-mark-done') === today();
    }
    catch {
        return false;
    }
};
export const setDailyBeaten = () => {
    try {
        localStorage.setItem('hs-mark-done', today());
    }
    catch {
        /* private mode */
    }
};
// a printed score poster, drawn on a plain canvas but jittered like a hand print
export async function shareCard(floors, bestRank, streak) {
    try {
        await document.fonts.load('80px Rye');
    }
    catch {
        /* fall back */
    }
    const W = 900, H = 1200;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    let seed = Math.round(floors) * 7 + 13;
    const R = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
    };
    const INK = '#2b1a16';
    const poly = (pts, j = 3) => pts.map(([x, y]) => [x + (R() - 0.5) * j, y + (R() - 0.5) * j]);
    const path = (pts, close = true) => {
        g.beginPath();
        pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
        if (close)
            g.closePath();
    };
    // edges broken into short pieces, each nudged, like a pen that never goes straight
    const loose = (pts, seg = 22, j = 2.4) => {
        const out = [];
        for (let i = 0; i < pts.length; i++) {
            const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
            const k = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / seg));
            for (let q = 0; q < k; q++)
                out.push([x0 + ((x1 - x0) * q) / k + (R() - 0.5) * j, y0 + ((y1 - y0) * q) / k + (R() - 0.5) * j]);
        }
        return out;
    };
    const block = (pts, fill, w = 5) => {
        const o = 4 + R() * 5, a = R() * 6.28;
        const lp = loose(pts);
        path(lp.map(([x, y]) => [x + Math.cos(a) * o, y + Math.sin(a) * o]));
        g.fillStyle = fill;
        g.fill();
        // outline in uneven pieces
        for (let i = 0; i < lp.length; i += 3) {
            g.beginPath();
            for (let k = 0; k < 4; k++) {
                const [x, y] = lp[(i + k) % lp.length];
                k ? g.lineTo(x, y) : g.moveTo(x, y);
            }
            g.lineWidth = w * (0.55 + R() * 0.9);
            g.strokeStyle = INK;
            g.lineCap = 'round';
            g.lineJoin = 'round';
            g.stroke();
        }
    };
    // paper
    g.fillStyle = '#efd9a8';
    g.fillRect(0, 0, W, H);
    const skies = ['#f2d6a2', '#f6c9b4', '#cfe3f2', '#6f9ed8', '#2c1b73', '#15122f', '#0b0b12', '#1c1c1c'];
    const froms = [0, 30, 300, 3000, 10000, 40000, 70000, 100000];
    const Yf = (fl) => 880 - Math.min(1, Math.log10(1 + fl) / 5) * 740;
    for (let k = 0; k < 7; k++) {
        const yb = k === 0 ? 884 : Yf(froms[k]), yt = k === 6 ? 90 : Yf(froms[k + 1]);
        block([
            [68, yt + (k === 6 ? 0 : 3)],
            [822, yt - 2],
            [828, yb + 2],
            [64, yb],
        ], skies[k], k === 6 ? 6 : 2.5);
    }
    if (floors > 10000) {
        g.fillStyle = '#fff3d6';
        for (let i = 0; i < 70; i++) {
            const y = 100 + R() * (Yf(10000) - 104);
            g.beginPath();
            g.arc(90 + R() * 720, y, 1 + R() * 2.4, 0, 7);
            g.fill();
        }
    }
    // uneven scribble hatching in the sky
    g.strokeStyle = 'rgba(43,26,22,0.18)';
    g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
        const x = 90 + R() * 700, y = 120 + R() * 700, L = 30 + R() * 70;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + L * 0.6, y - L);
        g.stroke();
    }
    // tower
    const px = 450 + (R() - 0.5) * 6;
    block([
        [px - 24, 150],
        [px + 22, 146],
        [px + 26, 880],
        [px - 28, 884],
    ], '#8a5a2b', 5);
    g.strokeStyle = 'rgba(43,26,22,0.45)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
        const x = px - 18 + R() * 38;
        g.beginPath();
        g.moveTo(x, 160 + R() * 40);
        g.lineTo(x + (R() - 0.5) * 6, 860 - R() * 50);
        g.stroke();
    }
    // puck at the height reached
    const f = Math.min(1, Math.log10(1 + floors) / 5);
    const py = 880 - f * 740;
    const cir = [];
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283;
        const rr = 36 * (0.94 + R() * 0.12);
        cir.push([px + Math.cos(a) * rr, py + Math.sin(a) * rr]);
    }
    block(cir, '#f6d23a', 5);
    g.fillStyle = INK;
    g.font = '34px Rye, serif';
    g.textAlign = 'center';
    g.fillText('*', px + 1, py + 14);
    // ground strip
    block([
        [40, 940],
        [860, 930],
        [866, 1160],
        [34, 1168],
    ], '#d9a06a', 6);
    const letters = (txt, cx, y, size, fill, rot, outline = 0) => {
        g.save();
        g.translate(cx, y);
        g.rotate(rot);
        g.font = `${size}px Rye, serif`;
        g.textAlign = 'left';
        const ws = [...txt].map((ch) => g.measureText(ch).width);
        const total = [...txt].reduce((a, ch, i) => a + (ch === ' ' ? size * 0.34 : ws[i]), 0);
        let x = -total / 2;
        [...txt].forEach((ch, i) => {
            g.save();
            g.translate(x, (R() - 0.5) * size * 0.14);
            g.rotate((R() - 0.5) * 0.13);
            g.scale(0.9 + R() * 0.22, 0.92 + R() * 0.16);
            if (outline) {
                g.lineWidth = outline;
                g.strokeStyle = INK;
                g.lineJoin = 'round';
                g.strokeText(ch, 0, 0);
            }
            g.fillStyle = '#c0392b';
            g.globalAlpha = 0.55;
            g.fillText(ch, 4, 3);
            g.globalAlpha = 1; // misregistered second colour
            g.fillStyle = fill;
            g.fillText(ch, 0, 0);
            g.restore();
            x += (ch === ' ' ? size * 0.34 : ws[i]) + (R() - 0.4) * size * 0.06;
        });
        g.restore();
    };
    letters('HIGH STRIKER', 450, 76, 54, '#2b3a6a', -0.025);
    letters(Math.round(floors).toLocaleString('en-US'), 450, 1050, 118, '#fff3d6', 0.012, 15);
    letters('FLOORS. ' + bestRank, 450, 1112, 34, INK, -0.008);
    if (streak > 1)
        letters(`DAY ${streak} IN A ROW`, 450, 1150, 24, INK, 0.01);
    // paper grain
    for (let i = 0; i < 2200; i++) {
        g.fillStyle = `rgba(43,26,22,${0.03 + R() * 0.05})`;
        g.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2);
    }
    // frame, drawn by hand, not quite closed
    g.strokeStyle = INK;
    g.lineWidth = 6;
    g.lineCap = 'round';
    const fr = poly([
        [26, 26],
        [W - 28, 24],
        [W - 24, H - 28],
        [28, H - 24],
        [27, 40],
    ], 4);
    g.beginPath();
    fr.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.stroke();
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!blob)
        return;
    const file = new File([blob], 'high-striker-score.png', { type: 'image/png' });
    const nav = navigator;
    try {
        if (nav.canShare && nav.canShare({ files: [file] })) {
            await nav.share({ files: [file], title: 'HIGH STRIKER 100000' });
            return;
        }
    }
    catch {
        /* cancelled, fall through to download */
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'high-striker-score.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
