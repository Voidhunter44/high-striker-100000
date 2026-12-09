import { Container, Graphics } from 'pixi.js';
import { INK } from './art.js?v=f2989acc';
import { PAL, plain } from './fairground.js?v=f2989acc';
import { pen, wash } from './sketch.js?v=f2989acc';
import { boardOff, fetchBoard, myHandle } from './board.js?v=f2989acc';
import { VH, VW } from './stage.js?v=f2989acc';
// True when a pointer event lands on a container, with a little slack around it.
export function hits(c, e, pad = 14) {
    const b = c.getBounds();
    return (c.visible &&
        e.clientX > b.x - pad &&
        e.clientX < b.x + b.width + pad &&
        e.clientY > b.y - pad &&
        e.clientY < b.y + b.height + pad);
}
// The leaderboard overlay: a dimmed screen with a printed card of the top scores.
export class BoardView {
    constructor() {
        this.view = new Container();
        this.tab = 'day';
        this.data = null;
        this.status = 'load';
        this.tabButtons = [];
        this.view.visible = false;
    }
    get visible() {
        return this.view.visible;
    }
    draw() {
        this.view.removeChildren().forEach((c) => c.destroy({ children: true }));
        const dim = new Graphics();
        dim.rect(-VW, -VH, VW * 3, VH * 3).fill({ color: 0x1a1020, alpha: 0.82 });
        this.view.addChild(dim);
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
        this.tabButtons.length = 0;
        ['day', 'all'].forEach((k, i) => {
            const t = new Container();
            t.position.set(i ? 130 : -130, -330);
            const on = this.tab === k;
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
            this.tabButtons.push(t);
        });
        const rows = this.data ? this.data[this.tab].slice(0, 10) : [];
        if (this.status !== 'ok' || !rows.length) {
            card.addChild(Object.assign(plain(this.status === 'load'
                ? 'LISTENING...'
                : this.status === 'off'
                    ? 'PRACTICE BUILD. SCORES STAY ON THIS DEVICE.'
                    : this.status === 'fail'
                        ? "CAN'T REACH THE BOARD."
                        : 'NO SCORES YET.', 28, PAL.navy, 'Rye', 440, 0xfff3d6, 0), { y: 0 }));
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
        this.view.addChild(card);
        this.view.card = card;
    }
    async open() {
        this.view.visible = true;
        this.data = null;
        if (boardOff()) {
            this.status = 'off';
            this.draw();
            return;
        }
        this.status = 'load';
        this.draw();
        const d = await fetchBoard();
        if (!this.view.visible)
            return;
        this.data = d;
        this.status = d ? 'ok' : 'fail';
        this.draw();
    }
    // A score list that came back after a submit.
    show(d) {
        this.data = d;
        this.status = 'ok';
        if (this.view.visible)
            this.draw();
    }
    // Handles a tap while the overlay is open: switches tab, ignores taps on the card, closes otherwise.
    press(e) {
        if (e) {
            const hit = this.tabButtons.find((t) => hits(t, e));
            if (hit) {
                this.tab = hit.k;
                this.draw();
                return;
            }
            const cb = this.view.card.getBounds();
            if (e.clientX > cb.x && e.clientX < cb.x + cb.width && e.clientY > cb.y && e.clientY < cb.y + cb.height)
                return;
        }
        this.view.visible = false;
    }
}
