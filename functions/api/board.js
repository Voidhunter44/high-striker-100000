import { FIRST, SECOND, handleOf } from '../../src/words.ts';

// Anonymous leaderboard on Workers KV. Needs a KV binding named BOARD.
// Keys: "all" and "day:YYYYMMDD", each a JSON array of { p, h, s } sorted high to low.
const KEEP = 50;
const SHOW = 20;
const HEAD = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
};
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...HEAD, ...extra } });
const dayKey = () => 'day4:' + new Date().toISOString().slice(0, 10).replace(/-/g, '');

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 6).map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** best effort limiter on the edge cache, so it costs no KV writes */
async function limited(ip, kind, seconds, max) {
  const cache = caches.default;
  const key = new Request(`https://limit.invalid/${kind}/${ip}`);
  const hit = await cache.match(key);
  const n = hit ? Number(await hit.text()) : 0;
  if (n >= max) return true;
  await cache.put(key, new Response(String(n + 1), { headers: { 'cache-control': `max-age=${seconds}` } }));
  return false;
}

async function load(kv, key) {
  const raw = await kv.get(key);
  if (!raw) return [];
  try { const a = JSON.parse(raw); return Array.isArray(a) ? a : []; } catch { return []; }
}

/** returns { list, changed, rank } */
function place(list, p, h, s) {
  const i = list.findIndex((e) => e.p === p);
  if (i >= 0) {
    if (s <= list[i].s) return { list, changed: false, rank: i + 1 };
    list = list.slice(); list[i] = { p, h, s };
  } else {
    if (list.length >= KEEP && s <= list[list.length - 1].s) return { list, changed: false, rank: 0 };
    list = list.concat([{ p, h, s }]);
  }
  list.sort((a, b) => b.s - a.s);
  list = list.slice(0, KEEP);
  return { list, changed: true, rank: list.findIndex((e) => e.p === p) + 1 };
}

const view = (list) => list.slice(0, SHOW).map((e) => ({ h: e.h, s: e.s }));

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
  const kv = env.BOARD;
  if (!kv) return json({ error: 'no board' }, 503);

  if (request.method === 'GET') {
    const [all, day] = await Promise.all([load(kv, 'all4'), load(kv, dayKey())]);
    return json({ day: view(day), all: view(all), date: dayKey().slice(5) }, 200, { 'cache-control': 'public, max-age=20' });
  }

  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const text = await request.text();
  if (text.length > 400) return json({ error: 'size' }, 413);
  let b;
  try { b = JSON.parse(text); } catch { return json({ error: 'json' }, 400); }
  const ok = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
  if (typeof b.pid !== 'string' || !/^[0-9a-f]{16,32}$/.test(b.pid)) return json({ error: 'pid' }, 400);
  if (!ok(b.a, FIRST.length) || !ok(b.b, SECOND.length) || !Number.isInteger(b.n) || b.n < 10 || b.n > 99) return json({ error: 'handle' }, 400);
  if (!Number.isInteger(b.floors) || b.floors < 1 || b.floors > 100000) return json({ error: 'score' }, 400);
  const ip = request.headers.get('cf-connecting-ip') || 'x';
  if (await limited(ip, 'burst', 20, 1)) return json({ error: 'slow down' }, 429);
  if (await limited(ip, 'day', 86400, 200)) return json({ error: 'enough for today' }, 429);

  const p = await sha(b.pid);
  const h = handleOf(b.a, b.b, b.n);
  const dk = dayKey();
  const [all, day] = await Promise.all([load(kv, 'all4'), load(kv, dk)]);
  const ra = place(all, p, h, b.floors);
  const rd = place(day, p, h, b.floors);
  const writes = [];
  if (ra.changed) writes.push(kv.put('all4', JSON.stringify(ra.list)));
  if (rd.changed) writes.push(kv.put(dk, JSON.stringify(rd.list), { expirationTtl: 3 * 86400 }));
  await Promise.all(writes);
  return json({ rank: ra.rank, dayRank: rd.rank, handle: h, day: view(rd.list), all: view(ra.list) });
}
