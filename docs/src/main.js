var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: !0, configurable: !0, writable: !0, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key != "symbol" ? key + "" : key, value);

// src/main.ts
import { Application, Container as Container14, Culler, Graphics as Graphics9, Rectangle } from "pixi.js";

// src/mic.ts
function makeContext() {
  let w = window, Ctor = w.AudioContext || w.webkitAudioContext;
  return new Ctor({ latencyHint: "interactive" });
}
async function unlock(ctx) {
  if (ctx.state !== "running")
    try {
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 700))]);
    } catch {
    }
  try {
    let b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource();
    s.buffer = b, s.connect(ctx.destination), s.start(0);
  } catch {
  }
}
async function getStream() {
  let md = navigator.mediaDevices, legacy = navigator, raw = {
    audio: { echoCancellation: !1, noiseSuppression: !1, autoGainControl: !1 }
  };
  if (md && md.getUserMedia)
    try {
      return await md.getUserMedia(raw);
    } catch (e) {
      let name = e?.name;
      if (name === "NotAllowedError" || name === "SecurityError") throw e;
      return await md.getUserMedia({ audio: !0 });
    }
  let old = legacy.webkitGetUserMedia || legacy.mozGetUserMedia;
  if (old) return new Promise((ok, no) => old.call(navigator, { audio: !0 }, ok, no));
  throw new Error("NO_MIC_API");
}
var Mic = class {
  constructor() {
    __publicField(this, "ctx");
    __publicField(this, "analyser");
    __publicField(this, "f32", null);
    __publicField(this, "u8");
    __publicField(this, "ready", !1);
    // smoothed level in dBFS, about -90 (silence) to 0 (clipping)
    __publicField(this, "db", -90);
    __publicField(this, "stream", null);
    __publicField(this, "src", null);
  }
  async start(ctx) {
    this.ctx = ctx, this.stream = await getStream();
    let src = this.src = ctx.createMediaStreamSource(this.stream);
    this.analyser = ctx.createAnalyser(), this.analyser.fftSize = 1024, this.analyser.smoothingTimeConstant = 0, typeof this.analyser.getFloatTimeDomainData == "function" && (this.f32 = new Float32Array(this.analyser.fftSize)), this.u8 = new Uint8Array(this.analyser.fftSize), src.connect(this.analyser), this.ready = !0, this.stream.getAudioTracks().forEach(
      (t) => t.addEventListener("ended", () => {
        this.ready = !1;
      })
    );
  }
  // Let go of the microphone: stop every track so the browser's mic light goes out.
  stop() {
    this.ready = !1, this.db = -90;
    try {
      this.src?.disconnect();
    } catch {
    }
    this.src = null, this.stream?.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
      }
    });
  }
  // state of the tracks of the last stream
  trackStates() {
    return this.stream ? this.stream.getAudioTracks().map((t) => t.readyState) : [];
  }
  // call once per frame
  sample() {
    if (!this.ready) return this.db;
    let sum = 0;
    if (this.f32) {
      this.analyser.getFloatTimeDomainData(this.f32);
      for (let i = 0; i < this.f32.length; i++) sum += this.f32[i] * this.f32[i];
      sum /= this.f32.length;
    } else {
      this.analyser.getByteTimeDomainData(this.u8);
      for (let i = 0; i < this.u8.length; i++) {
        let v = (this.u8[i] - 128) / 128;
        sum += v * v;
      }
      sum /= this.u8.length;
    }
    let db = 10 * Math.log10(Math.max(sum, 1e-10));
    return this.db = db > this.db ? this.db + (db - this.db) * 0.6 : this.db + (db - this.db) * 0.15, this.db;
  }
};

// src/sound.ts
var Sound = class {
  constructor(ctx) {
    this.ctx = ctx;
    __publicField(this, "verb", null);
    __publicField(this, "climbO", null);
    __publicField(this, "climbO2", null);
    __publicField(this, "climbG", null);
  }
  tone(freq, t0, dur, gain, type = "sine", detune = 0) {
    let o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type, o.frequency.value = freq, o.detune.value = detune, g.gain.setValueAtTime(1e-4, t0), g.gain.exponentialRampToValueAtTime(gain, t0 + 5e-3), g.gain.exponentialRampToValueAtTime(1e-4, t0 + dur), o.connect(g).connect(this.ctx.destination), o.start(t0), o.stop(t0 + dur + 0.05);
  }
  // a small room tail, built once from decaying noise, so the bell is not bone dry
  room() {
    if (this.verb) return this.verb;
    let sr = this.ctx.sampleRate, len = Math.floor(sr * 1.1), ir = this.ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      let d = ir.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    let v = this.ctx.createConvolver();
    return v.buffer = ir, v.connect(this.ctx.destination), this.verb = v;
  }
  // One strike of a brass bell: a click, then inharmonic partials that each die at their own pace.
  // Pitch, strength and decay shift a little on every hit, so no two ring the same.
  strike(t, f0, vel) {
    let R = (a, b) => a + Math.random() * (b - a), out = this.ctx.createGain();
    out.gain.value = 0.3 * vel, out.connect(this.ctx.destination);
    let wet = this.ctx.createGain();
    wet.gain.value = 0.28, out.connect(wet).connect(this.room());
    let parts = [
      [0.5, 0.35, 3.2],
      [1, 1, 2.6],
      [1.19, 0.55, 2.1],
      [1.5, 0.3, 1.6],
      [2, 0.5, 1.5],
      [2.53, 0.28, 1],
      [3.01, 0.22, 0.8],
      [4.16, 0.16, 0.5],
      [5.43, 0.12, 0.34],
      [6.8, 0.07, 0.22]
    ];
    for (let [r, lv, ring] of parts)
      for (let mis of [0, R(1.5, 4.5)]) {
        let o = this.ctx.createOscillator();
        o.type = "sine", o.frequency.value = f0 * r * R(0.997, 1.003), o.detune.value = mis;
        let g = this.ctx.createGain(), peak = lv * R(0.7, 1.15) * (mis ? 0.6 : 1) * 0.5, dur = ring * R(0.85, 1.15);
        g.gain.setValueAtTime(1e-4, t), g.gain.linearRampToValueAtTime(peak, t + 2e-3), g.gain.exponentialRampToValueAtTime(1e-4, t + dur), o.connect(g).connect(out), o.start(t), o.stop(t + dur + 0.05);
      }
    let n = Math.floor(this.ctx.sampleRate * 0.03), nb = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    let src = this.ctx.createBufferSource();
    src.buffer = nb;
    let bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass", bp.frequency.value = R(2400, 3600), bp.Q.value = 0.9;
    let ng = this.ctx.createGain();
    ng.gain.value = 0.9 * vel, src.connect(bp).connect(ng).connect(out), src.start(t);
  }
  // Carnival bell. More layers means more strikes, ringing over each other.
  bell(layers = 0) {
    let t = this.ctx.currentTime, f0 = 784 * Math.pow(2, (Math.random() - 0.5) * 0.04), hits2 = layers > 3 ? 4 : 1, at = 0;
    for (let h = 0; h < hits2; h++)
      this.strike(t + at, f0 * (h % 2 ? 1.003 : 1), 1 - h * 0.16), at += 0.28 + Math.random() * 0.22;
  }
  // rising whoosh while the puck flies
  whoosh(dur, intensity) {
    let t = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * dur), nb = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    let src = this.ctx.createBufferSource();
    src.buffer = nb;
    let f = this.ctx.createBiquadFilter();
    f.type = "bandpass", f.Q.value = 2, f.frequency.setValueAtTime(300, t), f.frequency.exponentialRampToValueAtTime(300 + 4e3 * intensity, t + dur);
    let g = this.ctx.createGain();
    g.gain.setValueAtTime(1e-4, t), g.gain.exponentialRampToValueAtTime(0.5 * intensity + 0.05, t + dur * 0.8), g.gain.exponentialRampToValueAtTime(1e-4, t + dur), src.connect(f).connect(g).connect(this.ctx.destination), src.start(t);
  }
  // sad trombone-ish drop when the puck falls short
  fall() {
    let t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = "sawtooth", o.frequency.setValueAtTime(330, t), o.frequency.exponentialRampToValueAtTime(70, t + 0.9), g.gain.setValueAtTime(1e-4, t), g.gain.exponentialRampToValueAtTime(0.18, t + 0.05), g.gain.exponentialRampToValueAtTime(1e-4, t + 0.95);
    let lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass", lp.frequency.value = 900, o.connect(lp).connect(g).connect(this.ctx.destination), o.start(t), o.stop(t + 1);
  }
  tick() {
    this.tone(1500, this.ctx.currentTime, 0.05, 0.08, "square");
  }
  // a wobbly sideshow-whistle that follows the puck up the tower
  climb(alt, on) {
    let t = this.ctx.currentTime;
    if (on && !this.climbO) {
      let g = this.ctx.createGain();
      g.gain.value = 1e-4;
      let lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass", lp.frequency.value = 2400;
      let o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
      o.type = "triangle", o2.type = "sine";
      let lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
      lfo.frequency.value = 5.3, lg.gain.value = 14, lfo.connect(lg), lg.connect(o.detune), lg.connect(o2.detune), lfo.start(), o.connect(lp), o2.connect(lp), lp.connect(g).connect(this.ctx.destination), o.start(), o2.start(), this.climbO = o, this.climbO2 = o2, this.climbG = g;
    }
    if (!(!this.climbO || !this.climbG))
      if (on) {
        let f = 180 * Math.pow(2, alt * 5);
        this.climbO.frequency.setTargetAtTime(f, t, 0.05), this.climbO2.frequency.setTargetAtTime(f * 1.5, t, 0.05), this.climbG.gain.setTargetAtTime(0.09 * (1 - alt * 0.7), t, 0.04);
      } else {
        this.climbG.gain.setTargetAtTime(1e-4, t, 0.06);
        let o = this.climbO, o2 = this.climbO2;
        this.climbO = this.climbO2 = null, this.climbG = null, o.stop(t + 0.4), o2.stop(t + 0.4);
      }
  }
  // small tin ding when the puck crosses into a new biome
  chime(i) {
    let t = this.ctx.currentTime, f = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12);
    this.tone(f, t, 0.9, 0.12, "triangle"), this.tone(f * 2.76, t, 0.35, 0.04, "sine");
  }
};

// src/biomes.ts
var altOf = (floors) => Math.log10(1 + floors) / Math.log10(100001), floorsOf = (alt) => Math.pow(100001, alt) - 1, BIOMES = [
  { name: "THE FAIRGROUND", from: 0, sky: 15914658, low: 15317107 },
  { name: "ROOFTOPS", from: 30, sky: 16173492, low: 15772047 },
  { name: "CLOUD DECK", from: 300, sky: 13624306, low: 16245742 },
  { name: "JET STREAM", from: 3e3, sky: 7315160, low: 12047086 },
  { name: "LOW ORBIT", from: 1e4, sky: 1182522, low: 2890611 },
  { name: "THE MOON", from: 4e4, sky: 460314, low: 1380911 },
  { name: "DEEP SPACE", from: 7e4, sky: 131588, low: 723730 },
  { name: "BEYOND", from: 1e5, sky: 1381653, low: 1381653 }
];
function biomeAt(floors) {
  let b = BIOMES[0];
  for (let x of BIOMES) floors >= x.from && (b = x);
  return b;
}
var lerpColor = (a, b, t) => {
  let ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255, br = b >> 16 & 255, bg = b >> 8 & 255, bb = b & 255;
  return ar + (br - ar) * t << 16 | ag + (bg - ag) * t << 8 | ab + (bb - ab) * t | 0;
};
function skyAt(alt) {
  let fl = floorsOf(alt), i = 0;
  for (let k = 0; k < BIOMES.length; k++) fl >= BIOMES[k].from && (i = k);
  let a = BIOMES[i], b = BIOMES[Math.min(i + 1, BIOMES.length - 1)], span = altOf(b.from) - altOf(a.from) || 1, t = Math.min(1, Math.max(0, (alt - altOf(a.from)) / span)), ease = t * t * (3 - 2 * t), tt = i === BIOMES.length - 1 ? 0 : ease;
  return { top: lerpColor(a.sky, b.sky, tt), bottom: lerpColor(a.low, b.low, tt) };
}

// src/world.ts
import { Container as Container6 } from "pixi.js";

// src/art.ts
import { Container, Graphics } from "pixi.js";
var INK = 2824726;
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = s + 1831565813 >>> 0;
    let t = s;
    return t = Math.imul(t ^ t >>> 15, t | 1), t ^= t + Math.imul(t ^ t >>> 7, t | 61), ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function wobble(pts, amp, r, seg = 26, closed = !0) {
  let out = [], n = pts.length / 2, last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    let x0 = pts[i * 2], y0 = pts[i * 2 + 1], x1 = pts[(i + 1) % n * 2], y1 = pts[(i + 1) % n * 2 + 1], len = Math.hypot(x1 - x0, y1 - y0), k = Math.max(1, Math.round(len / seg));
    for (let j = 0; j < k; j++) {
      let t = j / k, edge = j === 0 ? 0.35 : 1;
      out.push(x0 + (x1 - x0) * t + (r() - 0.5) * amp * edge, y0 + (y1 - y0) * t + (r() - 0.5) * amp * edge);
    }
  }
  return closed || out.push(pts[(n - 1) * 2], pts[(n - 1) * 2 + 1]), out;
}
function ellipsePts(cx, cy, rx, ry, n = 22) {
  let p = [];
  for (let i = 0; i < n; i++) {
    let a = i / n * Math.PI * 2;
    p.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return p;
}
function rectPts(x, y, w, h) {
  return [x, y, x + w, y, x + w, y + h, x, y + h];
}
var uid = 1;
function shape(parent, pts, fill, o = {}) {
  let r = rng((o.seed ?? 0) + uid++ * 7919), amp = o.amp ?? 3, w = o.w ?? 5, ang = r() * Math.PI * 2, mag = o.off ?? 2 + r() * 4, ox = Math.cos(ang) * mag, oy = Math.sin(ang) * mag, j = wobble(pts, amp, r), c = new Container(), fillG = new Graphics();
  fillG.poly(j.map((v, i) => v + (i % 2 ? oy : ox))).fill(fill), c.addChild(fillG);
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  for (let i = 0; i < j.length; i += 2)
    minX = Math.min(minX, j[i]), maxX = Math.max(maxX, j[i]), minY = Math.min(minY, j[i + 1]), maxY = Math.max(maxY, j[i + 1]);
  if (o.shade !== void 0 || o.light !== void 0) {
    let m = new Graphics();
    m.poly(j).fill(16777215), c.addChild(m);
    let tex = new Graphics();
    if (o.shade !== void 0) {
      let slope = 0.35 + r() * 1.1, span = maxX - minX + (maxY - minY), gap = Math.max(7, Math.min(13, (maxX - minX) / 14));
      for (let d = 0; d < span; d += gap) {
        let x0 = minX + d, y0 = maxY;
        tex.moveTo(x0 + (r() - 0.5) * 2, y0).lineTo(x0 - (maxY - minY) * slope, y0 - (maxY - minY) * 0.9);
      }
      tex.stroke({ width: 2.2, color: o.shade, alpha: 0.5 });
      let sb = new Graphics();
      sb.poly(j).fill({ color: o.shade, alpha: 0.18 }), sb.position.set(-(maxX - minX) * 0.06, -(maxY - minY) * 0.06), new Container().addChild(sb), tex.alpha = 1;
    }
    if (o.light !== void 0) {
      let lg = new Graphics();
      lg.poly(j.map((v, i) => (i % 2 ? minY + (v - minY) * 0.5 : minX + (v - minX) * 0.55) - 2)).fill({
        color: o.light,
        alpha: 0.5
      }), tex.addChild(lg);
    }
    c.addChild(tex), tex.mask = m;
  }
  if (!o.noInk) {
    let ink = new Graphics(), n = j.length / 2, closedPath = o.closed ?? !0, step = 4, ph = r() * 6;
    for (let i = 0; i < n - (closedPath ? 0 : 1); i += step) {
      ph += 0.9;
      let ww = w * (0.55 + 0.75 * (0.5 + 0.5 * Math.sin(ph)) + (r() - 0.5) * 0.2);
      ink.moveTo(j[i * 2], j[i * 2 + 1]);
      for (let k = 1; k <= step + 1; k++) {
        let q = (i + k) % n;
        if (!closedPath && i + k >= n) break;
        ink.lineTo(j[q * 2], j[q * 2 + 1]);
      }
      ink.stroke({ width: ww, color: o.ink ?? INK, join: "round", cap: "round" });
    }
    c.addChild(ink);
    let ink2 = new Graphics();
    ink2.poly(wobble(pts, amp * 1.2, r), o.closed ?? !0).stroke({ width: Math.max(1.5, w * 0.35), color: o.ink ?? INK, alpha: 0.5, join: "round" }), c.addChild(ink2);
  }
  return parent.addChild(c), c;
}
function line(parent, x0, y0, x1, y1, w = 4, color = INK, seed = 1) {
  let g = new Graphics(), r = rng(seed + uid++), p = wobble([x0, y0, x1, y1], 2.2, r, 30, !1);
  return g.poly(p, !1).stroke({ width: w, color, cap: "round", join: "round" }), parent.addChild(g), g;
}
function dots(parent, x, y, w, h, color, gap, alpha = 0.35, seed = 5) {
  let g = new Graphics(), r = rng(seed);
  for (let yy = y; yy < y + h; yy += gap)
    for (let xx = x + ((yy - y) / gap % 2 ? gap / 2 : 0); xx < x + w; xx += gap)
      g.circle(xx + (r() - 0.5), yy + (r() - 0.5), 1.4 + r() * 1.4);
  return g.fill({ color, alpha }), parent.addChild(g), g;
}

// src/fairground.ts
import { Container as Container4, Graphics as Graphics3, Text } from "pixi.js";

// src/folk.ts
import { Container as Container3 } from "pixi.js";

// src/sketch.ts
import { Graphics as Graphics2 } from "pixi.js";
function smooth(p, per = 6) {
  let n = p.length / 2;
  if (n < 3) return p.slice();
  let out = [], g = (i, k) => p[Math.max(0, Math.min(n - 1, i)) * 2 + k];
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < per; j++) {
      let t = j / per, t2 = t * t, t3 = t2 * t;
      for (let k = 0; k < 2; k++) {
        let p0 = g(i - 1, k), p1 = g(i, k), p2 = g(i + 1, k), p3 = g(i + 2, k);
        out.push(
          0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
        );
      }
    }
  return out.push(p[(n - 1) * 2], p[(n - 1) * 2 + 1]), out;
}
function pen(parent, stroke, w, seed, color = INK, opts = {}) {
  let r = rng(seed * 31 + 7), shake = opts.shake ?? 0.9, pts = smooth(stroke), n = pts.length / 2;
  if (n > 3) {
    let dx = pts[n * 2 - 2] - pts[n * 2 - 6], dy = pts[n * 2 - 1] - pts[n * 2 - 5], l = Math.hypot(dx, dy) || 1, o = (opts.over ?? 2.5) * (0.4 + r());
    pts.push(pts[n * 2 - 2] + dx / l * o, pts[n * 2 - 1] + dy / l * o);
  }
  let m = pts.length / 2, g = new Graphics2(), ph = r() * 6;
  for (let i = 0; i < m - 1; i++) {
    let t = i / (m - 1), press = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.55 + 0.45, ww = w * (0.55 + 0.7 * press) * (0.88 + 0.24 * Math.sin(ph + i * 0.35)), jx = (r() - 0.5) * shake, jy = (r() - 0.5) * shake;
    g.moveTo(pts[i * 2] + jx, pts[i * 2 + 1] + jy).lineTo(pts[i * 2 + 2] + jx, pts[i * 2 + 3] + jy), g.stroke({ width: ww, color, cap: "round", join: "round" });
  }
  return parent.addChild(g), g;
}
function wash(parent, poly, color, seed, off = 3) {
  let r = rng(seed * 17 + 3), a = r() * Math.PI * 2, dx = Math.cos(a) * off * (0.6 + r() * 0.8), dy = Math.sin(a) * off * (0.6 + r() * 0.8), g = new Graphics2();
  return g.poly(poly.map((v, i) => v + (i % 2 ? dy : dx))).fill(color), parent.addChild(g), g;
}
function blob(cx, cy, rx, ry, seed, n = 12) {
  let r = rng(seed), p = [];
  for (let i = 0; i < n; i++) {
    let a = i / n * Math.PI * 2, k = 0.92 + r() * 0.16;
    p.push(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k);
  }
  return p;
}
function loop(parent, poly, w, seed, color = INK) {
  let n = poly.length / 2, r = rng(seed), s = Math.floor(r() * n), pts = [];
  for (let i = 0; i <= n + 1; i++) {
    let k = (s + i) % n;
    pts.push(poly[k * 2] + (r() - 0.5) * 1.5, poly[k * 2 + 1] + (r() - 0.5) * 1.5);
  }
  return pen(parent, pts, w, seed, color);
}

// src/folk.ts
function drawFolk(f) {
  let c = new Container3(), s = f.seed, r = rng(s), j = () => (r() - 0.5) * 2.2, W = 3.2, face = (hx, hy, k, mouth, stache = !1) => {
    let dots2 = new Container3();
    pen(dots2, [hx - 4 * k + j(), hy - 1, hx - 4 * k + 0.5, hy - 0.4], 2.6, s + 1), pen(dots2, [hx + 4 * k + j(), hy - 1, hx + 4 * k + 0.5, hy - 0.4], 2.6, s + 2), mouth === "o" && pen(dots2, [hx - 1.5, hy + 5, hx, hy + 7, hx + 1.5, hy + 5.5, hx - 1, hy + 4.6], 1.8, s + 3), mouth === "flat" && pen(dots2, [hx - 3, hy + 5.5, hx + 3, hy + 5], 1.8, s + 3), mouth === "grin" && pen(dots2, [hx - 4, hy + 4, hx - 1, hy + 7, hx + 3, hy + 6.5, hx + 5, hy + 3.5], 1.8, s + 3), stache && pen(
      dots2,
      [hx - 6, hy + 4, hx - 2, hy + 2.6, hx, hy + 4, hx + 2, hy + 2.6, hx + 6, hy + 4.4],
      2.6,
      s + 4
    ), c.addChild(dots2);
  };
  if (f.kind === 0) {
    wash(c, [-15, 0, -17, -30, -12, -57, -3, -63, 7, -62, 14, -56, 18, -31, 15, 0], f.shirt, s), pen(c, [-15, 0, -17, -28, -13, -56, -4, -63, 7, -62, 14, -56, 18, -31, 15, 0], W, s + 5), pen(c, [-3, -62, 1, -34, 3, -62], 2, s + 6), pen(c, [-6, 0, -6, -16], 2.6, s + 7), pen(c, [7, 0, 8, -15], 2.6, s + 8);
    let hd = blob(1, -76, 11, 12, s + 9);
    wash(c, hd, f.skin, s + 1), loop(c, hd, W - 0.4, s + 10), face(1, -77, 1, "flat", !0), wash(c, [-13, -83, 15, -84, 11, -96, 2, -100, -8, -96], f.hat, s + 2), pen(c, [-15, -83, -9, -97, 1, -101, 10, -96, 14, -84], W, s + 11), pen(c, [-17, -83, 0, -85, 18, -84], W, s + 12);
  } else if (f.kind === 1) {
    wash(c, [-8, -58, -24, 0, 26, 0, 9, -58], f.shirt, s), pen(c, [-8, -58, -17, -30, -25, 0, 0, 2, 26, -1, 17, -30, 9, -58], W, s + 5), pen(c, [-12, -22, -2, -18, 12, -22], 1.8, s + 6), pen(c, [-9, -57, -12, -46, -10, -40], 2.2, s + 7);
    let hd = blob(0, -72, 10, 11, s + 9);
    wash(c, hd, f.skin, s + 1), loop(c, hd, W - 0.4, s + 10), face(0, -73, 0.9, "grin"), wash(c, [-13, -73, -9, -86, 0, -91, 10, -86, 14, -72, 8, -80, -6, -80], f.hat, s + 2), pen(c, [-13, -72, -10, -86, 0, -92, 10, -86, 14, -71], W, s + 11), pen(c, [-12, -72, -8, -62, 0, -58], 1.8, s + 12);
  } else if (f.kind === 2) {
    wash(c, [-9, 0, -10, -22, -6, -34, 6, -34, 10, -22, 9, 0], f.shirt, s), pen(c, [-9, 0, -11, -22, -6, -34, 6, -34, 11, -22, 9, 0], W, s + 5), pen(c, [-7, -32, -17, -42, -20, -50], 2.8, s + 6), pen(c, [7, -32, 17, -44, 19, -53], 2.8, s + 7);
    let hd = blob(0, -48, 13, 13.5, s + 9);
    wash(c, hd, f.skin, s + 1), loop(c, hd, W - 0.4, s + 10), face(0, -49, 1.2, "o"), pen(c, [-4, -60, 0, -66, 5, -61], 2.6, s + 11);
  } else if (f.kind === 3) {
    wash(c, [-22, 0, -26, -28, -18, -54, 0, -60, 18, -54, 27, -26, 22, 0], f.shirt, s), pen(c, [-22, 0, -27, -28, -19, -54, 0, -61, 18, -55, 28, -26, 23, 0], W, s + 5);
    for (let y of [-40, -29, -19]) pen(c, [0, y, 1, y + 3], 3, s + y);
    pen(c, [-9, 0, -9, -13], 2.6, s + 7), pen(c, [10, 0, 11, -14], 2.6, s + 8);
    let hd = blob(-1, -72, 11, 11.5, s + 9);
    wash(c, hd, f.skin, s + 1), loop(c, hd, W - 0.4, s + 10), face(-1, -73, 1, "grin", !0), wash(c, [-9, -82, 9, -82, 8, -106, -8, -106], f.hat, s + 2), pen(c, [-9, -82, -8, -106, 8, -107, 9, -82], W, s + 11), pen(c, [-15, -82, 0, -84, 16, -82], W, s + 12);
  } else {
    wash(c, [-9, 0, -10, -36, -7, -66, 7, -66, 10, -36, 9, 0], f.shirt, s), pen(c, [-9, 0, -10, -36, -7, -66, 7, -66, 11, -36, 9, 0], W, s + 5), pen(c, [7, -62, 19, -78, 24, -98], 3, s + 6), pen(c, [24, -98, 26, -103], 3.4, s + 7);
    let hd = blob(-1, -78, 9.5, 12, s + 9);
    wash(c, hd, f.skin, s + 1), loop(c, hd, W - 0.4, s + 10), face(-1, -79, 0.9, "o"), pen(c, [-9, -87, -4, -94, 4, -92, 8, -86], 2.6, s + 11), pen(c, [-5, 0, -5, -18], 2.6, s + 12), pen(c, [6, 0, 7, -17], 2.6, s + 13);
  }
  return c;
}

// src/fairground.ts
var PAL = {
  cream: 15983551,
  cream2: 15126428,
  red: 12075311,
  red2: 9318180,
  mustard: 14919471,
  teal: 3112826,
  navy: 2373214,
  grass: 8359754,
  grass2: 6649402,
  dirt: 12159576,
  dirt2: 9726530,
  wood: 9067062,
  wood2: 7029286,
  brass: 14263361,
  hillA: 14199179,
  hillB: 12947320,
  hillC: 11369066
};
function oneText(txt, size, fill, font, stroke, sw, wrap) {
  return new Text({
    text: txt,
    style: {
      fontFamily: `"${font}", Georgia, serif`,
      fontSize: size,
      fill,
      stroke: sw ? { color: stroke, width: sw, join: "round" } : void 0,
      align: "center",
      wordWrap: wrap > 0,
      wordWrapWidth: wrap,
      letterSpacing: 1,
      lineHeight: size * 1.1
    }
  });
}
function plain(txt, size, fill, font = "Rye", wrap = 0, stroke = INK, sw = 0) {
  let t = oneText(txt, size, fill, font, stroke, sw, wrap);
  return t.anchor.set(0.5), t;
}
function title(txt, size, fill, _font = "Rye", stroke = INK, sw = 0, wrap = 0) {
  if (!txt || wrap > 0) {
    let t = oneText(txt, size, fill, "Rye", stroke, sw, wrap);
    return t.anchor.set(0.5), t;
  }
  let h = 7;
  for (let i = 0; i < txt.length; i++) h = h * 31 + txt.charCodeAt(i) + size >>> 0;
  let r = rng(h), c = new Container4(), x = 0, glyphs = [];
  for (let ch of txt) {
    let t = oneText(ch, size, fill, "Rye", stroke, sw, 0);
    t.anchor.set(0, 0.5);
    let sx = 0.88 + r() * 0.26, sy = 0.9 + r() * 0.2;
    t.scale.set(sx, sy), t.rotation = (r() - 0.5) * 0.11, t.alpha = 0.9 + r() * 0.1, t.position.set(x, (r() - 0.5) * size * 0.12), x += (ch === " " ? size * 0.34 : t.width) + (r() - 0.45) * size * 0.07, glyphs.push(t), c.addChild(t);
  }
  return glyphs.forEach((g) => g.x -= x / 2), c;
}
function tent(c, x, w, h, a, b, seed) {
  let g = new Container4(), r = rng(seed), bodyH = h * 0.5, cuts = (n2) => {
    let ws = Array.from({ length: n2 }, () => 0.6 + r() * 0.9), sum = ws.reduce((p, q) => p + q, 0), acc = 0;
    return ws.map((q) => {
      let o = acc;
      return acc += q / sum, [o, acc];
    });
  }, n = 6;
  cuts(n).forEach(([u0, u1], i) => {
    let col = i === 3 ? PAL.cream2 : i % 2 ? a : PAL.cream, top = -bodyH - r() * 4;
    shape(
      g,
      [-w / 2 + w * u0, top, -w / 2 + w * u1, top, -w / 2 + w * u1 + (r() - 0.5) * 3, 0, -w / 2 + w * u0, 0],
      col,
      { seed: seed + i, amp: 2 + r() * 1.5, w: 2.6 + r() * 1.8, shade: INK }
    );
  });
  let dx = (r() - 0.3) * w * 0.12;
  shape(
    g,
    [
      dx - w * 0.1,
      0,
      dx - w * 0.09,
      -bodyH * 0.62,
      dx + 2,
      -bodyH * 0.8,
      dx + w * 0.11,
      -bodyH * 0.6,
      dx + w * 0.1,
      0
    ],
    PAL.navy,
    { seed: seed + 20, amp: 2, w: 4 }
  );
  let apex = (r() - 0.5) * 10;
  cuts(n).forEach(([u0, u1], i) => {
    let x0 = -w / 2 - 12 + (w + 24) * u0, x1 = -w / 2 - 12 + (w + 24) * u1;
    shape(g, [x0, -bodyH, x1, -bodyH, apex, -h], i % 2 ? PAL.cream2 : b, {
      seed: seed + 40 + i,
      amp: 1.6 + r() * 2,
      w: 2.4 + r() * 2,
      shade: INK
    });
  }), cuts(8).forEach(([u0, u1], i) => {
    let x0 = -w / 2 - 12 + (w + 24) * u0, sw = (w + 24) * (u1 - u0), dep = 14 + r() * 18, pts = [x0, -bodyH];
    for (let k = 0; k <= 8; k++) {
      let a2 = k / 8 * Math.PI;
      pts.push(x0 + sw / 2 - Math.cos(a2) * (sw / 2), -bodyH + Math.sin(a2) * dep);
    }
    pts.push(x0 + sw, -bodyH), shape(g, pts, i === 5 ? PAL.teal : r() > 0.5 ? PAL.mustard : PAL.red, {
      seed: seed + 60 + i,
      amp: 1.2,
      w: 2.4 + r() * 1.6
    });
  }), line(g, apex, -h, apex + 3, -h - 50 - r() * 14, 5, INK, seed), shape(g, [apex + 3, -h - 56, apex + 3 + 30 + r() * 26, -h - 42 + r() * 8, apex + 3, -h - 28], PAL.red, {
    seed: seed + 90,
    amp: 2,
    w: 3.5
  }), g.position.set(x, 0), c.addChild(g);
}
function ferris(c, x, r, seed) {
  let g = new Container4(), rr = rng(seed), cy = -r - 70, hx = 5, hy = cy + 4;
  shape(g, [-r * 0.7, 0, -r * 0.52, 0, hx + 4, hy + 6, hx - 11, hy + 4], PAL.wood2, {
    seed,
    amp: 2.4,
    w: 4.5
  }), shape(g, [r * 0.55, 0, r * 0.42, 0, hx + 11, hy + 8, hx - 3, hy + 6], PAL.wood2, {
    seed: seed + 1,
    amp: 2,
    w: 3.6
  }), line(g, -r * 0.46, -r * 0.5, r * 0.4, -r * 0.38, 4, PAL.wood2, seed + 2), line(g, r * 0.2, 0, hx + 4, hy + 30, 3, PAL.wood2, seed + 3);
  let rim = new Graphics3(), sweep = (rad, a02, len, w, col, wob, sq) => {
    let p = [], n = Math.ceil(len * 14);
    for (let i = 0; i <= n; i++) {
      let a = a02 + i / n * len, k = rad + (rr() - 0.5) * wob + Math.sin(a * 3 + seed) * wob * 1.4 + Math.sin(a * 1.3) * 2;
      p.push(Math.cos(a) * k * sq, cy + Math.sin(a) * k);
    }
    rim.poly(p, !1).stroke({ width: w, color: col, cap: "round", join: "round" });
  };
  sweep(r, 0.3, 2.3, 8, INK, 1.8, 0.97), sweep(r + 1, 2.4, 2.1, 7, INK, 1.5, 0.97), sweep(r - 1, 4.4, 2.1, 8.5, INK, 2.1, 0.97), sweep(r, 0.5, 2, 3.2, PAL.mustard, 1.2, 0.97), sweep(r, 2.7, 2.6, 3.8, PAL.mustard, 1.2, 0.97), sweep(r - 1, 5, 1.6, 3, PAL.mustard, 1.2, 0.97), g.addChild(rim);
  let angs = [], a0 = 0.15;
  for (let i = 0; i < 11 && (angs.push(a0), a0 += Math.PI * 2 / 11 * (0.55 + rr() * 0.9), !(a0 > Math.PI * 2 + 0.15)); i++)
    ;
  angs.forEach((a, i) => {
    i !== 4 && line(g, hx, hy, Math.cos(a) * r * 0.97, cy + Math.sin(a) * r, 1.8 + rr() * 1.6, INK, seed + i);
  });
  let cols = [PAL.red, PAL.mustard, PAL.teal, PAL.cream, PAL.red, PAL.navy, PAL.mustard];
  angs.forEach((a, i) => {
    if (i % 4 === 3 && i > 5) return;
    let px = Math.cos(a) * r * 0.97, py = cy + Math.sin(a) * r, gc = new Container4(), w2 = 12 + rr() * 8, h2 = 22 + rr() * 12;
    line(gc, 0, 0, -w2 * 0.7, 24, 2 + rr(), INK, seed + 20 + i), line(gc, 0, 0, w2 * 0.8, 22 + rr() * 5, 2 + rr(), INK, seed + 40 + i), shape(
      gc,
      [-w2, 22, w2, 22 + rr() * 3, w2 - 3, 22 + h2, -w2 + 2, 22 + h2 + rr() * 4],
      cols[(i * 5 + 2) % 7],
      { seed: seed + 60 + i, amp: 1.6, w: 2.6 + rr() * 1.4 }
    ), rr() > 0.35 && shape(gc, [-w2 - 4, 22, 0, 10 + rr() * 6, w2 + 4, 22], rr() > 0.5 ? PAL.cream2 : PAL.mustard, {
      seed: seed + 80 + i,
      amp: 1.2,
      w: 2.8
    }), gc.position.set(px, py), gc.rotation = (rr() - 0.5) * 0.7, g.addChild(gc);
  }), shape(g, ellipsePts(hx, hy, 15, 13, 14), PAL.brass, { seed: seed + 99, amp: 1.6, w: 4.5, light: 16777215 }), g.position.set(x, 0), g.rotation = -0.012, c.addChild(g);
}
function post(c, x, h, seed) {
  shape(c, rectPts(x - 7, -h, 14, h), PAL.wood2, { seed, amp: 1.8, w: 3.5, shade: INK });
}
function bunting(c, x0, x1, y, sag, seed) {
  let r = rng(seed), g = new Graphics3(), pts = [], sagAt = (t2) => 4 * t2 * (1 - t2) * sag + Math.sin(t2 * 9 + seed) * 3;
  for (let i = 0; i <= 28; i++) {
    let t2 = i / 28;
    pts.push(x0 + (x1 - x0) * t2, y + sagAt(t2));
  }
  g.poly(pts, !1).stroke({ width: 3, color: INK, cap: "round" }), c.addChild(g);
  let cols = [PAL.red, PAL.mustard, PAL.cream, PAL.red, PAL.mustard], t = 0.03;
  for (; t < 0.97; ) {
    let x = x0 + (x1 - x0) * t, yy = y + sagAt(t), wd = 9 + r() * 12, hh = 22 + r() * 22;
    r() > 0.12 && shape(
      c,
      [x - wd, yy - 1, x + wd, yy + 1 + r() * 3, x + (r() - 0.5) * 8, yy + hh],
      cols[Math.floor(r() * cols.length)],
      { seed: seed + Math.floor(t * 100), amp: 1.4, w: 2.8 }
    ), t += (wd * 2 + 2 + r() * 8) / Math.abs(x1 - x0);
  }
}
function bulbs(c, pts) {
  let g = new Graphics3(), r = rng(pts.length * 7 + 3);
  for (let i = 0; i < pts.length; i += 2) {
    if (r() < 0.1) continue;
    let rad = 4 + r() * 1.6, x = pts[i] + (r() - 0.5) * 3, y = pts[i + 1] + (r() - 0.5) * 3;
    g.circle(x, y, rad).fill(r() < 0.8 ? 16773312 : 15915402), g.circle(x, y, rad).stroke({ width: 1.8 + r(), color: INK });
  }
  c.addChild(g);
}
function person(c, p, seed) {
  let k = { "": 0, arm: 4, balloon: 2, skirt: 1 }[p.kind ?? ""] ?? 0;
  !p.kind && p.w > 18 ? k = 3 : !p.kind && p.h < 70 && (k = seed % 2 ? 0 : 1);
  let skins = [14264714, 12946278, 10118212, 15253407], g = drawFolk({
    kind: k,
    shirt: p.col,
    skin: skins[seed % 4],
    hat: p.hat === 1 ? PAL.navy : p.hat === 2 ? PAL.wood2 : p.hat === 3 ? PAL.mustard : PAL.red2,
    seed
  });
  p.kind === "balloon" && (line(g, 6, -40, 22, -120, 2, INK, seed + 5), shape(g, ellipsePts(24, -142, 19, 24, 14), PAL.red, {
    seed: seed + 6,
    amp: 1.4,
    w: 3.2,
    light: 16777215
  })), g.position.set(p.x, p.y), g.scale.set(p.h / 65 * (p.flip === -1 ? -1 : 1), p.h / 65), c.addChild(g);
}
function hay(c, x, y, s, seed) {
  let g = new Container4();
  shape(g, [-44, 0, -46, -44, 44, -44, 46, 0], 14201418, {
    seed,
    amp: 2.2,
    w: 4,
    shade: INK,
    light: 16773296
  });
  for (let i = -3; i <= 3; i++) line(g, i * 12, -4, i * 12 + 4, -40, 2, INK, seed + i);
  g.position.set(x, y), g.scale.set(s), c.addChild(g);
}
function crate(c, x, y, s, seed) {
  let g = new Container4();
  shape(g, rectPts(-30, -56, 60, 56), PAL.wood, { seed, amp: 1.6, w: 4, shade: INK }), line(g, -30, -56, 30, 0, 3, INK, seed + 1), line(g, 30, -56, -30, 0, 3, INK, seed + 2), g.position.set(x, y), g.scale.set(s), c.addChild(g);
}
function buildFairground() {
  let c = new Container4(), r = rng(4242);
  [
    { y: -120, a: 60, col: PAL.hillC, seed: 1 },
    { y: -70, a: 46, col: PAL.hillB, seed: 2 },
    { y: -30, a: 34, col: PAL.hillA, seed: 3 }
  ].forEach((h) => {
    let pts = [-1700, 40];
    for (let x = -1700; x <= 1700; x += 70)
      pts.push(x, h.y - Math.sin(x * 6e-3 + h.seed * 2) * h.a - r() * 14);
    pts.push(1700, 40), shape(c, pts, h.col, { seed: h.seed, amp: 3, w: 4, off: 0 });
  }), ferris(c, -190, 135, 300), person(c, { x: 176, y: 4, h: 62, w: 16, col: PAL.mustard, hat: 2, flip: -1 }, 2900), person(c, { x: -20, y: 2, h: 56, w: 15, col: PAL.cream2, hat: 1, kind: "arm" }, 2910), tent(c, 285, 250, 280, PAL.teal, PAL.teal, 500), tent(c, -48, 170, 190, PAL.red, PAL.red, 600);
  let gr = new Container4(), topPts = [-1800, 0];
  for (let x = -1800; x <= 1800; x += 40) topPts.push(x, 2 + Math.sin(x * 0.03) * 4 + r() * 6);
  topPts.push(1800, 700, -1800, 700), shape(gr, topPts, PAL.grass, { seed: 7, amp: 2, w: 5, shade: PAL.grass2, off: 0 }), shape(gr, [-90, 4, 90, 4, 260, 400, -260, 400], PAL.dirt, {
    seed: 8,
    amp: 4,
    w: 4,
    shade: PAL.dirt2,
    off: 0
  }), dots(gr, -240, 40, 480, 320, PAL.dirt2, 16, 0.35, 11);
  for (let i = 0; i < 100; i++) {
    let x = -1700 + r() * 3400, y = 30 + r() * 300;
    if (Math.abs(x) < 140 + y * 0.45) continue;
    let nb = 1 + Math.floor(r() * 4);
    for (let q = 0; q < nb; q++) {
      let lh = 10 + r() * 26;
      line(
        gr,
        x + q * 3,
        y,
        x + (r() - 0.5) * 24,
        y - lh,
        2 + r() * 2.2,
        r() > 0.25 ? PAL.grass2 : PAL.dirt2,
        i * 7 + q
      );
    }
  }
  c.addChild(gr), post(c, -330, 330, 700), post(c, 400, 360, 701), bunting(c, -330, -250, -312, 24, 800), bunting(c, -48, 400, -330, 80, 900);
  let bp = [];
  for (let i = 0; i <= 18; i++) {
    let t = i / 18;
    bp.push(-330 + 730 * t, -250 + 40 * Math.sin(t * Math.PI * 3) * 0.2 + 4 * t * (1 - t) * 90);
  }
  bulbs(c, bp), tent(c, -820, 210, 230, PAL.mustard, PAL.red, 520), tent(c, 880, 190, 210, PAL.red, PAL.teal, 540), tent(c, -1380, 240, 250, PAL.teal, PAL.mustard, 560), tent(c, 1420, 220, 220, PAL.navy, PAL.red, 580), post(c, -1100, 300, 710), post(c, 1150, 330, 711), bunting(c, -1100, -820, -290, 60, 810), bunting(c, 400, 1150, -300, 90, 910), hay(c, -1e3, 66, 1.1, 1040), hay(c, 1050, 60, 0.9, 1050), crate(c, 1250, 50, 1, 1060), crate(c, -1230, 56, 0.9, 1070), [
    [-920, 140, 80, PAL.red, 1],
    [-880, 150, 60, PAL.teal, 0],
    [-1180, 190, 88, PAL.mustard, 2],
    [-700, 180, 74, PAL.navy, 3],
    [-1450, 150, 70, PAL.cream2, 0],
    [900, 150, 82, PAL.teal, 2],
    [950, 160, 58, PAL.red, 0],
    [760, 200, 90, PAL.navy, 1],
    [1200, 170, 76, PAL.mustard, 3],
    [1480, 140, 68, PAL.red, 0]
  ].forEach(
    (q, i) => person(
      c,
      { x: q[0], y: q[1], h: q[2], w: 17, col: q[3], hat: q[4], flip: i % 2 ? -1 : 1 },
      3300 + i * 17
    )
  ), hay(c, -420, 60, 1, 1e3), person(c, { x: 425, y: 60, h: 66, w: 16, col: PAL.red, hat: 3 }, 2920), hay(c, 440, 70, 1.15, 1010), crate(c, -330, 52, 1, 1020), crate(c, 345, 40, 0.8, 1030);
  for (let x = -1760; x <= 1760; x += 40 + r() * 14) {
    if (Math.abs(x) < 70 || r() < 0.07) continue;
    let hh = 300 + r() * 14, lw = 10 + r() * 6, lean = (r() - 0.5) * 7;
    shape(
      c,
      [x - lw, 372, x - lw + lean, hh + 14, x + lean, hh, x + lw + lean, hh + 14 + r() * 4, x + lw, 372],
      r() < 0.15 ? PAL.cream2 : PAL.cream,
      { seed: 3e3 + Math.floor(x), amp: 1.6, w: 3 + r() * 2, shade: 9071162 }
    );
  }
  return shape(c, rectPts(-1760, 326, 1690, 12), PAL.cream2, { seed: 3101, amp: 1.2, w: 3.5 }), shape(c, rectPts(70, 326, 1690, 12), PAL.cream2, { seed: 3102, amp: 1.2, w: 3.5 }), [
    { x: -255, y: 118, h: 84, w: 17, col: PAL.red, hat: 2, kind: "arm", flip: 1 },
    { x: -222, y: 128, h: 70, w: 18, col: PAL.teal, hat: 0, kind: "skirt" },
    { x: -190, y: 112, h: 44, w: 11, col: PAL.mustard, hat: 0, kind: "balloon" },
    { x: -330, y: 190, h: 90, w: 19, col: PAL.navy, hat: 1 },
    { x: -150, y: 170, h: 78, w: 16, col: PAL.cream2, hat: 3, flip: -1 },
    { x: 150, y: 125, h: 92, w: 18, col: PAL.mustard, hat: 1, kind: "arm", flip: -1 },
    { x: 178, y: 133, h: 62, w: 16, col: PAL.red, hat: 0, kind: "skirt", flip: -1 },
    { x: 262, y: 160, h: 76, w: 17, col: PAL.teal, hat: 2, flip: -1 },
    { x: 296, y: 168, h: 40, w: 10, col: PAL.red, hat: 0, flip: -1 },
    { x: 118, y: 205, h: 86, w: 18, col: PAL.navy, hat: 0 }
  ].forEach((p, i) => person(c, p, 2e3 + i * 13)), c;
}
function buildTower(top, marks) {
  let c = new Container4(), H = -top, r = rng(31), bend = (y) => 4.6 * Math.sin(y * 92e-5) + 2.6 * Math.sin(y * 23e-5 + 2.1), hwAt = (y) => 27 - y / H * 4.5, nPl = 14, seams = [0];
  {
    let acc = 0;
    for (let i = 0; i < nPl - 1; i++)
      acc += H / nPl * (0.82 + r() * 0.36), seams.push(acc);
    seams.push(H);
  }
  let stepAt = (y) => {
    let s = 0;
    for (let i = 1; i < seams.length - 1; i++) y >= seams[i] && (s = (i * 37 % 5 - 2) * 0.9);
    return s;
  }, outline = [], N = 110;
  for (let i = 0; i <= N; i++) {
    let y = H * i / N;
    outline.push(bend(y) - hwAt(y) - stepAt(y), -y);
  }
  for (let i = N; i >= 0; i--) {
    let y = H * i / N;
    outline.push(bend(y) + hwAt(y) + stepAt(y), -y);
  }
  shape(c, outline, PAL.wood, { seed: 31, amp: 2.6, w: 6, shade: PAL.wood2, light: 16769712 });
  for (let i = 0; i < nPl; i++) {
    let y0 = seams[i], y1 = seams[i + 1];
    if (i % 3 !== 1) {
      let g = new Graphics3(), dark = r() < 0.5, pts = [];
      for (let k = 0; k <= 8; k++) {
        let y = y0 + (y1 - y0) * k / 8;
        pts.push(bend(y) - hwAt(y) - stepAt(y) + 2, -y);
      }
      for (let k = 8; k >= 0; k--) {
        let y = y0 + (y1 - y0) * k / 8;
        pts.push(bend(y) + hwAt(y) + stepAt(y) - 2, -y);
      }
      g.poly(pts).fill({ color: dark ? 4860950 : 14195288, alpha: 0.05 + r() * 0.05 }), c.addChild(g);
    }
    if (i > 0) {
      let x0 = bend(y0) - hwAt(y0) - stepAt(y0) + 1, x1 = bend(y0) + hwAt(y0) + stepAt(y0) - 1;
      if (pen(
        c,
        [x0, -y0, (x0 + x1) / 2 + (r() - 0.5) * 6, -y0 + (r() - 0.5) * 4, x1, -y0 + (r() - 0.5) * 3],
        2.2,
        3100 + i,
        PAL.wood2,
        { over: 1 }
      ), r() > 0.25) {
        let d = new Graphics3();
        for (let nx of [x0 + 8 + r() * 4, x1 - 8 - r() * 4])
          d.circle(nx, -y0 - 7 + (r() - 0.5) * 5, 1.7 + r() * 0.7).fill(INK);
        c.addChild(d);
      }
    }
  }
  for (let i = 0; i < 100; i++) {
    let y0 = 40 + r() * (H - 120), len = 40 + r() * 140, x0 = bend(y0) + (r() - 0.5) * (hwAt(y0) * 2 - 18);
    pen(
      c,
      [x0, -y0, x0 + (r() - 0.5) * 6, -(y0 + len * 0.5), x0 + (r() - 0.5) * 8, -(y0 + len)],
      1.3 + r() * 1.3,
      3300 + i,
      PAL.wood2,
      { over: 0, shake: 0.5 }
    );
  }
  for (let i = 0; i < 9; i++) {
    let y = 120 + r() * (H - 300), x = bend(y) + (r() - 0.5) * (hwAt(y) - 9) * 1.5, k = blob(x, -y, 3.6 + r() * 3, 5 + r() * 4, 3400 + i, 9);
    wash(c, k, PAL.wood2, 3410 + i, 1.5), loop(c, k, 1.8, 3420 + i, INK), wash(c, blob(x, -y, 1.5, 2.1, 3430 + i, 7), INK, 3440 + i, 0.5);
  }
  {
    let g = new Graphics3(), pts = [];
    for (let i = 0; i <= 60; i++) {
      let y = H * i / 60;
      pts.push(bend(y) + Math.sin(y * 4e-3 + 1) * 2.5, -y);
    }
    g.poly(pts, !1).stroke({ width: 9, color: 16769712, alpha: 0.13, cap: "round", join: "round" }), c.addChild(g);
  }
  for (let [fy, col, sd] of [
    [0.23, PAL.wood2, 3500],
    [0.61, PAL.brass, 3510]
  ]) {
    let y = H * fy, x = bend(y) + (r() - 0.5) * 10;
    pen(c, [x - 4, -y + 26, x + 2, -y + 4, x - 3, -y - 18], 1.8, sd, INK, { over: 0 }), shape(c, [x - 15, -y - 8, x + 14, -y - 10, x + 16, -y + 9, x - 14, -y + 8], col, {
      seed: sd,
      amp: 1.4,
      w: 2.6
    });
    let d = new Graphics3();
    for (let [sx, sy] of [
      [-10, -4],
      [10, -5],
      [-9, 5],
      [11, 4]
    ])
      d.circle(x + sx, -y + sy, 1.5).fill(INK);
    c.addChild(d);
  }
  for (let side of [-1, 1]) {
    let g = new Graphics3(), pts = [];
    for (let i = 0; i <= 90; i++) {
      let y = H * i / 90;
      pts.push(bend(y) + side * (hwAt(y) + stepAt(y) - 13) + Math.sin(y * 21e-4 + side * 4) * 1.2, -y);
    }
    g.poly(pts, !1).stroke({ width: 5.5, color: PAL.brass, alpha: 0.92, cap: "round", join: "round" }), c.addChild(g);
    let d = new Graphics3();
    for (let y = 130; y < H - 60; y += 480 + y * 7 % 170)
      d.circle(
        bend(y) + side * (hwAt(y) + stepAt(y) - 13) + Math.sin(y * 21e-4 + side * 4) * 1.2,
        -y,
        1.8
      ).fill(9067040);
    c.addChild(d);
  }
  shape(c, rectPts(-110, -140, 220, 140), PAL.red, {
    seed: 35,
    amp: 2.6,
    w: 6,
    shade: PAL.red2,
    light: 16763296
  }), shape(c, rectPts(-92, -118, 184, 96), PAL.cream, { seed: 36, amp: 2, w: 4 });
  let t1 = title("STRIKE", 36, PAL.red, "Rye");
  t1.position.set(0, -92), c.addChild(t1);
  let t2 = title("TEST YOUR LUNGS", 12, PAL.navy, "Rye");
  return t2.position.set(0, -52), c.addChild(t2), shape(c, rectPts(-124, -156, 248, 26), PAL.mustard, { seed: 37, amp: 1.6, w: 5 }), marks.forEach((m, i) => {
    let y = m.y;
    line(c, 27, y, 68, y, 6, PAL.wood2, 95 + i), shape(c, [48, y - 22, 172, y - 22, 180, y, 172, y + 22, 48, y + 22, 40, y], PAL.brass, {
      seed: 90 + i,
      amp: 1.2,
      w: 4.5,
      light: 16777215,
      shade: 9067040
    });
    let t = title(m.text, 30, INK, "Bowlby One");
    t.position.set(110, y), c.addChild(t);
  }), c;
}
function buildSign() {
  let c = new Container4(), word = "HIGH STRIKER", R = 900, r = rng(91), adv = 0.058, start = -adv * (word.length - 1) / 2;
  [
    { dx: 5, dy: 5, col: PAL.red },
    { dx: 0, dy: 0, col: PAL.navy }
  ].forEach((pass) => {
    for (let i = 0; i < word.length; i++) {
      if (word[i] === " ") continue;
      let a = start + i * adv, sz = 80 + i % 3 * 5, t = title(word[i], sz, pass.col, "Rye"), bounce = Math.sin(i * 1.7) * 5;
      t.position.set(Math.sin(a) * R + pass.dx, -Math.cos(a) * R + R - 40 + bounce + pass.dy), t.rotation = a + Math.sin(i * 2.3) * 0.04, c.addChild(t);
    }
  }), shape(c, [-190, 118, 190, 108, 176, 140, 190, 170, -190, 176, -178, 144], PAL.red, {
    seed: 61,
    amp: 2,
    w: 4.5,
    shade: PAL.red2
  });
  let rt = title("100,000 FLOORS", 26, PAL.cream, "Bowlby One");
  return rt.position.set(0, 142), rt.rotation = -0.012, c.addChild(rt), c;
}

// src/sky.ts
import { Container as Container5, Graphics as Graphics4 } from "pixi.js";
var PALE = 15853263;
function inked(c, poly, fill, seed, w = 3.4, pc = INK, off = 3.5) {
  wash(c, poly, fill, seed, off), loop(c, poly, w, seed + 3, pc);
}
function scrib(c, x, y, w, h, color, seed, n = 4, a = 0.5) {
  let r = rng(seed), g = new Graphics4(), ang = -0.6 + r() * 0.5, cx = x + r() * w * 0.3;
  for (let i = 0; i < n; i++) {
    let L2 = h * (0.4 + r() * 0.6), sx = cx, sy = y + h * (0.3 + r() * 0.5);
    if (g.moveTo(sx, sy).lineTo(
      sx + Math.cos(ang) * L2 * 0.5 + (r() - 0.5) * 2,
      sy - Math.sin(-ang) * L2 * 0.9 + (r() - 0.5) * 2
    ), cx += 4 + r() * 11 + (r() < 0.2 ? 14 : 0), cx > x + w) break;
  }
  g.stroke({ width: 1.6 + r() * 1.2, color, alpha: a, cap: "round" }), c.addChild(g);
}
function place(c, g, x, y, s = 1, rot = 0) {
  g.position.set(x, y), g.scale.set(s), g.rotation = rot, c.addChild(g), g.cacheAsTexture({ resolution: 1.25, antialias: !0 });
}
function cloud(c, x, y, s, seed, tint = 16774882, shade = 13221848, mood = "plain") {
  let r = rng(seed), g = new Container5(), W = 170 + r() * 150, bumps = 3 + Math.floor(r() * 3), pts = [], x0 = -W / 2;
  pts.push(x0, 10 + r() * 8);
  let widths = [], tot = 0;
  for (let i = 0; i < bumps; i++) {
    let w = 0.6 + r() * 1;
    widths.push(w), tot += w;
  }
  let lift = r() * 20 - 10;
  for (let i = 0; i < bumps; i++) {
    let bw = widths[i] / tot * W, bh = 26 + r() * 34 - Math.abs(i - (bumps - 1) / 2) * 6;
    for (let k = 1; k <= 7; k++) {
      let t = k / 7;
      pts.push(
        x0 + bw * t,
        -Math.pow(Math.sin(Math.PI * t), 0.55) * bh + lift * (i / bumps) + (r() - 0.5) * 3
      );
    }
    x0 += bw;
  }
  pts.push(x0 + 4, 10 + r() * 10);
  for (let k = 1; k < 6; k++)
    pts.push(x0 - W * k / 6 + (r() - 0.5) * 8, 20 + Math.sin(k * 1.3 + seed) * 5 + r() * 6);
  wash(g, pts, shade, seed + 1, 7), wash(g, pts, tint, seed + 2, 2), loop(g, pts, 3.6, seed + 4, INK);
  let kx = -W * 0.2 + r() * W * 0.3;
  pen(g, [kx, -22, kx + 14, -34, kx + 28, -24, kx + 22, -16], 2.2, seed + 5, 9076894), r() < 0.6 && pen(g, [W * 0.1, -14, W * 0.2, -22, W * 0.3, -12], 2, seed + 6, 9076894), mood === "grumpy" && (pen(g, [-34, -38, -33, -26], 5, seed + 7), pen(g, [26, -40, 25, -28], 5, seed + 8), pen(g, [-48, -52, -20, -44], 3.4, seed + 9), pen(g, [44, -56, 14, -46], 3.4, seed + 10), pen(g, [-18, -6, -4, -12, 8, -10, 20, -4], 3, seed + 11)), place(c, g, x, y, s);
}
function waterTower(c, x, y, s, seed) {
  let g = new Container5();
  pen(g, [-34, 0, -38, 70, -43, 150], 5, seed + 1), pen(g, [36, 0, 40, 75, 47, 148], 5, seed + 2), pen(g, [-36, 80, 40, 142], 3, seed + 3), pen(g, [38, 84, -34, 130, -30, 135], 3, seed + 4), inked(g, [-52, 0, -49, -92, -8, -97, 46, -94, 51, 0], PAL.wood, seed, 4), pen(g, [-50, -62, 0, -58, 50, -64], 3, seed + 5), pen(g, [-51, -26, 2, -22, 50, -28], 3, seed + 6), scrib(g, -44, -90, 70, 70, PAL.wood2, seed + 7, 5, 0.7), inked(g, [-64, -94, -2, -144, 62, -92], PAL.red2, seed + 8, 3.6), pen(g, [6, -140, 14, -170], 3, seed + 9), place(c, g, x, y, s, seed % 7 * 0.012 - 0.03);
}
function chimney(c, x, y, s, seed) {
  let g = new Container5();
  inked(g, [-24, 0, -26, -100, 27, -104, 25, 0], PAL.red2, seed, 3.8);
  let r = rng(seed);
  for (let i = 0; i < 4; i++) {
    let yy = -88 + i * 24 + r() * 8;
    pen(g, [-26, yy, -4 + r() * 8, yy + (r() - 0.5) * 4, 26, yy + 2], 1.8, seed + i), i % 2 === 0 ? pen(g, [-6, yy, -6, yy + 22], 1.6, seed + 20 + i) : pen(g, [10, yy, 10, yy + 22], 1.6, seed + 30 + i);
  }
  inked(g, [-33, -104, 34, -108, 32, -122, -34, -118], 9274746, seed + 4, 3.4), pen(g, [6, -126, 30, -158, 4, -190, 26, -228, 10, -260], 3.2, seed + 5, 9077880, { over: 0 }), place(c, g, x, y, s);
}
function antenna(c, x, y, seed) {
  let g = new Container5();
  pen(g, [0, 0, 2, -100, -2, -190], 4, seed);
  let r = rng(seed);
  for (let i = 0; i < 5; i++) {
    let yy = -50 - i * 30, hw = 46 - i * 7 + r() * 8;
    pen(g, [-hw * (0.8 + r() * 0.3), yy + r() * 5, hw, yy - r() * 6], 3, seed + i + 1);
  }
  pen(g, [-3, -190, -44, -230], 2.4, seed + 9), place(c, g, x, y, 1, 0.04);
}
function pigeons(c, x, y, seed, n = 3) {
  let r = rng(seed), g = new Container5();
  for (let i = 0; i < n; i++) {
    let px = i * (26 + r() * 22) - (r() < 0.3 ? 8 : 0), s = 0.8 + r() * 0.4, d = r() < 0.7 ? 1 : -1, b = new Container5();
    inked(b, blob(0, -14, 15, 11, seed + i, 9), 10986140, seed + i, 2.6, INK, 2), inked(b, blob(14, -26, 7, 7, seed + i + 9, 8), 9276038, seed + i + 4, 2.4, INK, 2), pen(b, [20, -26, 28, -24, 20, -22], 2, seed + i + 2), pen(b, [-14, -10, -26, -2], 2.4, seed + i + 3), pen(b, [-3, -3, -3, 6], 1.8, seed + i + 5), pen(b, [4, -3, 5, 6], 1.8, seed + i + 6), b.scale.set(s * d, s), b.position.set(px, 0), g.addChild(b);
  }
  place(c, g, x, y);
}
function washing(c, x, y, seed) {
  let g = new Container5(), r = rng(seed);
  pen(g, [0, 0, 60, 10, 130, 6, 200, 14], 2.6, seed);
  let px = 22, cols = [PAL.teal, PAL.mustard, PAL.red, 16774882];
  for (let i = 0; i < 3; i++) {
    let w = 22 + r() * 24, h = 28 + r() * 34, yy = 4 + px * 0.05;
    inked(
      g,
      [px, yy, px + w, yy + 1, px + w + (r() - 0.5) * 6, yy + h, px + 2, yy + h - r() * 5],
      cols[Math.floor(r() * 4)],
      seed + i,
      2.6,
      INK,
      2.5
    ), px += w + 20 + r() * 22;
  }
  place(c, g, x, y, 1, -0.04);
}
function sun(c, x, y, s, seed) {
  let g = new Container5(), r = rng(seed);
  for (let i = 0; i < 13; i++) {
    let a = i / 13 * Math.PI * 2 + (r() - 0.5) * 0.2, d0 = 58 + r() * 6, d1 = d0 + 16 + r() * 34;
    pen(
      g,
      [Math.cos(a) * d0, Math.sin(a) * d0, Math.cos(a) * d1, Math.sin(a) * d1],
      3.2,
      seed + i,
      12076335,
      { over: 0 }
    );
  }
  let disc = blob(0, 0, 52, 50, seed, 13);
  wash(g, disc, 16175674, seed + 1, 5), loop(g, disc, 3.4, seed + 2, 12076335), pen(g, [-14, -4, -12, -2], 4, seed + 3), pen(g, [12, -5, 14, -3], 4, seed + 4), pen(g, [-14, 14, 0, 20, 16, 12], 3, seed + 5), place(c, g, x, y, s);
}
function ringPlanet(c, x, y, s, seed) {
  let g = new Container5(), body = blob(0, 0, 70, 68, seed, 14);
  wash(g, body, 13201466, seed + 1, 6), loop(g, body, 3.4, seed + 2, PALE);
  for (let i = 0; i < 3; i++)
    pen(
      g,
      [-62 + i * 6, -26 + i * 24, -10, -34 + i * 24 + i % 2 * 6, 56 - i * 8, -22 + i * 24],
      3,
      seed + 3 + i,
      9060127
    );
  let ring = [];
  for (let k = 0; k <= 22; k++) {
    let a = k / 22 * Math.PI * 2;
    ring.push(Math.cos(a) * 130, Math.sin(a) * 28 - 0);
  }
  pen(g, ring.slice(0, 40), 3.4, seed + 9, PALE), pen(g, ring.slice(28), 3.4, seed + 10, PALE), g.rotation = -0.3, place(c, g, x, y, s);
}
function hotAirBalloon(c, x, y, s, seed) {
  let g = new Container5(), env = blob(0, -66, 54 + seed % 3 * 4, 74, seed, 14);
  inked(g, env, seed % 2 ? PAL.mustard : PAL.teal, seed, 3.6), pen(g, [-8, -140, -16, -70, -12, -4], 2.4, seed + 1), pen(g, [14, -138, 22, -70, 16, -6], 2.4, seed + 2), inked(g, [-50, -76, 52, -80, 48, -58, -46, -54], PAL.red, seed + 3, 2.4, INK, 2), pen(g, [-20, 4, -17, 36], 2.2, seed + 4), pen(g, [18, 6, 16, 36], 2.2, seed + 5), inked(g, [-18, 36, 18, 35, 16, 58, -17, 60], PAL.wood, seed + 6, 2.8), place(c, g, x, y, s, seed % 5 * 0.03 - 0.06);
}
function kite(c, x, y, s, seed) {
  let g = new Container5();
  inked(g, [1, -62, 38, 0, -2, 70, -35, 4], PAL.red, seed, 3.2), pen(g, [1, -62, 0, 70], 2, seed + 1), pen(g, [-35, 4, 38, 0], 2, seed + 2), pen(g, [-2, 70, -28, 120, 20, 160, -16, 210, 14, 250, -4, 300], 2, seed + 3);
  let r = rng(seed);
  for (let i = 0; i < 3; i++)
    inked(
      g,
      [-8 - r() * 4, 118 + i * 58 + r() * 12, 12, 126 + i * 58, -4, 142 + i * 58],
      i % 2 ? PAL.mustard : PAL.teal,
      seed + 10 + i,
      2,
      INK,
      2
    );
  place(c, g, x, y, s, 0.25);
}
function pig(c, x, y, s, dir, seed) {
  let g = new Container5(), pk = seed % 2 ? 15771296 : 15251855, body = blob(0, 0, 54 - seed % 2 * 8, 36 + seed % 2 * 6, seed, 13);
  inked(g, body, pk, seed, 3.4), inked(g, blob(58, -6, 22, 20, seed + 1, 10), 15771296, seed + 1, 3.2), inked(g, blob(78, -2, 9, 8, seed + 2, 8), 14715010, seed + 2, 2.4, INK, 1.5), pen(g, [76, -4, 77, -2], 3, seed + 3), pen(g, [82, -3, 82, -1], 3, seed + 4), inked(g, [48, -24, 58, -42, 64, -24], 14715010, seed + 5, 2.6, INK, 1.5), pen(g, [64, -14, 65, -12], 4.2, seed + 6), inked(g, [-8, -30, -50, -80, -62, -52, -26, -24], PALE, seed + 7, 3, INK), inked(g, [10, -32, 36, -98, 50, -64, 30, -26], PALE, seed + 8, 3, INK, 4), pen(g, [-30, 28, -34, 50], 4, seed + 9), pen(g, [22, 30, 24, 52], 4, seed + 10), pen(g, [-54, -4, -66, -22, -58, -26, -70, -34], 2.6, seed + 11), place(c, g, x, y, s * dir), g.scale.set(s * dir, s);
}
function biplane(c, x, y, s, dir, seed) {
  let g = new Container5(), r = rng(seed);
  inked(g, [-92, -2, -66, -26 - r() * 4, 70, -22, 98, 2, 72, 20, -66, 16], PAL.mustard, seed, 3.6), inked(g, [-92, -6, -126, -50 - r() * 8, -104, -48, -78, -12], PAL.red, seed + 1, 3), inked(g, [-60, -70 + r() * 4, 64, -66, 62, -54, -62, -58], PAL.red, seed + 2, 3), inked(g, [-62, 26, 62, 24 + r() * 4, 64, 38, -58, 40], PAL.red, seed + 3, 3), pen(g, [-34, -58, -30, 26], 3, seed + 4), pen(g, [-44, -58, -22, 26], 2, seed + 5), pen(g, [36, -56, 34, 26], 3, seed + 6), inked(g, blob(-8, -26, 12, 12, seed + 7, 8), 14264714, seed + 7, 2.4, INK, 2), pen(g, [-16, -34, 2, -34], 3.4, seed + 8), pen(g, [-14, -28, -13, -27], 4, seed + 9), pen(g, [98, 0, 108, -2, 108, 10], 3.4, seed + 10);
  let pg = new Graphics4();
  pg.ellipse(112, 3, 4, 34).fill({ color: 16777215, alpha: 0.4 }), g.addChild(pg), inked(g, blob(-38, 30, 15, 15, seed + 11, 10), 3814448, seed + 11, 2.6, INK, 1.5), place(c, g, x, y, s * dir), g.scale.set(s * dir, s), g.rotation = (r() - 0.5) * 0.12;
}
function contrail(c, x, y, len, dir, seed) {
  let r = rng(seed), g = new Graphics4(), pts = [];
  for (let k = 0; k <= 16; k++)
    pts.push(x - dir * (len * k / 16), y + Math.sin(k * 0.5 + seed) * 6 + (r() - 0.5) * 4);
  g.poly(pts, !1).stroke({ width: 4, color: 16777215, alpha: 0.55, cap: "round" }), c.addChild(g);
}
function geese(c, x, y, n, seed) {
  let r = rng(seed), g = new Graphics4();
  for (let i = 0; i < n; i++) {
    let side = i % 2 ? 1 : -1, k = Math.ceil(i / 2), px = x + side * k * (28 + r() * 14), py = y + k * (16 + r() * 12), s = 0.7 + r() * 0.6;
    g.moveTo(px - 16 * s, py + 3 * s).quadraticCurveTo(px - 8 * s, py - 14 * s - r() * 4, px, py - 1).quadraticCurveTo(px + 8 * s, py - 12 * s, px + 17 * s, py + 4 * s);
  }
  g.stroke({ width: 3.2, color: INK, cap: "round", join: "round" }), c.addChild(g);
}
function armchairGuy(c, x, y, s, seed) {
  let g = new Container5();
  inked(g, [-50, -72, 52, -68, 58, 10, -54, 12], PAL.red2, seed, 3.6), inked(g, [-68, -22, -42, -22, -44, 42, -66, 40], PAL.red, seed + 1, 3.2), inked(g, [44, -20, 68, -24, 66, 44, 46, 40], PAL.red, seed + 2, 3.2), inked(g, [-60, 8, 60, 6, 56, 36, -56, 38], PAL.red, seed + 3, 3.2), inked(g, blob(2, -54, 16, 17, seed + 4, 10), 14264714, seed + 4, 2.6, INK, 2), pen(g, [-4, -56, -3, -55], 3, seed + 5), pen(g, [8, -56, 9, -55], 3, seed + 6), inked(g, [-26, -38, 28, -36, 22, 8, -22, 8], PAL.teal, seed + 7, 3), inked(g, [-14, -28, 12, -26, 12, -4, -12, -3], PAL.cream, seed + 8, 2.4, INK, 2), pen(g, [-8, -20, 8, -19], 1.4, seed + 9), pen(g, [-8, -13, 6, -12], 1.4, seed + 10), pen(g, [-46, 38, -54, 62], 4.2, seed + 11), pen(g, [48, 40, 52, 58], 4.2, seed + 12), place(c, g, x, y, s, 0.2);
}
function signPost(c, x, y, s, txt, seed, rot = -0.04) {
  let g = new Container5();
  pen(g, [0, 0, 2, 60, -1, 130], 6, seed);
  let w = 52 + txt.length * 9;
  inked(g, [-w, -34, w - 6, -42, w + 4, 2, -w + 4, 8], PAL.cream, seed + 1, 3.6);
  let t = title(txt, 22, PAL.red, "Rye");
  t.position.set(-2, -16), t.rotation = -0.03, g.addChild(t), pen(g, [-w + 6, 4, -w + 30, 5], 1.6, seed + 2, 9071162), place(c, g, x, y, s, rot);
}
function bunting2(c, x, y, n, seed) {
  let r = rng(seed), g = new Container5(), cols = [PAL.red, PAL.mustard, PAL.teal, PAL.cream], span = n * 38, pts = [];
  for (let k = 0; k <= 10; k++) pts.push(span * k / 10, Math.sin(k / 10 * Math.PI) * 22);
  pen(g, pts, 2.6, seed);
  for (let i = 0; i < n; i++) {
    if (r() < 0.12) continue;
    let t = (i + 0.5) / n, fx = span * t, fy = Math.sin(t * Math.PI) * 22;
    inked(
      g,
      [fx - 11, fy, fx + 11 + (r() - 0.5) * 4, fy + 1, fx + (r() - 0.5) * 5, fy + 26 + r() * 6],
      cols[i % 4],
      seed + i,
      2.2,
      INK,
      2
    );
  }
  place(c, g, x, y, 1, (r() - 0.5) * 0.1);
}
function starfield(c, y0, y1, n, seed) {
  let r = rng(seed), g = new Graphics4(), d = new Graphics4(), clumps = Array.from({ length: 12 }, () => [-300 + r() * 600, y0 + r() * (y1 - y0)]);
  for (let i = 0; i < n; i++) {
    let cl = clumps[Math.floor(r() * clumps.length)], near = r() < 0.65, x = near ? cl[0] + (r() - 0.5) * 220 : -350 + r() * 700, y = near ? cl[1] + (r() - 0.5) * 260 : y0 + r() * (y1 - y0), k = r();
    if (k < 0.55) d.circle(x, y, 1.2 + r() * 2.2);
    else if (k < 0.85) {
      let s = 3 + r() * 5, a = (r() - 0.5) * 0.6;
      g.moveTo(x - s * Math.cos(a), y - s * Math.sin(a)).lineTo(x + s * Math.cos(a), y + s * Math.sin(a)), g.moveTo(x + s * 0.7 * Math.sin(a), y - s * 0.9).lineTo(x - s * 0.4 * Math.sin(a), y + s * 0.9);
    } else {
      let s = 4 + r() * 4;
      for (let q = 0; q < 3; q++) {
        let a = q * 1.05 + r() * 0.2;
        g.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s).lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      }
    }
  }
  d.fill({ color: 16774102, alpha: 0.85 }), g.stroke({ width: 1.5, color: 16774102, alpha: 0.9, cap: "round" }), c.addChild(d, g);
}
function satellite(c, x, y, s, rot, seed) {
  let g = new Container5();
  inked(g, [-26, -24, 28, -28, 26, 26, -28, 28], PAL.brass, seed, 3.2, PALE), inked(g, [40, -20, 108, -26, 112, 20, 42, 24], PAL.teal, seed + 1, 2.8, PALE), inked(g, [-44, -14, -108, -22, -104, 30, -44, 22], PAL.teal, seed + 2, 2.8, PALE), pen(g, [60, -22, 62, 22], 1.6, seed + 3, PALE), pen(g, [84, -24, 86, 20], 1.6, seed + 4, PALE), pen(g, [-62, -17, -64, 26], 1.6, seed + 5, PALE), pen(g, [-104, -22, -92, 4, -100, 30], 2.4, seed + 6, PALE), pen(g, [2, -28, -2, -52, 10, -62], 2.6, seed + 7, PALE), inked(g, blob(12, -66, 8, 8, seed + 8, 8), PAL.red, seed + 8, 2.4, PALE, 1.5), place(c, g, x, y, s, rot);
}
function ufo(c, x, y, s, seed) {
  let g = new Container5(), beam = new Graphics4();
  beam.poly([-26, 18, 32, 20, 100, 240, -88, 232]).fill({ color: 16774056, alpha: 0.22 }), g.addChild(beam), scrib(g, -60, 40, 120, 200, 16774056, seed + 30, 5, 0.5), inked(g, [-28, -4, -22, -34, 6, -42, 30, -26, 30, -2], 9425864, seed, 3, PALE), inked(g, [-86, 8, -44, -6, 44, -8, 90, 10, 50, 26, -50, 24], 12104354, seed + 1, 3.4, PALE);
  for (let [lx, c2] of [
    [-48, PAL.red],
    [-10, PAL.mustard],
    [24, PAL.red],
    [56, PAL.mustard]
  ]) {
    let d = new Graphics4();
    d.circle(lx, 11, 4.2 + lx % 3).fill(c2), g.addChild(d);
  }
  inked(g, blob(2, -22, 6, 7, seed + 2, 7), 10404442, seed + 2, 2, PALE, 1), place(c, g, x, y, s, -0.12);
}
function rocket(c, x, y, s, rot, seed) {
  let g = new Container5();
  inked(g, [-24, 42, -28, -26, -2, -94, 26, -32, 22, 42], 15328470, seed, 3.4, PALE), inked(g, [-28, -26, -2, -94, 26, -32, 4, -38], PAL.red, seed + 1, 3, PALE, 2), inked(g, [-24, 16, -58, 60, -24, 42], PAL.red, seed + 2, 3, PALE), inked(g, [22, 18, 46, 48, 22, 40], PAL.red, seed + 3, 3, PALE), inked(g, blob(-1, -8, 11, 12, seed + 4, 9), PAL.teal, seed + 4, 2.6, PALE, 1.5), inked(g, [-14, 44, 18, 44, 6, 100, -2, 72, -10, 96], PAL.mustard, seed + 5, 2.6, PALE, 5), pen(g, [-16, 30, 14, 31], 1.6, seed + 6, PALE), place(c, g, x, y, s, rot);
}
function sock(c, x, y, s, rot, seed) {
  let g = new Container5();
  inked(g, [-12, -34, 14, -36, 16, 4, 38, 22, 28, 36, -4, 30, -14, 6], 15328470, seed, 3, PALE), pen(g, [-12, -22, 14, -24], 3, seed + 1, PAL.red), place(c, g, x, y, s, rot);
}
function moonDisc(c, x, y, r) {
  let g = new Container5(), rr = rng(71), body = [];
  for (let i = 0; i < 44; i++) {
    let a = i / 44 * Math.PI * 2, k = 1 + (rr() - 0.5) * 0.02 + Math.sin(a * 3 + 1) * 6e-3;
    body.push(Math.cos(a) * r * k, Math.sin(a) * r * k);
  }
  wash(g, body, 11907231, 72, 14), wash(g, body, 14275780, 73, 4), loop(g, body, 5, 74, 3816006);
  for (let i = 0; i < 9; i++) {
    let a = rr() * Math.PI * 2, d = rr() * r * 0.7, cr = 12 + rr() * 44, cx = Math.cos(a) * d, cy = Math.sin(a) * d, cp = blob(cx, cy, cr, cr * (0.7 + rr() * 0.25), 80 + i, 11);
    wash(g, cp, 11117715, 90 + i, 3), loop(g, cp, 2.6 + rr() * 1.2, 100 + i, 3816006), rr() < 0.5 && scrib(g, cx - cr * 0.5, cy - cr * 0.3, cr, cr * 0.8, 7104600, 120 + i, 3, 0.5);
  }
  place(c, g, x, y);
}
function duck(c, x, y, s, rot, seed) {
  let g = new Container5();
  inked(g, blob(0, 12, 46, 30, seed, 12), 15978307, seed, 3.4, PALE), inked(g, [-46, 2, -80, -14, -76, 2, -50, 20], 15978307, seed + 1, 3, PALE), inked(g, blob(34, -22, 24, 23, seed + 2, 10), 15978307, seed + 2, 3.2, PALE), inked(g, [54, -28, 84, -20, 54, -10], 15038751, seed + 3, 2.6, PALE, 2), pen(g, [40, -31, 41, -30], 5, seed + 4, PALE), pen(g, [-16, 16, 10, 8, 4, 32], 2.6, seed + 5, 12159768), place(c, g, x, y, s, rot);
}
function teacup(c, x, y, s, rot, seed) {
  let g = new Container5();
  inked(g, [-40, -26, 40, -28, 32, 20, 12, 34, -12, 32, -32, 20], 15328470, seed, 3, PALE), inked(g, [-38, -27, 0, -34, 38, -28, 4, -18], 7029286, seed + 1, 2, PALE, 1), pen(g, [40, -14, 62, -12, 62, 8, 36, 8], 3, seed + 2, PALE), pen(g, [-10, -44, -2, -58, -12, -72], 2, seed + 3, PALE), place(c, g, x, y, s, rot);
}
function door(c, x, y, s) {
  let g = new Container5();
  inked(g, [-34, 2, -33, -90, 0, -110, 35, -88, 33, 0], 7024426, 901, 3.2, 13619151);
  let k = new Graphics4();
  k.circle(18, -44, 4).fill(PAL.brass), g.addChild(k), pen(g, [-20, -70, -20, -20], 1.6, 902, 13619151), place(c, g, x, y, s, 0.05);
}
function banner(txt, variant = 0) {
  let c = new Container5(), t0 = title(txt, [34, 38, 32, 36, 40, 26, 30][variant % 7], PAL.red, "Rye"), w = Math.max(t0.width, 120) / 2 + 36 + variant % 3 * 8, seed = 40 + variant * 13, tcol = PAL.red;
  if (variant === 0)
    pen(c, [-w * 0.7, -52, -w * 0.5, -22], 2, seed, INK), pen(c, [w * 0.7, -50, w * 0.45, -22], 2, seed + 1, INK), inked(
      c,
      [-w, -26, -w * 0.3, -30, w * 0.4, -24, w, -28, w - 6, 8, w * 0.5, 30, -w * 0.4, 26, -w + 4, 30],
      14467214,
      seed + 2,
      3.6,
      INK,
      5
    ), scrib(c, -w + 10, -24, w * 2 - 30, 40, 11045458, seed + 3, 4, 0.4), tcol = PAL.red2;
  else if (variant === 1)
    inked(c, [-w, -28, w, -32, w + 20, 0, w - 2, 30, -w, 26, -w + 18, 0], PAL.cream, seed, 3.6, INK, 3), inked(c, [w, -32, w + 34, -22, w + 20, 0, w + 38, 22, w, 30], PAL.red2, seed + 1, 3, INK, 3), pen(c, [-w + 8, 20, -w * 0.3, 22], 1.6, seed + 2, 9071162);
  else if (variant === 2) {
    inked(c, [-w, -28, w, -32, w + 4, 30, -w - 6, 28], PAL.wood, seed, 3.8, INK, 4), pen(c, [-w + 4, -6, 0, -3, w, -9], 1.6, seed + 1, PAL.wood2);
    for (let nx of [-w + 14, w - 14]) {
      let d = new Graphics4();
      d.circle(nx, -14 + (nx > 0 ? 3 : 0), 3).fill(INK), c.addChild(d);
    }
    inked(c, [w * 0.35, 8, w * 0.8, 6, w * 0.78, 30, w * 0.38, 32], PAL.teal, seed + 2, 2.4, INK, 2), pen(c, [w * 0.4, 12, w * 0.4 + 5, 12], 1.6, seed + 3), pen(c, [w * 0.74, 28, w * 0.74 + 5, 27], 1.6, seed + 4), tcol = PAL.cream;
  } else if (variant === 3) {
    inked(c, [-w, -26, w, -30, w - 8, 28, -w + 10, 30], 2042706, seed, 3.4, PALE, 4);
    let x1 = title("HIGH", 15, PALE, "Rye");
    x1.position.set(-w + 36, -40), x1.rotation = -0.1, c.addChild(x1), pen(c, [-w + 8, -36, -w + 66, -48], 2.6, seed + 1, PAL.red), tcol = PAL.mustard;
  } else variant === 4 ? (inked(c, [-w, -30, w + 6, -26, w - 2, 28, -w + 6, 32], 15130832, seed, 3.4, 3816006, 4), pen(c, [w * 0.3, 28, w * 0.31, 50, w * 0.3, 62], 3, seed + 1, 3816006), inked(c, blob(w * 0.3, 66, 3.5, 5, seed + 2, 6), 3816006, seed + 2, 1, 3816006, 0), tcol = 3816006) : variant === 5 ? (inked(c, [-w + 20, -22, w - 10, -26, w, 4, w - 30, 28, -w + 6, 22, -w, 0], 2763320, seed, 2.6, PALE, 3), tcol = 13619151, pen(c, [w + 8, -4, w + 40, -4, w + 30, -12], 2.6, seed + 1, PALE)) : (inked(c, [-w, -28, w, -32, w + 8, 4, w - 6, 30, -w + 6, 28, -w - 4, 0], 1709074, seed, 3.4, PAL.red, 2), scrib(c, -w, -28, w * 2, 56, PAL.red, seed + 1, 6, 0.6), tcol = PAL.mustard);
  let t = title(txt, [34, 38, 32, 36, 40, 26, 30][variant % 7], tcol, "Rye");
  return t.rotation = (variant % 2 ? 1 : -1) * 0.025, t.position.set((variant % 3 - 1) * 4, 2), c.addChild(t), c.rotation = (variant * 37 % 9 - 4) * 8e-3, c;
}
function buildSky(yOf, altOf2) {
  let c = new Container5(), Y = (f) => yOf(altOf2(f));
  sun(c, -250, Y(160) - 220, 1.2, 77), waterTower(c, -270, Y(48), 1.05, 101), signPost(c, 215, Y(36), 1, "ROUTE 9", 330), chimney(c, 262, Y(98), 1.15, 200), pigeons(c, 238, Y(98) - 128, 12, 4), antenna(c, -290, Y(130), 220), washing(c, -120, Y(170) - 200, 140), hotAirBalloon(c, 190, Y(225), 0.78, 341), bunting2(c, -300, Y(280), 8, 150), cloud(c, -190, Y(330), 1.25, 301), cloud(c, 215, Y(520), 0.8, 302, 16178656), grumpy(c), cloud(c, -230, Y(1e3), 0.9, 304), armchairGuy(c, 150, Y(1180), 1, 380), kite(c, -260, Y(1450), 0.85, 350), cloud(c, 40, Y(1500), 1.5, 305, 16774882), pig(c, -120, Y(2150), 1, 1, 390), cloud(c, 230, Y(2400), 1.1, 306, 16178656), cloud(c, -290, Y(2750), 0.7, 307);
  function grumpy(cc) {
    cloud(cc, 120, Y(720), 1.3, 303, 14212072, 9079462, "grumpy");
  }
  contrail(c, -150, Y(3300), 520, 1, 401), biplane(c, -210, Y(3300), 0.95, 1, 410), geese(c, 160, Y(3900), 7, 441), contrail(c, 380, Y(4700), 640, -1, 402), biplane(c, 190, Y(4700), 0.7, -1, 417), hotAirBalloon(c, -230, Y(5500), 0.6, 450), signPost(c, 215, Y(6300), 0.9, "LANE 2", 460, 0.05), contrail(c, -40, Y(7900), 480, 1, 403), biplane(c, -150, Y(7900), 1.15, 1, 424), pig(c, 190, Y(9100), 0.8, -1, 470), starfield(c, Y(1e5), Y(10200), 170, 77), ringPlanet(c, 130, Y(16500), 0.9, 88), satellite(c, -230, Y(12500), 0.9, 0.5, 500), ufo(c, 190, Y(14200), 1, 480), rocket(c, -200, Y(19e3), 0.85, 0.7, 490), sock(c, 200, Y(23e3), 1, 2.4, 495), satellite(c, 190, Y(28500), 0.7, -0.6, 509), rocket(c, -240, Y(34500), 0.6, -0.5, 497), armchairGuy(c, 160, Y(38e3), 0.8, 499), moonDisc(c, -120, Y(52e3), 270);
  let fl = new Graphics4();
  fl.moveTo(128, Y(52e3) - 262).lineTo(134, Y(52e3) - 420).stroke({ width: 6, color: 3816006, cap: "round" }), c.addChild(fl), inked(
    c,
    [134, Y(52e3) - 420, 212, Y(52e3) - 404, 196, Y(52e3) - 386, 214, Y(52e3) - 370, 133, Y(52e3) - 366],
    PAL.red,
    600,
    3,
    3816006
  ), duck(c, -190, Y(78e3), 1.4, 0.4, 700), teacup(c, 180, Y(86e3), 1.1, -0.5, 710), door(c, -60, Y(92e3), 1.1), duck(c, 220, Y(96e3), 0.5, -1.1, 720);
  let hello = title("hello?", 40, 12434877, "Rye");
  return hello.position.set(150, Y(99e3)), hello.alpha = 0.55, c.addChild(hello), c;
}

// src/world.ts
var WORLD_H = 9e3, yOfAlt = (a) => -a * WORLD_H;
function label(txt, size, fill = 16774102, stroke = INK, sw = 8) {
  return plain(txt, size, fill, "Rye", 0, stroke, sw);
}
function buildWorld() {
  let w = new Container6();
  w.addChild(buildFairground());
  let TOP = yOfAlt(1), marks = [10, 100, 1e3, 1e4].map((f) => ({ y: yOfAlt(altOf(f)), text: f.toLocaleString("en-US") }));
  w.addChild(buildTower(TOP, marks));
  let sign = buildSign();
  sign.position.set(0, -790), w.sign = sign, w.addChild(sign), w.addChild(buildSky(yOfAlt, altOf)), BIOMES.forEach((b, bi) => {
    if (b.from === 0) return;
    let bn = banner(b.name, bi - 1);
    bn.position.set(bi * 137 % 55 - 27, yOfAlt(altOf(b.from))), bn.label = "banner", w.addChild(bn);
  });
  let bell = new Container6(), burst = [], rb = rng(77);
  for (let i = 0; i < 32; i++) {
    let a = i / 32 * Math.PI * 2, rad = i % 2 ? 105 + rb() * 25 : 215 + rb() * 70;
    burst.push(Math.cos(a) * rad, -60 + Math.sin(a) * rad);
  }
  shape(bell, burst, PAL.cream, { seed: 790, amp: 1.5, w: 4, off: 6 });
  let R = rng(5);
  return shape(bell, [-70, 0, -74, -70, -40, -128, 0, -146, 40, -128, 74, -70, 70, 0], PAL.brass, {
    seed: 801,
    amp: 2.4,
    w: 7,
    shade: 9067028,
    light: 16773816
  }), shape(bell, [-84, 0, 84, 0, 90, 18, -90, 18], 12618284, { seed: 802, amp: 2, w: 6 }), shape(bell, ellipsePts(0, 36, 17, 17, 14), PAL.brass, { seed: 803, amp: 1.2, w: 5, light: 16777215 }), shape(bell, [-12, -146, 12, -146, 8, -176, -8, -176], PAL.wood2, { seed: 804, amp: 1.4, w: 5 }), bell.position.set(0, TOP - 36), bell.label = "bell", w.addChild(bell), w;
}

// src/meta.ts
var RANKS = [
  [0, "TRY AGAIN"],
  [10, "WEAK"],
  [30, "FAIR"],
  [300, "GOOD"],
  [3e3, "LOUD"],
  [1e4, "VERY LOUD"],
  [4e4, "TOO LOUD"],
  [7e4, "FAR TOO LOUD"],
  [1e5, "THE BELL"]
], rankOf = (floors) => {
  let r = RANKS[0][1];
  for (let [f, n] of RANKS) floors >= f && (r = n);
  return r;
}, today = () => {
  let d = /* @__PURE__ */ new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
function dailyMark() {
  let s = today(), h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  let t = h % 1e3 / 1e3, mark = Math.pow(10, 1.6 + t * 2.9);
  return Math.round(mark / 10) * 10;
}
function touchStreak() {
  try {
    let last = localStorage.getItem("hs-day") || "", n = Number(localStorage.getItem("hs-streak") || 0), t = today();
    if (last === t) return n || 1;
    let y = /* @__PURE__ */ new Date();
    y.setDate(y.getDate() - 1);
    let ys = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
    return n = last === ys ? n + 1 : 1, localStorage.setItem("hs-day", t), localStorage.setItem("hs-streak", String(n)), n;
  } catch {
    return 1;
  }
}
var dailyBeaten = () => {
  try {
    return localStorage.getItem("hs-mark-done") === today();
  } catch {
    return !1;
  }
}, setDailyBeaten = () => {
  try {
    localStorage.setItem("hs-mark-done", today());
  } catch {
  }
};
async function shareCard(floors, bestRank, streak) {
  try {
    await document.fonts.load("80px Rye");
  } catch {
  }
  let W = 900, H = 1200, c = document.createElement("canvas");
  c.width = W, c.height = H;
  let g = c.getContext("2d"), seed = Math.round(floors) * 7 + 13, R = () => (seed = seed * 1664525 + 1013904223 >>> 0, seed / 4294967296), INK4 = "#2b1a16", poly = (pts, j = 3) => pts.map(([x, y]) => [x + (R() - 0.5) * j, y + (R() - 0.5) * j]), path = (pts, close = !0) => {
    g.beginPath(), pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)), close && g.closePath();
  }, loose = (pts, seg = 22, j = 2.4) => {
    let out = [];
    for (let i = 0; i < pts.length; i++) {
      let [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length], k = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / seg));
      for (let q = 0; q < k; q++)
        out.push([x0 + (x1 - x0) * q / k + (R() - 0.5) * j, y0 + (y1 - y0) * q / k + (R() - 0.5) * j]);
    }
    return out;
  }, block = (pts, fill, w = 5) => {
    let o = 4 + R() * 5, a2 = R() * 6.28, lp = loose(pts);
    path(lp.map(([x, y]) => [x + Math.cos(a2) * o, y + Math.sin(a2) * o])), g.fillStyle = fill, g.fill();
    for (let i = 0; i < lp.length; i += 3) {
      g.beginPath();
      for (let k = 0; k < 4; k++) {
        let [x, y] = lp[(i + k) % lp.length];
        k ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.lineWidth = w * (0.55 + R() * 0.9), g.strokeStyle = INK4, g.lineCap = "round", g.lineJoin = "round", g.stroke();
    }
  };
  g.fillStyle = "#efd9a8", g.fillRect(0, 0, W, H);
  let skies = ["#f2d6a2", "#f6c9b4", "#cfe3f2", "#6f9ed8", "#2c1b73", "#15122f", "#0b0b12", "#1c1c1c"], froms = [0, 30, 300, 3e3, 1e4, 4e4, 7e4, 1e5], Yf = (fl) => 880 - Math.min(1, Math.log10(1 + fl) / 5) * 740;
  for (let k = 0; k < 7; k++) {
    let yb = k === 0 ? 884 : Yf(froms[k]), yt = k === 6 ? 90 : Yf(froms[k + 1]);
    block(
      [
        [68, yt + (k === 6 ? 0 : 3)],
        [822, yt - 2],
        [828, yb + 2],
        [64, yb]
      ],
      skies[k],
      k === 6 ? 6 : 2.5
    );
  }
  if (floors > 1e4) {
    g.fillStyle = "#fff3d6";
    for (let i = 0; i < 70; i++) {
      let y = 100 + R() * (Yf(1e4) - 104);
      g.beginPath(), g.arc(90 + R() * 720, y, 1 + R() * 2.4, 0, 7), g.fill();
    }
  }
  g.strokeStyle = "rgba(43,26,22,0.18)", g.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    let x = 90 + R() * 700, y = 120 + R() * 700, L2 = 30 + R() * 70;
    g.beginPath(), g.moveTo(x, y), g.lineTo(x + L2 * 0.6, y - L2), g.stroke();
  }
  let px = 450 + (R() - 0.5) * 6;
  block(
    [
      [px - 24, 150],
      [px + 22, 146],
      [px + 26, 880],
      [px - 28, 884]
    ],
    "#8a5a2b",
    5
  ), g.strokeStyle = "rgba(43,26,22,0.45)", g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    let x = px - 18 + R() * 38;
    g.beginPath(), g.moveTo(x, 160 + R() * 40), g.lineTo(x + (R() - 0.5) * 6, 860 - R() * 50), g.stroke();
  }
  let py = 880 - Math.min(1, Math.log10(1 + floors) / 5) * 740, cir = [];
  for (let i = 0; i < 14; i++) {
    let a2 = i / 14 * 6.283, rr = 36 * (0.94 + R() * 0.12);
    cir.push([px + Math.cos(a2) * rr, py + Math.sin(a2) * rr]);
  }
  block(cir, "#f6d23a", 5), g.fillStyle = INK4, g.font = "34px Rye, serif", g.textAlign = "center", g.fillText("*", px + 1, py + 14), block(
    [
      [40, 940],
      [860, 930],
      [866, 1160],
      [34, 1168]
    ],
    "#d9a06a",
    6
  );
  let letters = (txt, cx, y, size, fill, rot, outline = 0) => {
    g.save(), g.translate(cx, y), g.rotate(rot), g.font = `${size}px Rye, serif`, g.textAlign = "left";
    let ws = [...txt].map((ch) => g.measureText(ch).width), x = -[...txt].reduce((a2, ch, i) => a2 + (ch === " " ? size * 0.34 : ws[i]), 0) / 2;
    [...txt].forEach((ch, i) => {
      g.save(), g.translate(x, (R() - 0.5) * size * 0.14), g.rotate((R() - 0.5) * 0.13), g.scale(0.9 + R() * 0.22, 0.92 + R() * 0.16), outline && (g.lineWidth = outline, g.strokeStyle = INK4, g.lineJoin = "round", g.strokeText(ch, 0, 0)), g.fillStyle = "#c0392b", g.globalAlpha = 0.55, g.fillText(ch, 4, 3), g.globalAlpha = 1, g.fillStyle = fill, g.fillText(ch, 0, 0), g.restore(), x += (ch === " " ? size * 0.34 : ws[i]) + (R() - 0.4) * size * 0.06;
    }), g.restore();
  };
  letters("HIGH STRIKER", 450, 76, 54, "#2b3a6a", -0.025), letters(Math.round(floors).toLocaleString("en-US"), 450, 1050, 118, "#fff3d6", 0.012, 15), letters("FLOORS. " + bestRank, 450, 1112, 34, INK4, -8e-3), streak > 1 && letters(`DAY ${streak} IN A ROW`, 450, 1150, 24, INK4, 0.01);
  for (let i = 0; i < 2200; i++)
    g.fillStyle = `rgba(43,26,22,${0.03 + R() * 0.05})`, g.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2);
  g.strokeStyle = INK4, g.lineWidth = 6, g.lineCap = "round";
  let fr = poly(
    [
      [26, 26],
      [W - 28, 24],
      [W - 24, H - 28],
      [28, H - 24],
      [27, 40]
    ],
    4
  );
  g.beginPath(), fr.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)), g.stroke();
  let blob2 = await new Promise((r) => c.toBlob(r, "image/png"));
  if (!blob2) return;
  let file = new File([blob2], "high-striker-score.png", { type: "image/png" }), nav = navigator;
  try {
    if (nav.canShare && nav.canShare({ files: [file] })) {
      await nav.share({ files: [file], title: "HIGH STRIKER 100000" });
      return;
    }
  } catch {
  }
  let a = document.createElement("a");
  a.href = URL.createObjectURL(blob2), a.download = "high-striker-score.png", document.body.appendChild(a), a.click(), a.remove(), setTimeout(() => URL.revokeObjectURL(a.href), 5e3);
}

// src/cameos.ts
import { Container as Container7 } from "pixi.js";
function eyes(c, x, y, k, seed) {
  pen(c, [x - 4 * k, y, x - 4 * k + 0.5, y + 0.4], 2.6, seed), pen(c, [x + 4 * k, y - 0.5, x + 4 * k + 0.5, y], 2.6, seed + 1);
}
function dog(seed) {
  let c = new Container7();
  wash(c, [-20, 0, -24, -18, -14, -30, 4, -28, 14, -18, 16, 0], 12946278, seed), pen(c, [-20, 0, -25, -18, -14, -31, 4, -29, 15, -18, 17, 0], 3, seed + 1);
  let hd = blob(14, -38, 11, 10, seed + 2, 10);
  return wash(c, hd, 12946278, seed + 3), loop(c, hd, 3, seed + 4), wash(c, [20, -44, 30, -36, 24, -30], 8014378, seed + 5), pen(c, [20, -44, 30, -37, 24, -30], 2.4, seed + 6), eyes(c, 15, -40, 1, seed + 7), pen(c, [22, -35, 25, -34], 3.6, seed + 8), pen(c, [-22, -12, -34, -22, -32, -34], 3.4, seed + 9), pen(c, [-8, 0, -8, -10], 2.6, seed + 10), pen(c, [6, 0, 7, -10], 2.6, seed + 11), pen(c, [18, -28, 20, -20, 17, -17], 2, seed + 12, 12075311), c;
}
function stilts(seed) {
  let c = new Container7();
  pen(c, [-8, 0, -8, -90], 4, seed), pen(c, [9, 0, 8, -92], 4, seed + 1), pen(c, [-14, -34, -2, -34], 2.6, seed + 2), pen(c, [3, -36, 15, -36], 2.6, seed + 3);
  for (let i = 0; i < 5; i++)
    pen(c, [-9, -100 + i * 10, 9, -96 + i * 10], 3, seed + 5 + i, i % 2 ? PAL.red : PAL.cream, { over: 0 });
  wash(c, [-14, -100, -17, -140, -8, -164, 8, -164, 17, -140, 14, -100], PAL.teal, seed + 11), pen(c, [-14, -100, -18, -140, -9, -164, 8, -165, 18, -140, 14, -100], 3, seed + 12);
  let hd = blob(0, -178, 10, 11, seed + 13, 10);
  return wash(c, hd, 14264714, seed + 14), loop(c, hd, 3, seed + 15), eyes(c, 0, -179, 0.9, seed + 16), wash(c, [-12, -186, 12, -187, 8, -214, -8, -214], PAL.red, seed + 17), pen(c, [-12, -186, -8, -214, 8, -214, 12, -187], 3, seed + 18), pen(c, [-18, -186, 0, -188, 18, -186], 3, seed + 19), pen(c, [14, -150, 34, -166, 38, -190], 2.8, seed + 20), c;
}
function astronaut(seed) {
  let c = new Container7();
  wash(c, [-17, 0, -20, -30, -14, -52, 14, -52, 20, -30, 17, 0], 15328470, seed), pen(c, [-17, 0, -21, -30, -15, -53, 14, -53, 21, -30, 18, 0], 3.2, seed + 1);
  let hd = blob(0, -70, 16, 16, seed + 2, 12);
  wash(c, hd, 15328470, seed + 3), loop(c, hd, 3.2, seed + 4);
  let vz = blob(1, -70, 10, 9, seed + 5, 9);
  return wash(c, vz, 2574954, seed + 6, 2), loop(c, vz, 2.4, seed + 7), pen(c, [-3, -74, 3, -76], 2, seed + 8, 12572904), pen(c, [-8, -30, 8, -30], 2, seed + 9), wash(c, [-7, -44, 7, -44, 7, -34, -7, -34], PAL.red, seed + 10, 2), pen(c, [-8, 0, -8, -10], 3, seed + 11), pen(c, [8, 0, 9, -10], 3, seed + 12), pen(c, [17, -48, 30, -60, 34, -78], 3, seed + 13), c;
}
function dapperDuck(seed) {
  let c = new Container7(), b = blob(0, -16, 17, 14, seed, 10);
  wash(c, b, 15978307, seed + 1), loop(c, b, 3, seed + 2);
  let hd = blob(12, -34, 9, 9, seed + 3, 9);
  return wash(c, hd, 15978307, seed + 4), loop(c, hd, 3, seed + 5), wash(c, [18, -36, 30, -32, 18, -28], 15038751, seed + 6, 1.5), pen(c, [18, -36, 30, -32, 18, -28], 2.2, seed + 7), eyes(c, 13, -36, 0.8, seed + 8), wash(c, [4, -42, 20, -43, 18, -56, 6, -56], PAL.navy, seed + 9, 2), pen(c, [4, -42, 6, -56, 18, -56, 20, -43], 2.6, seed + 10), pen(c, [0, -4, -1, 4], 2.4, seed + 11, 15038751), pen(c, [8, -4, 9, 4], 2.4, seed + 12, 15038751), c;
}
function crowned(seed) {
  let c = new Container7();
  wash(c, [-14, 0, -16, -30, -11, -56, -2, -62, 8, -61, 14, -55, 17, -30, 14, 0], PAL.mustard, seed), pen(c, [-14, 0, -17, -30, -12, -56, -3, -62, 8, -61, 14, -56, 18, -30, 14, 0], 3.2, seed + 1);
  let hd = blob(1, -75, 11, 12, seed + 2, 10);
  return wash(c, hd, 12946278, seed + 3), loop(c, hd, 3, seed + 4), eyes(c, 1, -76, 1, seed + 5), pen(c, [-3, -69, 1, -66, 6, -69], 2.4, seed + 6), wash(c, [-11, -84, -12, -98, -6, -92, 1, -102, 8, -92, 14, -98, 13, -84], PAL.brass, seed + 7, 2), pen(c, [-11, -84, -12, -98, -6, -92, 1, -102, 8, -92, 14, -98, 13, -84, -11, -84], 2.8, seed + 8), pen(c, [-6, 0, -6, -15], 2.6, seed + 9), pen(c, [7, 0, 8, -14], 2.6, seed + 10), c;
}
function buildCameos() {
  let mk = (at, n, x, y, s, flip = 1) => (n.position.set(x, y), n.scale.set(s * flip, s), { at, node: n });
  return [
    mk(30, dog(7e3), -430, 92, 1.1),
    mk(300, stilts(7100), 360, 40, 0.95),
    mk(3e3, dapperDuck(7200), 262, 70, 1.15, -1),
    mk(1e4, astronaut(7300), -300, 30, 1),
    mk(1e5, crowned(7400), 20, 82, 1.1)
  ];
}

// src/board-view.ts
import { Container as Container8, Graphics as Graphics5 } from "pixi.js";

// src/words.ts
var L = "ABCDEFGHJKLMNPQRSTUVWXYZ", FIRST = L.split(""), SECOND = L.split(""), handleOf = (a, b, n) => `${FIRST[a]}${SECOND[b]} ${n}`;

// src/board.ts
var LIVE = "https://high-striker-100000.pages.dev", LIVE_HOST = "high-striker-100000.pages.dev", base = () => /pages\.dev$|^localhost$|^127\./.test(location.hostname) ? "" : LIVE, boardOff = () => /(^|\.)pages\.dev$/.test(location.hostname) && location.hostname !== LIVE_HOST, rnd = (n) => Math.floor(Math.random() * n);
function ident() {
  try {
    let pid = localStorage.getItem("hs-pid") || "";
    /^[0-9a-f]{16,32}$/.test(pid) || (pid = Array.from(
      crypto.getRandomValues(new Uint8Array(12)),
      (x) => x.toString(16).padStart(2, "0")
    ).join(""), localStorage.setItem("hs-pid", pid));
    let id = JSON.parse(localStorage.getItem("hs-handle") || "null");
    return (!id || !(id.a >= 0 && id.a < FIRST.length && id.b >= 0 && id.b < SECOND.length)) && (id = { a: rnd(FIRST.length), b: rnd(SECOND.length), n: 10 + rnd(90) }, localStorage.setItem("hs-handle", JSON.stringify(id))), { pid, ...id };
  } catch {
    return null;
  }
}
var myHandle = () => {
  let i = ident();
  return i ? handleOf(i.a, i.b, i.n) : "";
};
async function fetchBoard() {
  if (boardOff()) return null;
  try {
    let r = await fetch(base() + "/api/board", { cache: "no-store" });
    if (!r.ok) return null;
    let j = await r.json();
    return { day: j.day || [], all: j.all || [] };
  } catch {
    return null;
  }
}
async function submit(floors) {
  if (boardOff()) return null;
  try {
    let i = ident();
    if (!i || floors < 1) return null;
    let sent = Number(localStorage.getItem("hs-sent") || 0);
    if (floors <= sent) return null;
    let r = await fetch(base() + "/api/board", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: JSON.stringify({ pid: i.pid, a: i.a, b: i.b, n: i.n, floors: Math.floor(floors) })
    });
    if (!r.ok) return null;
    localStorage.setItem("hs-sent", String(Math.floor(floors)));
    let j = await r.json();
    return { day: j.day || [], all: j.all || [] };
  } catch {
    return null;
  }
}

// src/board-view.ts
function hits(c, e, pad = 14) {
  let b = c.getBounds();
  return c.visible && e.clientX > b.x - pad && e.clientX < b.x + b.width + pad && e.clientY > b.y - pad && e.clientY < b.y + b.height + pad;
}
var BoardView = class {
  constructor() {
    __publicField(this, "view", new Container8());
    __publicField(this, "tab", "day");
    __publicField(this, "data", null);
    __publicField(this, "status", "load");
    __publicField(this, "tabButtons", []);
    this.view.visible = !1;
  }
  get visible() {
    return this.view.visible;
  }
  draw() {
    this.view.removeChildren().forEach((c) => c.destroy({ children: !0 }));
    let dim = new Graphics5();
    dim.rect(-720, -1280, 720 * 3, 1280 * 3).fill({ color: 1708064, alpha: 0.82 }), this.view.addChild(dim);
    let card = new Container8();
    card.position.set(720 / 2, 1280 / 2);
    {
      let cp = [-300, -470, 296, -476, 304, 0, 298, 470, -296, 476, -304, 10];
      wash(card, cp, PAL.cream, 901, 6);
      for (let k = 0; k < cp.length; k += 2) {
        let j = (k + 2) % cp.length;
        pen(
          card,
          [cp[k], cp[k + 1], (cp[k] + cp[j]) / 2 + 2, (cp[k + 1] + cp[j + 1]) / 2 - 2, cp[j], cp[j + 1]],
          6,
          902 + k
        );
      }
    }
    card.addChild(Object.assign(plain("TOP SCORES", 50, PAL.red, "Rye", 0, INK, 5), { y: -410 })), this.tabButtons.length = 0, ["day", "all"].forEach((k, i) => {
      let t = new Container8();
      t.position.set(i ? 130 : -130, -330);
      let on = this.tab === k;
      {
        let tp = [-110, -22, 108, -26, 114, 2, 106, 24, -108, 26, -116, 0];
        wash(t, tp, on ? PAL.mustard : PAL.cream2, 910 + i, 3);
        for (let k2 = 0; k2 < tp.length; k2 += 2) {
          let j = (k2 + 2) % tp.length;
          pen(t, [tp[k2], tp[k2 + 1], tp[j], tp[j + 1]], on ? 4 : 3, 920 + i * 20 + k2);
        }
      }
      t.addChild(plain(k === "day" ? "TODAY" : "ALL TIME", 26, PAL.navy, "Rye", 0, 16774102, 0)), t.k = k, card.addChild(t), this.tabButtons.push(t);
    });
    let rows = this.data ? this.data[this.tab].slice(0, 10) : [];
    (this.status !== "ok" || !rows.length) && card.addChild(
      Object.assign(
        plain(
          this.status === "load" ? "LISTENING..." : this.status === "off" ? "PRACTICE BUILD. SCORES STAY ON THIS DEVICE." : this.status === "fail" ? "CAN'T REACH THE BOARD." : "NO SCORES YET.",
          28,
          PAL.navy,
          "Rye",
          440,
          16774102,
          0
        ),
        { y: 0 }
      )
    );
    let me = myHandle();
    rows.forEach((r, i) => {
      let y = -250 + i * 56 + (i % 2 ? 1 : -1);
      if (r.h === me) {
        let hl = new Graphics5();
        hl.rect(-270, y - 24, 540, 48).fill({ color: 16175674, alpha: 0.55 }), card.addChild(hl);
      }
      let a = plain(`${i + 1}`, 26, PAL.red, "Rye", 0, INK, 0);
      a.anchor.set(0, 0.5), a.position.set(-270, y);
      let b = plain(r.h, 24, PAL.navy, "Rye", 0, INK, 0);
      b.anchor.set(0, 0.5), b.position.set(-215, y);
      let c = plain(r.s.toLocaleString("en-US"), 26, PAL.navy, "Rye", 0, INK, 0);
      c.anchor.set(1, 0.5), c.position.set(270, y), card.addChild(a, b, c);
    }), card.addChild(
      Object.assign(plain("TAP OUTSIDE TO CLOSE", 20, PAL.navy, "Rye", 0, INK, 0), { y: 430, alpha: 0.7 })
    ), this.view.addChild(card), this.view.card = card;
  }
  async open() {
    if (this.view.visible = !0, this.data = null, boardOff()) {
      this.status = "off", this.draw();
      return;
    }
    this.status = "load", this.draw();
    let d = await fetchBoard();
    this.view.visible && (this.data = d, this.status = d ? "ok" : "fail", this.draw());
  }
  // A score list that came back after a submit.
  show(d) {
    this.data = d, this.status = "ok", this.view.visible && this.draw();
  }
  // Handles a tap while the overlay is open: switches tab, ignores taps on the card, closes otherwise.
  press(e) {
    if (e) {
      let hit = this.tabButtons.find((t) => hits(t, e));
      if (hit) {
        this.tab = hit.k, this.draw();
        return;
      }
      let cb = this.view.card.getBounds();
      if (e.clientX > cb.x && e.clientX < cb.x + cb.width && e.clientY > cb.y && e.clientY < cb.y + cb.height)
        return;
    }
    this.view.visible = !1;
  }
};

// src/buttons.ts
import { Container as Container9 } from "pixi.js";
function plateButton(outline, paint, caption) {
  let button = new Container9();
  return shape(button, outline, paint.fill, {
    seed: paint.seed,
    amp: 2,
    w: 4.5,
    shade: paint.shade,
    light: paint.light
  }), button.addChild(caption), button.visible = !1, button;
}
function buildShareButton() {
  let outline = [-92, -22, 90, -26, 96, 2, 88, 24, -90, 26, -98, 0], caption = plain("SHARE CARD", 26, PAL.navy, "Rye", 0, 16774102, 0);
  return plateButton(outline, { fill: PAL.mustard, shade: 10119700, light: 16773296, seed: 555 }, caption);
}
function buildBoardButton() {
  let outline = [-80, -20, 78, -24, 84, 2, 76, 22, -78, 24, -86, 0], caption = plain("BOARD", 26, PAL.cream, "Rye", 0, INK, 4);
  return plateButton(outline, { fill: PAL.teal, shade: 1002058, light: 10477784, seed: 777 }, caption);
}

// src/hud.ts
import { Container as Container10, Graphics as Graphics6 } from "pixi.js";
var PLATE_Y = 1120, METER_LEFT = 40, METER_WIDTH = 640, LOUD_LEVEL = 0.85, MEDIUM_LEVEL = 0.5, COLOR_LOUD = 14242639, COLOR_MEDIUM = 16175674, COLOR_QUIET = 5813096;
function buildTrough() {
  let trough = new Container10(), outline = [
    30,
    1168,
    720 / 2,
    1171,
    689,
    1167,
    692,
    1188,
    688,
    1207,
    720 / 2 + 40,
    1204,
    33,
    1208,
    27,
    1188
  ];
  shape(trough, outline, 3810848, { seed: 41, amp: 3.4, w: 6, shade: 2101776, light: 6965818, off: 2 });
  let r = rng(43), details = new Graphics6();
  for (let nailX of [46 + r() * 8, 668 + r() * 8])
    details.circle(nailX, 1188 + (r() - 0.5) * 6, 3).fill(1575946), details.circle(nailX - 0.8, 1280 - 92.8, 3).stroke({ width: 1.1, color: 6965818 });
  for (let i = 0; i < 6; i++) {
    let x = 60 + r() * 580, y = 1172 + r() * 30;
    details.moveTo(x, y).lineTo(x + 30 + r() * 60, y + (r() - 0.5) * 5);
  }
  return details.stroke({ width: 1.4, color: 2101776, alpha: 0.8, cap: "round" }), trough.addChild(details), trough;
}
var Hud = class {
  constructor() {
    __publicField(this, "view", new Container10());
    __publicField(this, "counter");
    __publicField(this, "sub");
    __publicField(this, "biomeTxt");
    __publicField(this, "prompt");
    __publicField(this, "small");
    __publicField(this, "plate", new Container10());
    __publicField(this, "best");
    __publicField(this, "meterBack", buildTrough());
    __publicField(this, "meter", new Graphics6());
    __publicField(this, "plateKey", "");
    this.counter = label("0", 120, 16774102, INK, 14), this.counter.position.set(720 / 2, 120), this.counter.rotation = -0.022, this.sub = label("FLOORS", 36, 16175674, INK, 8), this.sub.position.set(720 / 2, 200), this.sub.rotation = 0.015, this.biomeTxt = label("", 34, 16774102, INK, 7), this.biomeTxt.position.set(720 / 2, 250), this.prompt = plain("", 64, PAL.red, "Rye", 560), this.small = plain("", 26, PAL.navy, "Rye", 520), this.plate.position.set(720 / 2, PLATE_Y), this.best = label("", 25, 16175674, INK, 6), this.best.position.set(720 / 2, 1244), this.view.addChild(this.counter, this.sub, this.biomeTxt, this.plate, this.best);
  }
  // the meter goes on top of whatever was added after the readouts
  addMeter() {
    this.view.addChild(this.meterBack, this.meter);
  }
  setText(big, little = "") {
    this.prompt.text = big, this.small.text = little;
  }
  setSize(n) {
    this.prompt.style.fontSize !== n && (this.prompt.style.fontSize = n);
  }
  // rebuild the ticket only when its text or size changed
  layoutPlate() {
    let { prompt, small, plate } = this, key = prompt.text + "|" + small.text + "|" + prompt.style.fontSize;
    if (key === this.plateKey || (this.plateKey = key, plate.removeChildren().forEach((c) => {
      c !== prompt && c !== small && c.destroy({ children: !0 });
    }), !prompt.text)) return;
    let ph = prompt.height, sh = small.text ? small.height : 0, h = ph + sh + (sh ? 56 : 40), w = Math.max(360, Math.min(640, Math.max(prompt.width, small.width) + 96)), top = -h / 2, n = 14, pts = [-w / 2, top, w / 2, top, w / 2, -n + top + h / 2 - 8];
    pts.push(
      w / 2 - n,
      top + h / 2,
      w / 2,
      top + h / 2 + 8,
      w / 2,
      top + h,
      -w / 2,
      top + h,
      -w / 2,
      top + h / 2 + 8,
      -w / 2 + n,
      top + h / 2,
      -w / 2,
      top + h / 2 - 8
    ), shape(plate, pts, PAL.cream, { seed: 321, amp: 2.4, w: 6, shade: 9071162, light: 16777215 }), shape(
      plate,
      [-w / 2 + 14, top + 12, w / 2 - 14, top + 12, w / 2 - 14, top + h - 12, -w / 2 + 14, top + h - 12],
      PAL.cream,
      { seed: 322, amp: 1.2, w: 2.2, off: 0 }
    ), prompt.position.set(0, top + 22 + ph / 2), small.position.set(0, top + 22 + ph + 14 + sh / 2), plate.addChild(prompt, small);
  }
  drawMeter(level, show) {
    let { meter } = this;
    if (meter.clear(), show) {
      let w = METER_WIDTH * Math.min(1, level), col = level > LOUD_LEVEL ? COLOR_LOUD : level > MEDIUM_LEVEL ? COLOR_MEDIUM : COLOR_QUIET;
      if (w > 4) {
        let x1 = METER_LEFT + w;
        meter.poly([
          40,
          1177,
          x1 * 0.5 + 20,
          1175,
          x1,
          1178,
          x1 + 2,
          1188,
          x1 - 1,
          1198,
          x1 * 0.5 + 18,
          1200,
          41,
          1199,
          38,
          1188
        ]).fill(col);
      }
    }
    this.meterBack.visible = show;
  }
  // painted ribbons slide out of the way of the big counter and the mic meter
  clearBanners(world) {
    let { counter, sub, meterBack } = this, cb = counter.getBounds(), sb = sub.getBounds(), mb = meterBack.getBounds(), bands = [];
    counter.visible && bands.push([cb.y - 30, Math.max(cb.y + cb.height, sb.y + sb.height) + 30]), meterBack.visible && bands.push([mb.y - 26, mb.y + mb.height + 26]);
    for (let ch of world.children) {
      if (ch.label !== "banner") continue;
      let gy = ch.getGlobalPosition().y, d = 99;
      for (let [t, bt] of bands) d = Math.min(d, gy < t ? t - gy : gy > bt ? gy - bt : 0);
      ch.alpha = Math.max(0, Math.min(1, (d - 4) / 10));
    }
  }
};

// src/pennant.ts
import { Container as Container11 } from "pixi.js";
function buildPennant() {
  let flag = new Container11(), cloth = new Container11();
  pen(cloth, [0, 0, 1, -50, -1, -100], 4, 91);
  let points = [2, -100, 70, -88, 56, -76, 72, -62, 2, -56];
  wash(cloth, points, PAL.red, 92, 3), loop(cloth, points, 3, 93);
  let text = plain("BEST", 22, 16774102, "Rye", 0, INK, 5);
  return text.position.set(32, -78), text.rotation = 0.06, cloth.addChild(text), cloth.position.set(26, 0), flag.addChild(cloth), flag;
}

// src/backdrop.ts
var BANDS = 7, EDGE_STEP = 40, STAR_FADE_START = 0.78, STAR_FADE_LENGTH = 0.12, mix = (a, b, t) => a + (b - a) * t;
function drawBackdrop(bg, stars, alt, W, H) {
  let { top, bottom } = skyAt(alt);
  bg.clear();
  let r1 = top >> 16 & 255, g1 = top >> 8 & 255, b1 = top & 255, r2 = bottom >> 16 & 255, g2 = bottom >> 8 & 255, b2 = bottom & 255;
  for (let i = 0; i < BANDS; i++) {
    let t = i / (BANDS - 1), color = mix(r1, r2, t) << 16 | mix(g1, g2, t) << 8 | mix(b1, b2, t) | 0, y0 = i === 0 ? -EDGE_STEP : H / BANDS * i, points = [0, y0];
    for (let x = 0; x <= W + EDGE_STEP; x += EDGE_STEP) {
      let wobble2 = Math.sin(x * 0.013 + i * 2.1) * (5.5 + i * 2.3 % 6) + Math.sin(x * (0.031 + i * 5e-3) + i) * 4;
      points.push(x, y0 + wobble2);
    }
    points.push(W + EDGE_STEP, H + 10, 0, H + 10), bg.poly(points).fill(color);
  }
  stars.alpha = Math.max(0, Math.min(1, (alt - STAR_FADE_START) / STAR_FADE_LENGTH));
}

// src/puck.ts
import { Container as Container12, Graphics as Graphics7 } from "pixi.js";
function buildPuck() {
  let puck = new Container12(), shadow = new Graphics7();
  shadow.poly(blob(5, 7, 34, 33, 11, 14)).fill({ color: INK, alpha: 0.35 }), puck.addChild(shadow);
  let outer = blob(0, 0, 34, 33.2, 12, 16);
  wash(puck, outer, 14458156, 13, 2), loop(puck, outer, 7, 14);
  let inner = blob(0.5, -0.5, 22, 21.2, 15, 14);
  wash(puck, inner, 15777866, 16, 1.5), loop(puck, inner, 3.5, 17);
  let STAR_POINTS = 10, random = rng(18), star = [];
  for (let i = 0; i < STAR_POINTS; i++) {
    let angle = -Math.PI / 2 + i / STAR_POINTS * Math.PI * 2 + (random() - 0.5) * 0.09, radius = (i % 2 ? 6 : 14) * (0.85 + random() * 0.3);
    star.push(1 + Math.cos(angle) * radius, -0.5 + Math.sin(angle) * radius);
  }
  return wash(puck, star, 12075311, 19, 1), loop(puck, star, 3, 20), pen(puck, [-19, 12, -24, 2, -21, -10, -13, -18], 3, 21, 16773816, { over: 0 }), puck;
}

// src/grain.ts
import { Graphics as Graphics8, Texture, TilingSprite } from "pixi.js";
var CREAM = 16774102;
function buildStars() {
  let seed = 99, random = () => (seed = seed * 16807 % 2147483647) / 2147483647, stars = new Graphics8();
  for (let i = 0; i < 160; i++)
    stars.circle(random() * 1600 - 440, random() * 2400 - 560, 1 + random() * 3).fill(CREAM);
  return stars;
}
function noiseTexture(size, base2, spread) {
  let canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  let g = canvas.getContext("2d"), image = g.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    let v = base2 + Math.random() * spread;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = v, image.data[i + 3] = 255;
  }
  return g.putImageData(image, 0, 0), Texture.from(canvas);
}
function multiplyLayer(texture, alpha) {
  let layer = new TilingSprite({ texture, width: 10, height: 10 });
  return layer.alpha = alpha, layer.blendMode = "multiply", layer;
}
function addPaperGrain(stage) {
  let grain = multiplyLayer(noiseTexture(192, 90, 120), 0.09);
  stage.addChild(grain);
  let blot = multiplyLayer(noiseTexture(64, 150, 105), 0.1);
  return blot.tileScale.set(7), stage.addChild(blot), [grain, blot];
}

// src/main.ts
var CULL_MARGIN = 200, QUIET_DB = -46, SCREAM_DB = -6, SETTLE_SECONDS = 0.8, NO_AMBIENT_DB = -70, MAX_AMBIENT_DB = -18, HEARD_MARGIN_DB = 6, START_LEVEL = 0.2, SUSTAIN_LEVEL = 0.18, SUSTAIN_SECONDS = 1.8, END_QUIET_SECONDS = 0.35, MAX_CHARGE_SECONDS = 3.2, HANG_SECONDS = 0.7, FALL_SECONDS = 1.1, MIC_TIMEOUT_MS = 15e3, BELL_RING_MS = 4500, MAX_FRAME = 0.05, CLIMB_EASE = 7, COUNTER_EASE = 12, CAMERA_EASE = 8;
async function boot() {
  let w = window, step = (s) => w.hsStep?.(s), fontsReady = Promise.race([
    Promise.all([document.fonts.load("48px Rye"), document.fonts.load('48px "Bowlby One"')]).catch(
      () => {
      }
    ),
    new Promise((res) => setTimeout(res, 4e3))
  ]);
  step("STARTING THE RENDERER");
  let app = new Application();
  await Promise.race([
    app.init({
      resizeTo: window,
      background: 1773332,
      antialias: !0,
      resolution: Math.min(window.devicePixelRatio || 1, 1.5),
      autoDensity: !0,
      preference: "webgl",
      autoStart: !1
      // no frames until the scene is built
    }),
    new Promise((_, rej) => setTimeout(() => rej(new Error("THE RENDERER DID NOT START")), 1e4))
  ]), document.getElementById("app").appendChild(app.canvas), await fontsReady, step("BUILDING THE SCENE");
  let bg = new Graphics9(), stars = new Container14(), root = new Container14(), world = buildWorld(), wroot = new Container14();
  app.stage.addChild(bg, stars, wroot, root), wroot.addChild(world);
  let markCull = (c, depth) => {
    c.children.forEach((k) => {
      k.cullable = !0, depth > 0 && k instanceof Container14 && markCull(k, depth - 1);
    });
  };
  markCull(world, 1);
  let starG = buildStars();
  stars.addChild(starG), stars.alpha = 0;
  let [grain, blot] = addPaperGrain(app.stage), puck = buildPuck();
  world.addChild(puck);
  let hud = new Hud();
  root.addChild(hud.view);
  let { counter, sub, biomeTxt, prompt, small, plate, best, meterBack } = hud, setText = (big, little = "") => hud.setText(big, little), setSize = (n) => hud.setSize(n), shareBtn = buildShareButton(), boardBtn = buildBoardButton(), boardOverlay = new BoardView();
  hud.view.addChild(shareBtn, boardBtn), hud.addMeter(), hud.view.addChild(boardOverlay.view);
  let state = "start", ctx = null, snd = null, lastBi = -1, mic = new Mic(), micOk = !1, lo = QUIET_DB, hi = SCREAM_DB, settleT = 0, ambient = NO_AMBIENT_DB;
  localStorage.removeItem("hs-cal");
  let heard = () => mic.db > ambient + HEARD_MARGIN_DB, bestFloors = Number(localStorage.getItem("hs-best") || 0), streak = touchStreak(), mark = dailyMark(), refreshBest = () => {
    let mk = dailyBeaten() ? "TODAY'S MARK BEATEN" : `TODAY'S MARK ${mark.toLocaleString("en-US")}`;
    best.text = (bestFloors ? `BEST ${bestFloors.toLocaleString("en-US")}. ` : "") + mk + (streak > 1 ? `. DAY ${streak}` : ""), flag.visible = bestFloors > 0;
    for (let cm of cameos) cm.node.visible = bestFloors >= cm.at;
    flag.y = yOfAlt(altOf(bestFloors)) - 120;
  }, cameos = buildCameos();
  cameos.forEach((cm) => world.addChild(cm.node));
  let flag = buildPennant();
  world.addChild(flag), refreshBest();
  let effort = 0, tAbove = 0, quietT = 0, chargeT = 0, floors = 0, shownFloors = 0, altNow = 0, camAlt = 0, hangT = 0, fallT = 0, fallFrom = 0, level = 0, shake = 0, lastResult = 0, norm = (db) => Math.max(0, Math.min(1.15, (db - lo) / (hi - lo))), fmt = (n) => Math.round(n).toLocaleString("en-US");
  function toReady() {
    state = "ready", effort = tAbove = quietT = chargeT = 0, floors = 0, altNow = 0, fallT = 0, setText("GO", "YELL INTO THE MIC. HOLD IT.");
  }
  let micReleased = !1, lastCtx = null, closeTimer = 0;
  function releaseMic(closeNow) {
    mic.stop(), micOk && (micReleased = !0);
    let c = ctx;
    if (!c) return;
    lastCtx = c;
    let shut = () => {
      ctx === c && micReleased && (ctx = null, snd = null), c.close().catch(() => {
      });
    };
    clearTimeout(closeTimer), closeNow ? shut() : closeTimer = window.setTimeout(shut, BELL_RING_MS);
  }
  function leave() {
    asking || !micOk || micReleased || ((state === "ready" || state === "charge" || state === "hang" || state === "fall") && (state = "start", floors = 0, shownFloors = 0, altNow = 0, fallFrom = 0, hangT = 0, fallT = 0, setText("TAP TO START", "ALLOW THE MIC, THEN YELL.")), releaseMic(!0));
  }
  window.addEventListener("pagehide", leave), window.addEventListener("blur", leave), document.addEventListener("visibilitychange", () => {
    document.hidden && leave();
  });
  let asking = !1;
  async function begin() {
    if (!asking) {
      if (asking = !0, clearTimeout(closeTimer), ctx && micReleased) {
        let old = ctx;
        ctx = null, snd = null, old.close().catch(() => {
        });
      }
      ctx || (ctx = makeContext(), snd = new Sound(ctx)), await unlock(ctx);
      try {
        setText("ALLOW THE MIC", "YOUR BROWSER WILL ASK. TAP ALLOW."), await Promise.race([
          mic.start(ctx),
          new Promise((_, rej) => setTimeout(() => rej(new Error("mic timeout")), MIC_TIMEOUT_MS))
        ]), micOk = !0, micReleased = !1, ambient = NO_AMBIENT_DB, settleT = SETTLE_SECONDS, toReady();
      } catch {
        micOk = !1, state = "start", setText("NO MIC", "THIS GAME RUNS ON YOUR VOICE. ALLOW THE MIC, THEN TAP.");
      } finally {
        asking = !1;
      }
    }
  }
  function press(e) {
    if (boardOverlay.visible) {
      boardOverlay.press(e);
      return;
    }
    if ((state === "result" || state === "start") && e && hits(boardBtn, e)) {
      boardOverlay.open();
      return;
    }
    if (state === "result" && e && shareBtn.visible && (() => {
      let b = shareBtn.getBounds();
      return e.clientX > b.x - 14 && e.clientX < b.x + b.width + 14 && e.clientY > b.y - 14 && e.clientY < b.y + b.height + 14;
    })()) {
      shareCard(lastResult, rankOf(lastResult), streak);
      return;
    }
    state === "start" ? begin() : state === "result" && (micReleased ? begin() : toReady());
  }
  window.addEventListener("pointerdown", (e) => press(e)), window.addEventListener("keydown", (e) => {
    e.code === "Space" && (e.preventDefault(), e.repeat || press());
  }), document.addEventListener("visibilitychange", () => {
    !document.hidden && ctx && unlock(ctx);
  }), setText("TAP TO START", "ALLOW THE MIC, THEN YELL."), prompt.style.fontSize = 60, counter.visible = !1, sub.visible = !1;
  function layout() {
    let s = Math.min(app.screen.width / 720, app.screen.height / 1280);
    root.scale.set(s), root.position.set((app.screen.width - 720 * s) / 2, (app.screen.height - 1280 * s) / 2);
    let W = app.screen.width, H = app.screen.height, asp = W / H, t = Math.max(0, Math.min(1, (asp - 0.5625) / 0.6)), Hv = 1280 - 260 * t, sw = Math.min(W / 720, H / Hv);
    wroot.scale.set(sw), wroot.x = W / 2, wroot.y = W / 720 < H / Hv ? (H - 1280 * sw) / 2 + 1280 * 0.66 * sw : H * (0.66 + 0.16 * t);
    let sg = world.sign;
    sg && (sg.y = Math.max(-790, (78 - wroot.y) / sw)), plate.y = (H * (1 - 0.2 - 0.4 * t) - root.y) / s, best.y = (H - 30 * s - root.y) / s, grain.width = app.screen.width, grain.height = app.screen.height, blot.width = app.screen.width, blot.height = app.screen.height;
  }
  app.renderer.on("resize", layout), layout();
  function cullOffscreen() {
    Culler.shared.cull(
      app.stage,
      new Rectangle(
        -CULL_MARGIN,
        -CULL_MARGIN,
        app.screen.width + 2 * CULL_MARGIN,
        app.screen.height + 2 * CULL_MARGIN
      ),
      !1
    );
  }
  function readMic() {
    micOk && mic.ready ? level = norm(mic.sample()) : level = 0, micOk && !mic.ready && state !== "start" && !micReleased && (micOk = !1, state = "start", floors = 0, shownFloors = 0, altNow = 0, setText("MIC LOST", "PLUG IT IN OR ALLOW IT, THEN TAP."));
  }
  function trackRoomLevel(dt) {
    if (micOk && mic.ready && state !== "charge" && state !== "hang" && state !== "fall") {
      let d = mic.db;
      settleT > 0 ? (settleT -= dt, ambient = settleT > 0.5 ? Math.min(MAX_AMBIENT_DB, d) : Math.min(MAX_AMBIENT_DB, d < ambient ? d : ambient + Math.min(d - ambient, 20 * dt))) : ambient = d < ambient ? ambient + (d - ambient) * Math.min(1, dt * 3) : Math.min(MAX_AMBIENT_DB, ambient + Math.min(d - ambient, 3 * dt));
    }
  }
  function maybeStartCharge() {
    state === "ready" && settleT <= 0 && level > START_LEVEL && micOk && heard() && (state = "charge", chargeT = 0, tAbove = 0, quietT = 0, effort = 0, setText("", ""), snd?.whoosh(3.2, 0.9));
  }
  function stepCharge(dt) {
    if (state === "charge") {
      chargeT += dt, level > SUSTAIN_LEVEL && micOk && heard() ? (tAbove += dt, quietT = 0) : quietT += dt;
      let sustain = Math.min(1, tAbove / SUSTAIN_SECONDS), e = Math.min(1.1, level * 0.72 + level * sustain * 0.28 + (level > 1 ? (level - 1) * 0.4 : 0));
      effort = Math.max(effort, e);
      let target = Math.min(1e5, Math.max(0, floorsOf(Math.min(1, effort)) - 1));
      floors = Math.max(floors, target), altNow += (altOf(floors) - altNow) * Math.min(1, dt * CLIMB_EASE), snd?.climb(altNow, !0);
      let bi = BIOMES.indexOf(biomeAt(floors));
      bi !== lastBi && (bi > lastBi && lastBi >= 0 && snd?.chime(bi), lastBi = bi), (quietT > END_QUIET_SECONDS || chargeT > MAX_CHARGE_SECONDS) && (state = "hang", hangT = 0);
    }
  }
  function finishRun(f, title3, lead, tail) {
    f > bestFloors && (bestFloors = f, localStorage.setItem("hs-best", String(f)), refreshBest()), state = "result";
    let extra = "";
    f >= mark && !dailyBeaten() && (setDailyBeaten(), refreshBest(), extra = "TODAY'S MARK BEATEN. "), setText(title3, `${lead}${extra}${tail}`), lastResult = f, micOk && releaseMic(!1), submit(f).then((d) => {
      d && boardOverlay.show(d);
    });
  }
  function stepHang(dt) {
    state === "hang" && (hangT += dt, altNow += (altOf(floors) - altNow) * Math.min(1, dt * CLIMB_EASE), hangT > HANG_SECONDS && (floors >= 99999 ? (floors = 1e5, snd?.bell(7), shake = 1.4, finishRun(1e5, "THE BELL", `YOU HIT ${fmt(1e5)}. `, "TAP TO GO AGAIN.")) : (state = "fall", fallT = 0, fallFrom = altNow, snd?.fall())));
  }
  function stepFall(dt) {
    if (state === "fall") {
      fallT += dt;
      let k = Math.min(1, fallT / FALL_SECONDS);
      if (altNow = fallFrom * (1 - k * k), k >= 1) {
        let f = Math.floor(floors);
        finishRun(f, fmt(f), "", `${rankOf(f)}. TAP TO TRY AGAIN.`), setSize(84);
      }
    }
  }
  function updateHud(dt) {
    shownFloors += (floors - shownFloors) * Math.min(1, dt * COUNTER_EASE);
    let live = state === "charge" || state === "hang" || state === "fall" || state === "result";
    counter.visible = sub.visible = live && state !== "result";
    let ct = fmt(state === "fall" ? floorsOf(altNow) : shownFloors);
    counter.text !== ct && (counter.text = ct), state !== "result" && setSize(state === "start" ? 60 : 56), hud.clearBanners(world), shareBtn.visible = state === "result", plate.pivot.y = state === "ready" ? 56 : 0, shareBtn.position.set(720 / 2, plate.y + 188), boardBtn.visible = (state === "result" || state === "start") && !boardOverlay.visible, boardBtn.position.set(720 / 2, plate.y + (state === "result" ? 252 : 162)), hud.layoutPlate(), plate.visible = prompt.text !== "" && state !== "charge" && state !== "hang" && state !== "fall", hud.drawMeter(level, state === "ready" || state === "charge" || state === "hang");
  }
  function moveCamera(dt) {
    camAlt += (altNow - camAlt) * Math.min(1, dt * CAMERA_EASE), world.y = camAlt * WORLD_H, puck.y = yOfAlt(altNow) - 34 - 160, puck.x = Math.sin(performance.now() / 90) * (state === "charge" ? level * 6 : 0), puck.rotation += dt * (state === "charge" ? 6 : 0.5), shake > 0 ? (shake -= dt, world.x = (Math.random() - 0.5) * 24 * shake) : world.x = 0;
  }
  let last = performance.now();
  app.ticker.add(() => {
    cullOffscreen();
    let now = performance.now(), dt = Math.min(MAX_FRAME, (now - last) / 1e3);
    last = now, readMic(), trackRoomLevel(dt), maybeStartCharge(), stepCharge(dt), state !== "charge" && snd?.climb(0, !1), state === "ready" && (lastBi = -1), stepHang(dt), stepFall(dt), updateHud(dt), moveCamera(dt), drawBackdrop(bg, stars, camAlt, app.screen.width, app.screen.height);
  });
  let demo = Number(new URLSearchParams(location.search).get("demo"));
  demo > 0 && location.hostname === "localhost" && (state = "hang", hangT = -999, floors = demo, shownFloors = demo, altNow = camAlt = altOf(demo), setText("", ""), micOk = !1), app.start();
  let sp = document.getElementById("splash");
  sp && (sp.style.opacity = "0", setTimeout(() => sp.remove(), 300)), window.hsBoot = !0;
  try {
    sessionStorage.removeItem("hs-retry");
  } catch {
  }
}
boot().catch((e) => {
  let w = window;
  w.hsStuck && w.hsStuck(e instanceof Error ? e.message : String(e));
});
