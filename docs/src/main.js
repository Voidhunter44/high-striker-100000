import { Application, Container, Culler, Graphics, Texture, TilingSprite, Rectangle } from 'pixi.js';
import { Mic, makeContext, unlock } from './mic.js';
import { Sound } from './sound.js';
import { BIOMES, MAX_FLOORS, altOf, biomeAt, floorsOf, skyAt } from './biomes.js';
import { WORLD_H, buildWorld, label, INK, yOfAlt } from './world.js';
import { PAL, plain } from './fairground.js';
import { shape, rng } from './art.js';
import { dailyBeaten, dailyMark, rankOf, setDailyBeaten, shareCard, touchStreak } from './meta.js';
import { blob, loop, pen, wash } from './sketch.js';
import { buildCameos } from './cameos.js';
import { boardOff, fetchBoard, myHandle, submit } from './board.js';
const VW = 720, VH = 1280; // logical portrait stage, scaled to any screen
async function boot() {
    // fonts download while the renderer starts up; the scene waits for them below
    const fontsReady = Promise.race([
        Promise.all([document.fonts.load('48px Rye'), document.fonts.load('48px "Bowlby One"')]).catch(() => undefined),
        new Promise((res) => setTimeout(res, 4000)),
    ]);
    const app = new Application();
    await app.init({
        resizeTo: window,
        background: 0x1b0f14,
        antialias: true,
        resolution: Math.min(window.devicePixelRatio || 1, 1.5),
        autoDensity: true,
        preference: 'webgl',
        autoStart: false, // no frames until the scene is built
    });
    document.getElementById('app').appendChild(app.canvas);
    await fontsReady;
    // layers
    const bg = new Graphics();
    const stars = new Container();
    const root = new Container(); // logical 720x1280 space, centred and scaled
    const world = buildWorld();
    const hud = new Container();
    const wroot = new Container(); // the scene, scaled on its own so it can fill any window shape
    app.stage.addChild(bg, stars, wroot, root);
    wroot.addChild(world);
    root.addChild(hud);
    // only draw what is on screen: mark each prop (two levels down) as cullable
    const markCull = (c, depth) => {
        c.children.forEach((k) => {
            k.cullable = true;
            if (depth > 0 && k instanceof Container)
                markCull(k, depth - 1);
        });
    };
    markCull(world, 1);
    // bake each static prop into a texture once, so the per-frame cost is a sprite not hundreds of masked shapes
    const bake = (c) => c.children.forEach((k) => { if (k instanceof Container && k.children.length > 1)
        k.cacheAsTexture({ resolution: 2, antialias: true }); });
    if (location.search.includes('bake'))
        world.children.forEach((k) => { if (k instanceof Container && k.children.length > 8)
            bake(k); });
    // stars (screen-space, fade in with altitude)
    const starG = new Graphics();
    let sr = 99;
    const rnd = () => ((sr = (sr * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 160; i++)
        starG.circle(rnd() * 1600 - 440, rnd() * 2400 - 560, 1 + rnd() * 3).fill(0xfff3d6);
    stars.addChild(starG);
    stars.alpha = 0;
    // grain: noise tile over everything so flat colour reads painted
    const nc = document.createElement('canvas');
    nc.width = nc.height = 192;
    const nx = nc.getContext('2d');
    const img = nx.createImageData(192, 192);
    for (let i = 0; i < img.data.length; i += 4) {
        const v = 90 + Math.random() * 120;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
    }
    nx.putImageData(img, 0, 0);
    const grain = new TilingSprite({ texture: Texture.from(nc), width: 10, height: 10 });
    grain.alpha = 0.09;
    grain.blendMode = 'multiply';
    app.stage.addChild(grain);
    const bc = document.createElement('canvas');
    bc.width = bc.height = 64;
    const bx = bc.getContext('2d');
    const bimg = bx.createImageData(64, 64);
    for (let i = 0; i < bimg.data.length; i += 4) {
        const v = 150 + Math.random() * 105;
        bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = v;
        bimg.data[i + 3] = 255;
    }
    bx.putImageData(bimg, 0, 0);
    const blot = new TilingSprite({ texture: Texture.from(bc), width: 10, height: 10 });
    blot.tileScale.set(7);
    blot.alpha = 0.1;
    blot.blendMode = 'multiply';
    app.stage.addChild(blot);
    if (location.search.includes('nograin')) {
        grain.visible = false;
        blot.visible = false;
    }
    // puck: a stamped brass washer, not a machined coin. Off-round, ink laid
    // a hair off the colour, star stamped a touch off centre with uneven points.
    const puck = new Container();
    {
        const shg = new Graphics();
        shg.poly(blob(5, 7, 34, 33, 11, 14)).fill({ color: INK, alpha: 0.35 });
        puck.addChild(shg);
        const outer = blob(0, 0, 34, 33.2, 12, 16);
        wash(puck, outer, 0xdc9d2c, 13, 2);
        loop(puck, outer, 7, 14);
        const inner = blob(0.5, -0.5, 22, 21.2, 15, 14);
        wash(puck, inner, 0xf0c04a, 16, 1.5);
        loop(puck, inner, 3.5, 17);
        const rr = rng(18);
        const st = [];
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + (i / 10) * Math.PI * 2 + (rr() - 0.5) * 0.09;
            const rad = (i % 2 ? 6 : 14) * (0.85 + rr() * 0.3);
            st.push(1 + Math.cos(a) * rad, -0.5 + Math.sin(a) * rad);
        }
        wash(puck, st, 0xb8412f, 19, 1);
        loop(puck, st, 3, 20);
        pen(puck, [-19, 12, -24, 2, -21, -10, -13, -18], 3, 21, 0xfff2b8, { over: 0 });
    }
    world.addChild(puck);
    // hud
    const counter = label('0', 120, 0xfff3d6, INK, 14);
    counter.position.set(VW / 2, 120);
    counter.rotation = -0.022;
    const sub = label('FLOORS', 36, 0xf6d23a, INK, 8);
    sub.position.set(VW / 2, 200);
    sub.rotation = 0.015;
    const biomeTxt = label('', 34, 0xfff3d6, INK, 7);
    biomeTxt.position.set(VW / 2, 250);
    const prompt = plain('', 64, PAL.red, 'Rye', 560);
    const small = plain('', 26, PAL.navy, 'Rye', 520);
    const plate = new Container();
    let plateKey = '';
    const PLATE_Y = 1120;
    function layoutPlate() {
        const key = prompt.text + '|' + small.text + '|' + prompt.style.fontSize;
        if (key === plateKey)
            return;
        plateKey = key;
        plate.removeChildren().forEach((c) => { if (c !== prompt && c !== small)
            c.destroy({ children: true }); });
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
    plate.position.set(VW / 2, PLATE_Y);
    const best = label('', 25, 0xf6d23a, INK, 6);
    best.position.set(VW / 2, VH - 36);
    const shareBtn = new Container();
    {
        const bp = [-92, -22, 90, -26, 96, 2, 88, 24, -90, 26, -98, 0];
        shape(shareBtn, bp, PAL.mustard, { seed: 555, amp: 2, w: 4.5, shade: 0x9a6a14, light: 0xfff0b0 });
        const t = plain('SHARE CARD', 26, PAL.navy, 'Rye', 0, 0xfff3d6, 0);
        shareBtn.addChild(t);
        shareBtn.visible = false;
    }
    const boardBtn = new Container();
    {
        const bp = [-80, -20, 78, -24, 84, 2, 76, 22, -78, 24, -86, 0];
        shape(boardBtn, bp, PAL.teal, { seed: 777, amp: 2, w: 4.5, shade: 0x0f4a4a, light: 0x9fe0d8 });
        boardBtn.addChild(plain('BOARD', 26, PAL.cream, 'Rye', 0, INK, 4));
        boardBtn.visible = false;
    }
    // board overlay
    const boardView = new Container();
    boardView.visible = false;
    let boardTab = 'day', boardData = null, boardState = 'load';
    const tabBtns = [];
    function drawBoard() {
        boardView.removeChildren().forEach((c) => c.destroy({ children: true }));
        const dim = new Graphics();
        dim.rect(-VW, -VH, VW * 3, VH * 3).fill({ color: 0x1a1020, alpha: 0.82 });
        boardView.addChild(dim);
        const card = new Container();
        card.position.set(VW / 2, VH / 2);
        {
            const cp = [-300, -470, 296, -476, 304, 0, 298, 470, -296, 476, -304, 10];
            wash(card, cp, PAL.cream, 901, 6);
            for (let k = 0; k < cp.length; k += 2) {
                const j = (k + 2) % cp.length;
                pen(card, [cp[k], cp[k + 1], (cp[k] + cp[j]) / 2 + 2, (cp[k + 1] + cp[j + 1]) / 2 - 2, cp[j], cp[j + 1]], 6, 902 + k);
            }
        }
        card.addChild(Object.assign(plain('TOP SCORES', 50, PAL.red, 'Rye', 0, INK, 5), { y: -410 }));
        tabBtns.length = 0;
        ['day', 'all'].forEach((k, i) => {
            const t = new Container();
            t.position.set(i ? 130 : -130, -330);
            const on = boardTab === k;
            {
                const tp = [-110, -22, 108, -26, 114, 2, 106, 24, -108, 26, -116, 0];
                wash(t, tp, on ? PAL.mustard : PAL.cream2, 910 + i, 3);
                for (let k = 0; k < tp.length; k += 2) {
                    const j = (k + 2) % tp.length;
                    pen(t, [tp[k], tp[k + 1], tp[j], tp[j + 1]], on ? 4 : 3, 920 + i * 20 + k);
                }
            }
            t.addChild(plain(k === 'day' ? 'TODAY' : 'ALL TIME', 26, PAL.navy, 'Rye', 0, 0xfff3d6, 0));
            t.k = k;
            card.addChild(t);
            tabBtns.push(t);
        });
        const rows = boardData ? boardData[boardTab].slice(0, 10) : [];
        if (boardState !== 'ok' || !rows.length) {
            card.addChild(Object.assign(plain(boardState === 'load' ? 'LISTENING...' : boardState === 'off' ? 'PRACTICE BUILD. SCORES STAY ON THIS DEVICE.' : boardState === 'fail' ? 'CAN\'T REACH THE BOARD.' : 'NO SCORES YET.', 28, PAL.navy, 'Rye', 440, 0xfff3d6, 0), { y: 0 }));
        }
        const me = myHandle();
        rows.forEach((r, i) => {
            const y = -250 + i * 56 + (i % 2 ? 1 : -1);
            if (r.h === me) {
                const hl = new Graphics();
                hl.rect(-270, y - 24, 540, 48).fill({ color: 0xf6d23a, alpha: 0.55 });
                card.addChild(hl);
            }
            const a = plain(`${i + 1}`, 26, PAL.red, 'Rye', 0, INK, 0);
            a.anchor.set(0, 0.5);
            a.position.set(-270, y);
            const b = plain(r.h, 24, PAL.navy, 'Rye', 0, INK, 0);
            b.anchor.set(0, 0.5);
            b.position.set(-215, y);
            const c = plain(r.s.toLocaleString('en-US'), 26, PAL.navy, 'Rye', 0, INK, 0);
            c.anchor.set(1, 0.5);
            c.position.set(270, y);
            card.addChild(a, b, c);
        });
        card.addChild(Object.assign(plain('TAP OUTSIDE TO CLOSE', 20, PAL.navy, 'Rye', 0, INK, 0), { y: 430, alpha: 0.7 }));
        boardView.addChild(card);
        boardView.card = card;
    }
    async function openBoard() {
        boardView.visible = true;
        boardData = null;
        if (boardOff()) {
            boardState = 'off';
            drawBoard();
            return;
        }
        boardState = 'load';
        drawBoard();
        const d = await fetchBoard();
        if (!boardView.visible)
            return;
        boardData = d;
        boardState = d ? 'ok' : 'fail';
        drawBoard();
    }
    const hitC = (c, e, pad = 14) => { const b = c.getBounds(); return c.visible && e.clientX > b.x - pad && e.clientX < b.x + b.width + pad && e.clientY > b.y - pad && e.clientY < b.y + b.height + pad; };
    const meterBack = new Container();
    {
        // a hand-cut wooden trough for the loudness meter: uneven stain, nailed down
        const mp = [30, VH - 112, VW / 2, VH - 109, VW - 31, VH - 113, VW - 28, VH - 92, VW - 32, VH - 73, VW / 2 + 40, VH - 76, 33, VH - 72, 27, VH - 92];
        shape(meterBack, mp, 0x3a2620, { seed: 41, amp: 3.4, w: 6, shade: 0x201210, light: 0x6a4a3a, off: 2 });
        const r41 = rng(43);
        const d = new Graphics();
        for (const nx of [46 + r41() * 8, VW - 52 + r41() * 8]) {
            d.circle(nx, VH - 92 + (r41() - 0.5) * 6, 3).fill(0x180c0a);
            d.circle(nx - 0.8, VH - 92.8, 3).stroke({ width: 1.1, color: 0x6a4a3a });
        }
        // a couple of grain streaks along the trough
        for (let i = 0; i < 6; i++) {
            const x0 = 60 + r41() * (VW - 140), y0 = VH - 108 + r41() * 30;
            d.moveTo(x0, y0).lineTo(x0 + 30 + r41() * 60, y0 + (r41() - 0.5) * 5);
        }
        d.stroke({ width: 1.4, color: 0x201210, alpha: 0.8, cap: 'round' });
        meterBack.addChild(d);
    }
    const meter = new Graphics();
    hud.addChild(counter, sub, biomeTxt, plate, best, shareBtn, boardBtn, meterBack, meter, boardView);
    // state
    let state = 'start';
    let ctx = null;
    let snd = null;
    let lastBi = -1;
    const mic = new Mic();
    let micOk = false;
    // Fixed scale, no calibration. Loudness is read straight off the mic (raw, no noise
    // suppression or auto gain), so a scream scores the same in a quiet room or a loud one.
    // The room level is only tracked to tell when a scream starts and stops.
    const lo = -46, hi = -6; // dBFS: a loud talk is near the floor, only a near-clipping scream tops it out
    let settleT = 0; // brief first listen: learn the room before the first scream can start
    let ambient = -70; // slow-moving room level in dB, frozen while you scream
    localStorage.removeItem('hs-cal');
    const heard = () => mic.db > ambient + 6;
    let bestFloors = Number(localStorage.getItem('hs-best') || 0);
    const streak = touchStreak();
    const mark = dailyMark();
    const refreshBest = () => {
        const mk = dailyBeaten() ? 'TODAY\'S MARK BEATEN' : `TODAY\'S MARK ${mark.toLocaleString('en-US')}`;
        best.text = (bestFloors ? `BEST ${bestFloors.toLocaleString('en-US')}. ` : '') + mk + (streak > 1 ? `. DAY ${streak}` : '');
        flag.visible = bestFloors > 0;
        for (const cm of cameos)
            cm.node.visible = bestFloors >= cm.at;
        flag.y = yOfAlt(altOf(bestFloors)) - 120;
    };
    const cameos = buildCameos();
    cameos.forEach((cm) => world.addChild(cm.node));
    // personal best: a little pennant planted on the pole
    const flag = new Container();
    {
        const fl = new Container();
        pen(fl, [0, 0, 1, -50, -1, -100], 4, 91);
        const pn = [2, -100, 70, -88, 56, -76, 72, -62, 2, -56];
        wash(fl, pn, PAL.red, 92, 3);
        loop(fl, pn, 3, 93);
        const t = plain('BEST', 22, 0xfff3d6, 'Rye', 0, INK, 5);
        t.position.set(32, -78);
        t.rotation = 0.06;
        fl.addChild(t);
        fl.position.set(26, 0);
        flag.addChild(fl);
        world.addChild(flag);
    }
    refreshBest();
    let effort = 0, tAbove = 0, quietT = 0, chargeT = 0;
    let floors = 0, shownFloors = 0, altNow = 0, camAlt = 0, hangT = 0, fallT = 0, fallFrom = 0;
    let level = 0; // 0..1 normalized current loudness
    let whooshed = false, shake = 0, lastResult = 0;
    const norm = (db) => Math.max(0, Math.min(1.15, (db - lo) / (hi - lo)));
    const fmt = (n) => Math.round(n).toLocaleString('en-US');
    function setSize(n) { if (prompt.style.fontSize !== n)
        prompt.style.fontSize = n; }
    function setText(p, s = '') { prompt.text = p; small.text = s; }
    function toReady() {
        state = 'ready';
        effort = tAbove = quietT = chargeT = 0;
        floors = 0;
        altNow = 0;
        fallT = 0;
        whooshed = false;
        setText('GO', 'YELL INTO THE MIC. HOLD IT.');
    }
    // The mic is only open while a run is live. It is let go the moment the run ends,
    // or the tab is hidden or left, and asked for again at the next run.
    let micReleased = false, lastCtx = null, closeTimer = 0;
    function releaseMic(closeNow) {
        mic.stop();
        if (micOk)
            micReleased = true;
        const c = ctx;
        if (!c)
            return;
        lastCtx = c;
        const shut = () => { if (ctx === c && micReleased) {
            ctx = null;
            snd = null;
        } void c.close().catch(() => { }); };
        clearTimeout(closeTimer);
        if (closeNow)
            shut();
        else
            closeTimer = window.setTimeout(shut, 4500); // let the bell finish ringing
    }
    function leave() {
        if (asking || !micOk || micReleased)
            return;
        if (state === 'ready' || state === 'charge' || state === 'hang' || state === 'fall') {
            // abandon a run in progress: a half-finished scream is not a score
            state = 'start';
            floors = 0;
            shownFloors = 0;
            altNow = 0;
            fallFrom = 0;
            hangT = 0;
            fallT = 0;
            setText('TAP TO START', 'ALLOW THE MIC, THEN YELL.');
        }
        releaseMic(true);
    }
    window.addEventListener('pagehide', leave);
    window.addEventListener('blur', leave);
    document.addEventListener('visibilitychange', () => { if (document.hidden)
        leave(); });
    let asking = false;
    async function begin() {
        if (asking)
            return;
        asking = true;
        clearTimeout(closeTimer);
        if (ctx && micReleased) {
            const old = ctx;
            ctx = null;
            snd = null;
            void old.close().catch(() => { });
        }
        if (!ctx) {
            ctx = makeContext();
            snd = new Sound(ctx);
        }
        await unlock(ctx);
        try {
            setText('ALLOW THE MIC', 'YOUR BROWSER WILL ASK. TAP ALLOW.');
            await Promise.race([mic.start(ctx), new Promise((_, rej) => setTimeout(() => rej(new Error('mic timeout')), 15000))]);
            micOk = true;
            micReleased = false;
            ambient = -70;
            settleT = 0.8;
            toReady();
        }
        catch {
            micOk = false;
            state = 'start';
            setText('NO MIC', 'THIS GAME RUNS ON YOUR VOICE. ALLOW THE MIC, THEN TAP.');
        }
        finally {
            asking = false;
        }
    }
    function press(e) {
        if (boardView.visible) {
            if (e) {
                const hit = tabBtns.find((t) => hitC(t, e));
                if (hit) {
                    boardTab = hit.k;
                    drawBoard();
                    return;
                }
                const cb = boardView.card.getBounds();
                if (e.clientX > cb.x && e.clientX < cb.x + cb.width && e.clientY > cb.y && e.clientY < cb.y + cb.height)
                    return;
            }
            boardView.visible = false;
            return;
        }
        if ((state === 'result' || state === 'start') && e && hitC(boardBtn, e)) {
            void openBoard();
            return;
        }
        if (state === 'result' && e && shareBtn.visible && (() => { const b = shareBtn.getBounds(); return e.clientX > b.x - 14 && e.clientX < b.x + b.width + 14 && e.clientY > b.y - 14 && e.clientY < b.y + b.height + 14; })()) {
            void shareCard(lastResult, rankOf(lastResult), streak);
            return;
        }
        // a tap only starts a run. Score comes from the microphone and nothing else.
        if (state === 'start')
            void begin();
        else if (state === 'result') {
            if (micReleased)
                void begin();
            else
                toReady();
        }
    }
    window.addEventListener('pointerdown', (e) => press(e));
    window.addEventListener('keydown', (e) => { if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat)
            press();
    } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && ctx)
        void unlock(ctx); });
    setText('TAP TO START', 'ALLOW THE MIC, THEN YELL.');
    prompt.style.fontSize = 60;
    counter.visible = false;
    sub.visible = false;
    // layout
    function layout() {
        const s = Math.min(app.screen.width / VW, app.screen.height / VH);
        root.scale.set(s);
        root.position.set((app.screen.width - VW * s) / 2, (app.screen.height - VH * s) / 2);
        // scene: portrait keeps the old fit; wider windows zoom in and drop the ground lower, continuously
        const W = app.screen.width, H = app.screen.height, asp = W / H;
        const t = Math.max(0, Math.min(1, (asp - 0.5625) / 0.6));
        const Hv = 1280 - 260 * t;
        const sw = Math.min(W / VW, H / Hv);
        wroot.scale.set(sw);
        wroot.x = W / 2;
        wroot.y = W / VW < H / Hv ? (H - VH * sw) / 2 + VH * 0.66 * sw : H * (0.66 + 0.16 * t);
        // keep the masthead on screen when a wide window pushes the scene down
        const sg = world.sign;
        if (sg)
            sg.y = Math.max(-790, (78 - wroot.y) / sw);
        // the prompt plate rides low on tall windows and moves up into the sky on wide ones
        plate.y = (H * (1 - 0.2 - 0.4 * t) - root.y) / s;
        best.y = (H - 30 * s - root.y) / s;
        grain.width = app.screen.width;
        grain.height = app.screen.height;
        blot.width = app.screen.width;
        blot.height = app.screen.height;
    }
    app.renderer.on('resize', layout);
    layout();
    function drawBg(alt) {
        const { top, bottom } = skyAt(alt);
        bg.clear();
        const W = app.screen.width, H = app.screen.height, N = 7;
        const r1 = (top >> 16) & 255, g1 = (top >> 8) & 255, b1 = top & 255;
        const r2 = (bottom >> 16) & 255, g2 = (bottom >> 8) & 255, b2 = bottom & 255;
        // stepped bands with soft hand-cut edges, like a graded print run
        for (let i = 0; i < N; i++) {
            const t = i / (N - 1);
            const c = ((r1 + (r2 - r1) * t) << 16) | ((g1 + (g2 - g1) * t) << 8) | (b1 + (b2 - b1) * t) | 0;
            const y0 = (H / N) * i;
            const pts = [0, i === 0 ? -40 : y0];
            for (let x = 0; x <= W + 40; x += 40)
                pts.push(x, (i === 0 ? -40 : y0) + Math.sin(x * 0.013 + i * 2.1) * (5.5 + ((i * 2.3) % 6)) + Math.sin(x * (0.031 + i * 0.005) + i) * 4);
            pts.push(W + 40, H + 10, 0, H + 10);
            bg.poly(pts).fill(c);
        }
        stars.alpha = Math.max(0, Math.min(1, (alt - 0.78) / 0.12));
    }
    // loop
    let last = performance.now();
    app.ticker.add(() => {
        if (!location.search.includes('nocull'))
            Culler.shared.cull(app.stage, new Rectangle(-200, -200, app.screen.width + 400, app.screen.height + 400), false);
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        // input level
        if (micOk && mic.ready)
            level = norm(mic.sample());
        else
            level = 0; // no mic, no score: touch and keys never move the meter
        if (micOk && !mic.ready && state !== 'start' && !micReleased) {
            micOk = false;
            state = 'start';
            floors = 0;
            shownFloors = 0;
            altNow = 0;
            setText('MIC LOST', 'PLUG IT IN OR ALLOW IT, THEN TAP.');
        }
        if (micOk && mic.ready && state !== 'charge' && state !== 'hang' && state !== 'fall') {
            // falls quickly to a quiet room, creeps up to a loud one, never chases a scream
            const d = mic.db;
            if (settleT > 0) {
                settleT -= dt;
                ambient = settleT > 0.5 ? Math.min(-18, d) : Math.min(-18, d < ambient ? d : ambient + Math.min(d - ambient, 20 * dt));
            }
            else
                ambient = d < ambient ? ambient + (d - ambient) * Math.min(1, dt * 3) : Math.min(-18, ambient + Math.min(d - ambient, 3 * dt));
        }
        if (state === 'ready' && settleT <= 0 && level > 0.2 && micOk && heard()) {
            state = 'charge';
            chargeT = 0;
            tAbove = 0;
            quietT = 0;
            effort = 0;
            setText('', '');
            snd?.whoosh(3.2, 0.9);
            whooshed = true;
        }
        if (state === 'charge') {
            chargeT += dt;
            if (level > 0.18 && micOk && heard()) {
                tAbove += dt;
                quietT = 0;
            }
            else
                quietT += dt;
            const sustain = Math.min(1, tAbove / 1.8);
            const e = Math.min(1.1, level * 0.72 + level * sustain * 0.28 + (level > 1 ? (level - 1) * 0.4 : 0));
            effort = Math.max(effort, e);
            const target = Math.min(MAX_FLOORS, Math.max(0, floorsOf(Math.min(1, effort)) - 1));
            floors = Math.max(floors, target);
            altNow += (altOf(floors) - altNow) * Math.min(1, dt * 7);
            snd?.climb(altNow, true);
            const bi = BIOMES.indexOf(biomeAt(floors));
            if (bi !== lastBi) {
                if (bi > lastBi && lastBi >= 0)
                    snd?.chime(bi);
                lastBi = bi;
            }
            if (quietT > 0.35 || chargeT > 3.2) {
                state = 'hang';
                hangT = 0;
            }
        }
        if (state !== 'charge')
            snd?.climb(0, false);
        if (state === 'ready')
            lastBi = -1;
        if (state === 'hang') {
            hangT += dt;
            altNow += (altOf(floors) - altNow) * Math.min(1, dt * 7);
            if (hangT > 0.7) {
                if (floors >= MAX_FLOORS - 1) {
                    floors = MAX_FLOORS;
                    snd?.bell(7);
                    shake = 1.4;
                    bestFloors = Math.max(bestFloors, floors);
                    localStorage.setItem('hs-best', String(bestFloors));
                    refreshBest();
                    state = 'result';
                    setText('THE BELL', 'YOU HIT 100,000. TAP TO GO AGAIN.');
                }
                else {
                    state = 'fall';
                    fallT = 0;
                    fallFrom = altNow;
                    snd?.fall();
                }
            }
        }
        if (state === 'fall') {
            fallT += dt;
            const k = Math.min(1, fallT / 1.1);
            altNow = fallFrom * (1 - k * k);
            if (k >= 1) {
                const f = Math.floor(floors);
                if (f > bestFloors) {
                    bestFloors = f;
                    localStorage.setItem('hs-best', String(f));
                    refreshBest();
                }
                const b = biomeAt(f);
                state = 'result';
                let extra = '';
                if (f >= mark && !dailyBeaten()) {
                    setDailyBeaten();
                    refreshBest();
                    extra = 'TODAY\'S MARK BEATEN. ';
                }
                setText(`${fmt(f)}`, `${extra}${rankOf(f)}. TAP TO TRY AGAIN.`);
                lastResult = f;
                void b;
                if (micOk)
                    releaseMic(false);
                void submit(f).then((d) => { if (d) {
                    boardData = d;
                    boardState = 'ok';
                    if (boardView.visible)
                        drawBoard();
                } });
                setSize(84);
            }
        }
        // counter
        shownFloors += (floors - shownFloors) * Math.min(1, dt * 12);
        const live = state === 'charge' || state === 'hang' || state === 'fall' || state === 'result';
        counter.visible = sub.visible = live && state !== 'result';
        const ct = fmt(state === 'fall' ? floorsOf(altNow) : shownFloors);
        if (counter.text !== ct)
            counter.text = ct;
        if (state !== 'result')
            setSize(state === 'start' ? 60 : 56);
        // painted ribbons slide out of the way of the big counter and the mic meter
        {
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
        shareBtn.visible = state === 'result';
        plate.pivot.y = state === 'ready' ? 56 : 0; // lift the plate clear of the meter
        shareBtn.position.set(VW / 2, plate.y + 188);
        boardBtn.visible = (state === 'result' || state === 'start') && !boardView.visible;
        boardBtn.position.set(VW / 2, plate.y + (state === 'result' ? 252 : 162));
        layoutPlate();
        plate.visible = prompt.text !== '' && state !== 'charge' && state !== 'hang' && state !== 'fall';
        // meter
        meter.clear();
        const showMeter = state === 'ready' || state === 'charge' || state === 'hang';
        if (showMeter) {
            const w = (VW - 80) * Math.min(1, level);
            const col = level > 0.85 ? 0xd9534f : level > 0.5 ? 0xf6d23a : 0x58b368;
            if (w > 4) {
                const x1 = 40 + w;
                meter.poly([40, VH - 103, x1 * 0.5 + 20, VH - 105, x1, VH - 102, x1 + 2, VH - 92, x1 - 1, VH - 82, x1 * 0.5 + 18, VH - 80, 41, VH - 81, 38, VH - 92]).fill(col);
            }
        }
        meterBack.visible = showMeter;
        // camera: follow puck altitude, keep it ~62% down the screen
        camAlt += (altNow - camAlt) * Math.min(1, dt * 8);
        world.y = camAlt * WORLD_H;
        puck.y = yOfAlt(altNow) - 34 - 160;
        puck.x = Math.sin(performance.now() / 90) * (state === 'charge' ? level * 6 : 0);
        puck.rotation += dt * (state === 'charge' ? 6 : 0.5);
        if (shake > 0) {
            shake -= dt;
            world.x = (Math.random() - 0.5) * 24 * shake;
        }
        else
            world.x = 0;
        void whooshed;
        drawBg(camAlt);
        // hide world scenery that we are far from? Pixi culls off-screen by default render cost is small.
    });
    // ?demo=<floors> jumps straight to a mid-flight state (used for screenshots)
    const demo = Number(new URLSearchParams(location.search).get('demo'));
    if (demo > 0 && location.hostname === 'localhost') { // screenshots only, never on the live site
        state = 'hang';
        hangT = -999;
        floors = demo;
        shownFloors = demo;
        altNow = camAlt = altOf(demo);
        setText('', '');
        micOk = false;
    }
    // test hooks (used by automated checks, harmless in production)
    window.__hs = {
        get state() { return state; }, get floors() { return floors; }, get micOk() { return micOk; }, get level() { return level; }, get step() { return 0; }, get ambient() { return ambient; }, micInfo: () => ({ tracks: mic.trackStates(), ctx: ctx ? ctx.state : lastCtx ? lastCtx.state : 'none', released: micReleased }),
        app, world, hud, bg, share: () => shareCard(98765, rankOf(98765), 3),
        count() { let n = 0, g = 0, m = 0; const w = (c) => { n++; if (c instanceof Graphics)
            g++; if (c.mask)
            m++; c.children.forEach((k) => w(k)); }; w(app.stage); return { n, g, m }; },
    };
    app.start();
    const sp = document.getElementById('splash');
    if (sp) {
        sp.style.opacity = '0';
        setTimeout(() => sp.remove(), 300);
    }
}
boot();
