import { Application, Container, Culler, Graphics, Rectangle } from 'pixi.js';
import { Mic, makeContext, unlock } from './mic.js';
import { Sound } from './sound.js';
import { BIOMES, MAX_FLOORS, altOf, biomeAt, floorsOf } from './biomes.js';
import { WORLD_H, buildWorld, yOfAlt } from './world.js';
import { dailyBeaten, dailyMark, rankOf, setDailyBeaten, shareCard, touchStreak } from './meta.js';
import { buildCameos } from './cameos.js';
import { VH, VW } from './stage.js';
import { BoardView, hits as hitC } from './board-view.js';
import { buildBoardButton, buildShareButton } from './buttons.js';
import { Hud } from './hud.js';
import { buildPennant } from './pennant.js';
import { drawBackdrop } from './backdrop.js';
import { buildPuck } from './puck.js';
import { addPaperGrain, buildStars } from './grain.js';
import { submit } from './board.js';
// tuning
const CULL_MARGIN = 200; // px of scenery kept alive outside the window
const QUIET_DB = -46; // a loud talk sits near here
const SCREAM_DB = -6; // only a near-clipping scream tops the meter
const SETTLE_SECONDS = 0.8; // first listen, to learn the room before a scream can start
const NO_AMBIENT_DB = -70;
const MAX_AMBIENT_DB = -18;
const HEARD_MARGIN_DB = 6; // how far above the room counts as a scream
const START_LEVEL = 0.2; // meter level that starts a charge
const SUSTAIN_LEVEL = 0.18; // meter level that counts as still screaming
const SUSTAIN_SECONDS = 1.8; // a scream held this long counts fully
const END_QUIET_SECONDS = 0.35; // silence that ends the charge
const MAX_CHARGE_SECONDS = 3.2;
const HANG_SECONDS = 0.7;
const FALL_SECONDS = 1.1;
const MIC_TIMEOUT_MS = 15000;
const BELL_RING_MS = 4500; // let the bell finish ringing before the audio closes
const MAX_FRAME = 0.05; // longest time step, in seconds
const CLIMB_EASE = 7;
const COUNTER_EASE = 12;
const CAMERA_EASE = 8;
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
    const wroot = new Container(); // the scene, scaled on its own so it can fill any window shape
    app.stage.addChild(bg, stars, wroot, root);
    wroot.addChild(world);
    // only draw what is on screen: mark each prop (two levels down) as cullable
    const markCull = (c, depth) => {
        c.children.forEach((k) => {
            k.cullable = true;
            if (depth > 0 && k instanceof Container)
                markCull(k, depth - 1);
        });
    };
    markCull(world, 1);
    const starG = buildStars();
    stars.addChild(starG);
    stars.alpha = 0;
    const [grain, blot] = addPaperGrain(app.stage);
    const puck = buildPuck();
    world.addChild(puck);
    // hud
    const hud = new Hud();
    root.addChild(hud.view);
    const { counter, sub, biomeTxt, prompt, small, plate, best, meterBack } = hud;
    const setText = (big, little = '') => hud.setText(big, little);
    const setSize = (n) => hud.setSize(n);
    const shareBtn = buildShareButton();
    const boardBtn = buildBoardButton();
    const boardOverlay = new BoardView();
    hud.view.addChild(shareBtn, boardBtn);
    hud.addMeter();
    hud.view.addChild(boardOverlay.view);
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
    const lo = QUIET_DB, hi = SCREAM_DB; // dBFS: a loud talk is near the floor, only a near-clipping scream tops it out
    let settleT = 0; // brief first listen: learn the room before the first scream can start
    let ambient = NO_AMBIENT_DB; // slow-moving room level in dB, frozen while you scream
    localStorage.removeItem('hs-cal');
    const heard = () => mic.db > ambient + HEARD_MARGIN_DB;
    let bestFloors = Number(localStorage.getItem('hs-best') || 0);
    const streak = touchStreak();
    const mark = dailyMark();
    const refreshBest = () => {
        const mk = dailyBeaten() ? "TODAY'S MARK BEATEN" : `TODAY\'S MARK ${mark.toLocaleString('en-US')}`;
        best.text =
            (bestFloors ? `BEST ${bestFloors.toLocaleString('en-US')}. ` : '') +
                mk +
                (streak > 1 ? `. DAY ${streak}` : '');
        flag.visible = bestFloors > 0;
        for (const cm of cameos)
            cm.node.visible = bestFloors >= cm.at;
        flag.y = yOfAlt(altOf(bestFloors)) - 120;
    };
    const cameos = buildCameos();
    cameos.forEach((cm) => world.addChild(cm.node));
    // personal best: a little pennant planted on the pole
    const flag = buildPennant();
    world.addChild(flag);
    refreshBest();
    let effort = 0, tAbove = 0, quietT = 0, chargeT = 0;
    let floors = 0, shownFloors = 0, altNow = 0, camAlt = 0, hangT = 0, fallT = 0, fallFrom = 0;
    let level = 0; // 0..1 normalized current loudness
    let shake = 0, lastResult = 0;
    const norm = (db) => Math.max(0, Math.min(1.15, (db - lo) / (hi - lo)));
    const fmt = (n) => Math.round(n).toLocaleString('en-US');
    function toReady() {
        state = 'ready';
        effort = tAbove = quietT = chargeT = 0;
        floors = 0;
        altNow = 0;
        fallT = 0;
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
        const shut = () => {
            if (ctx === c && micReleased) {
                ctx = null;
                snd = null;
            }
            void c.close().catch(() => { });
        };
        clearTimeout(closeTimer);
        if (closeNow)
            shut();
        else
            closeTimer = window.setTimeout(shut, BELL_RING_MS); // let the bell finish ringing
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
    document.addEventListener('visibilitychange', () => {
        if (document.hidden)
            leave();
    });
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
            await Promise.race([
                mic.start(ctx),
                new Promise((_, rej) => setTimeout(() => rej(new Error('mic timeout')), MIC_TIMEOUT_MS)),
            ]);
            micOk = true;
            micReleased = false;
            ambient = NO_AMBIENT_DB;
            settleT = SETTLE_SECONDS;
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
        if (boardOverlay.visible) {
            boardOverlay.press(e);
            return;
        }
        if ((state === 'result' || state === 'start') && e && hitC(boardBtn, e)) {
            void boardOverlay.open();
            return;
        }
        if (state === 'result' &&
            e &&
            shareBtn.visible &&
            (() => {
                const b = shareBtn.getBounds();
                return (e.clientX > b.x - 14 &&
                    e.clientX < b.x + b.width + 14 &&
                    e.clientY > b.y - 14 &&
                    e.clientY < b.y + b.height + 14);
            })()) {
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
    window.addEventListener('keydown', (e) => {
        if (e.code === 'Space') {
            e.preventDefault();
            if (!e.repeat)
                press();
        }
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && ctx)
            void unlock(ctx);
    });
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
    // one step of each part of the frame, in the order the ticker runs them
    function cullOffscreen() {
        Culler.shared.cull(app.stage, new Rectangle(-CULL_MARGIN, -CULL_MARGIN, app.screen.width + 2 * CULL_MARGIN, app.screen.height + 2 * CULL_MARGIN), false);
    }
    function readMic() {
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
    }
    function trackRoomLevel(dt) {
        if (micOk && mic.ready && state !== 'charge' && state !== 'hang' && state !== 'fall') {
            // falls quickly to a quiet room, creeps up to a loud one, never chases a scream
            const d = mic.db;
            if (settleT > 0) {
                settleT -= dt;
                ambient =
                    settleT > 0.5
                        ? Math.min(MAX_AMBIENT_DB, d)
                        : Math.min(MAX_AMBIENT_DB, d < ambient ? d : ambient + Math.min(d - ambient, 20 * dt));
            }
            else
                ambient =
                    d < ambient
                        ? ambient + (d - ambient) * Math.min(1, dt * 3)
                        : Math.min(MAX_AMBIENT_DB, ambient + Math.min(d - ambient, 3 * dt));
        }
    }
    function maybeStartCharge() {
        if (state === 'ready' && settleT <= 0 && level > START_LEVEL && micOk && heard()) {
            state = 'charge';
            chargeT = 0;
            tAbove = 0;
            quietT = 0;
            effort = 0;
            setText('', '');
            snd?.whoosh(3.2, 0.9);
        }
    }
    function stepCharge(dt) {
        if (state === 'charge') {
            chargeT += dt;
            if (level > SUSTAIN_LEVEL && micOk && heard()) {
                tAbove += dt;
                quietT = 0;
            }
            else
                quietT += dt;
            const sustain = Math.min(1, tAbove / SUSTAIN_SECONDS);
            const e = Math.min(1.1, level * 0.72 + level * sustain * 0.28 + (level > 1 ? (level - 1) * 0.4 : 0));
            effort = Math.max(effort, e);
            const target = Math.min(MAX_FLOORS, Math.max(0, floorsOf(Math.min(1, effort)) - 1));
            floors = Math.max(floors, target);
            altNow += (altOf(floors) - altNow) * Math.min(1, dt * CLIMB_EASE);
            snd?.climb(altNow, true);
            const bi = BIOMES.indexOf(biomeAt(floors));
            if (bi !== lastBi) {
                if (bi > lastBi && lastBi >= 0)
                    snd?.chime(bi);
                lastBi = bi;
            }
            if (quietT > END_QUIET_SECONDS || chargeT > MAX_CHARGE_SECONDS) {
                state = 'hang';
                hangT = 0;
            }
        }
    }
    function stepHang(dt) {
        if (state === 'hang') {
            hangT += dt;
            altNow += (altOf(floors) - altNow) * Math.min(1, dt * CLIMB_EASE);
            if (hangT > HANG_SECONDS) {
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
    }
    function stepFall(dt) {
        if (state === 'fall') {
            fallT += dt;
            const k = Math.min(1, fallT / FALL_SECONDS);
            altNow = fallFrom * (1 - k * k);
            if (k >= 1) {
                const f = Math.floor(floors);
                if (f > bestFloors) {
                    bestFloors = f;
                    localStorage.setItem('hs-best', String(f));
                    refreshBest();
                }
                state = 'result';
                let extra = '';
                if (f >= mark && !dailyBeaten()) {
                    setDailyBeaten();
                    refreshBest();
                    extra = "TODAY'S MARK BEATEN. ";
                }
                setText(`${fmt(f)}`, `${extra}${rankOf(f)}. TAP TO TRY AGAIN.`);
                lastResult = f;
                if (micOk)
                    releaseMic(false);
                void submit(f).then((d) => {
                    if (d)
                        boardOverlay.show(d);
                });
                setSize(84);
            }
        }
    }
    function updateHud(dt) {
        // counter
        shownFloors += (floors - shownFloors) * Math.min(1, dt * COUNTER_EASE);
        const live = state === 'charge' || state === 'hang' || state === 'fall' || state === 'result';
        counter.visible = sub.visible = live && state !== 'result';
        const ct = fmt(state === 'fall' ? floorsOf(altNow) : shownFloors);
        if (counter.text !== ct)
            counter.text = ct;
        if (state !== 'result')
            setSize(state === 'start' ? 60 : 56);
        hud.clearBanners(world);
        shareBtn.visible = state === 'result';
        plate.pivot.y = state === 'ready' ? 56 : 0; // lift the plate clear of the meter
        shareBtn.position.set(VW / 2, plate.y + 188);
        boardBtn.visible = (state === 'result' || state === 'start') && !boardOverlay.visible;
        boardBtn.position.set(VW / 2, plate.y + (state === 'result' ? 252 : 162));
        hud.layoutPlate();
        plate.visible = prompt.text !== '' && state !== 'charge' && state !== 'hang' && state !== 'fall';
        hud.drawMeter(level, state === 'ready' || state === 'charge' || state === 'hang');
    }
    function moveCamera(dt) {
        // camera: follow puck altitude, keep it ~62% down the screen
        camAlt += (altNow - camAlt) * Math.min(1, dt * CAMERA_EASE);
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
    }
    let last = performance.now();
    app.ticker.add(() => {
        cullOffscreen();
        const now = performance.now();
        const dt = Math.min(MAX_FRAME, (now - last) / 1000);
        last = now;
        readMic();
        trackRoomLevel(dt);
        maybeStartCharge();
        stepCharge(dt);
        if (state !== 'charge')
            snd?.climb(0, false);
        if (state === 'ready')
            lastBi = -1;
        stepHang(dt);
        stepFall(dt);
        updateHud(dt);
        moveCamera(dt);
        drawBackdrop(bg, stars, camAlt, app.screen.width, app.screen.height);
    });
    // ?demo=<floors> jumps straight to a mid-flight state (used for screenshots)
    const demo = Number(new URLSearchParams(location.search).get('demo'));
    if (demo > 0 && location.hostname === 'localhost') {
        // screenshots only, never on the live site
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
        get state() {
            return state;
        },
        get floors() {
            return floors;
        },
        get micOk() {
            return micOk;
        },
        get level() {
            return level;
        },
        get ambient() {
            return ambient;
        },
        micInfo: () => ({
            tracks: mic.trackStates(),
            ctx: ctx ? ctx.state : lastCtx ? lastCtx.state : 'none',
            released: micReleased,
        }),
        app,
        world,
        hud: hud.view,
        bg,
        share: () => shareCard(98765, rankOf(98765), 3),
        count() {
            let n = 0, g = 0, m = 0;
            const w = (c) => {
                n++;
                if (c instanceof Graphics)
                    g++;
                if (c.mask)
                    m++;
                c.children.forEach((k) => w(k));
            };
            w(app.stage);
            return { n, g, m };
        },
    };
    app.start();
    const sp = document.getElementById('splash');
    if (sp) {
        sp.style.opacity = '0';
        setTimeout(() => sp.remove(), 300);
    }
}
boot();
