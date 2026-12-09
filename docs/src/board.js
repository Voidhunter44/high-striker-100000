import { handleOf, FIRST, SECOND } from './words.js?v=f2989acc';
const LIVE = 'https://high-striker-100000.pages.dev';
const LIVE_HOST = 'high-striker-100000.pages.dev';
const base = () => (/pages\.dev$|^localhost$|^127\./.test(location.hostname) ? '' : LIVE);
// Branch previews on *.pages.dev share this project's production KV binding, so a
// preview must never read or write the live board. There it is local-only: the
// overlay says so and no request to /api/board leaves the page.
export const boardOff = () => /(^|\.)pages\.dev$/.test(location.hostname) && location.hostname !== LIVE_HOST;
const rnd = (n) => Math.floor(Math.random() * n);
function ident() {
    try {
        let pid = localStorage.getItem('hs-pid') || '';
        if (!/^[0-9a-f]{16,32}$/.test(pid)) {
            pid = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => x.toString(16).padStart(2, '0')).join('');
            localStorage.setItem('hs-pid', pid);
        }
        let id = JSON.parse(localStorage.getItem('hs-handle') || 'null');
        if (!id || !(id.a >= 0 && id.a < FIRST.length && id.b >= 0 && id.b < SECOND.length)) {
            id = { a: rnd(FIRST.length), b: rnd(SECOND.length), n: 10 + rnd(90) };
            localStorage.setItem('hs-handle', JSON.stringify(id));
        }
        return { pid, ...id };
    }
    catch {
        return null;
    }
}
export const myHandle = () => {
    const i = ident();
    return i ? handleOf(i.a, i.b, i.n) : '';
};
export async function fetchBoard() {
    if (boardOff())
        return null;
    try {
        const r = await fetch(base() + '/api/board', { cache: 'no-store' });
        if (!r.ok)
            return null;
        const j = await r.json();
        return { day: j.day || [], all: j.all || [] };
    }
    catch {
        return null;
    }
}
// Sends only when the score beats what this device already sent.
export async function submit(floors) {
    if (boardOff())
        return null;
    try {
        const i = ident();
        if (!i || floors < 1)
            return null;
        const sent = Number(localStorage.getItem('hs-sent') || 0);
        if (floors <= sent)
            return null;
        const r = await fetch(base() + '/api/board', {
            method: 'POST',
            headers: { 'content-type': 'text/plain' },
            body: JSON.stringify({ pid: i.pid, a: i.a, b: i.b, n: i.n, floors: Math.floor(floors) }),
        });
        if (!r.ok)
            return null;
        localStorage.setItem('hs-sent', String(Math.floor(floors)));
        const j = await r.json();
        return { day: j.day || [], all: j.all || [] };
    }
    catch {
        return null;
    }
}
