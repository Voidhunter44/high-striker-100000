// All sound is synthesized in the browser. No samples, nothing downloaded.
export class Sound {
    constructor(ctx) {
        this.ctx = ctx;
        this.verb = null;
        this.climbO = null;
        this.climbO2 = null;
        this.climbG = null;
    }
    tone(freq, t0, dur, gain, type = 'sine', detune = 0) {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = type;
        o.frequency.value = freq;
        o.detune.value = detune;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g).connect(this.ctx.destination);
        o.start(t0);
        o.stop(t0 + dur + 0.05);
    }
    // a small room tail, built once from decaying noise, so the bell is not bone dry
    room() {
        if (this.verb)
            return this.verb;
        const sr = this.ctx.sampleRate, len = Math.floor(sr * 1.1);
        const ir = this.ctx.createBuffer(2, len, sr);
        for (let c = 0; c < 2; c++) {
            const d = ir.getChannelData(c);
            for (let i = 0; i < len; i++)
                d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
        }
        const v = this.ctx.createConvolver();
        v.buffer = ir;
        v.connect(this.ctx.destination);
        return (this.verb = v);
    }
    // One strike of a brass bell: a click, then inharmonic partials that each die at their own pace.
    // Pitch, strength and decay shift a little on every hit, so no two ring the same.
    strike(t, f0, vel) {
        const R = (a, b) => a + Math.random() * (b - a);
        const out = this.ctx.createGain();
        out.gain.value = 0.3 * vel;
        out.connect(this.ctx.destination);
        const wet = this.ctx.createGain();
        wet.gain.value = 0.28;
        out.connect(wet).connect(this.room());
        // [ratio to the bell's pitch, level, ring time in s]
        const parts = [
            [0.5, 0.35, 3.2],
            [1, 1, 2.6],
            [1.19, 0.55, 2.1],
            [1.5, 0.3, 1.6],
            [2, 0.5, 1.5],
            [2.53, 0.28, 1.0],
            [3.01, 0.22, 0.8],
            [4.16, 0.16, 0.5],
            [5.43, 0.12, 0.34],
            [6.8, 0.07, 0.22],
        ];
        for (const [r, lv, ring] of parts) {
            // each partial is two slightly mistuned voices, which makes the slow shimmer a real bell has
            for (const mis of [0, R(1.5, 4.5)]) {
                const o = this.ctx.createOscillator();
                o.type = 'sine';
                o.frequency.value = f0 * r * R(0.997, 1.003);
                o.detune.value = mis;
                const g = this.ctx.createGain();
                const peak = lv * R(0.7, 1.15) * (mis ? 0.6 : 1) * 0.5;
                const dur = ring * R(0.85, 1.15);
                g.gain.setValueAtTime(0.0001, t);
                g.gain.linearRampToValueAtTime(peak, t + 0.002);
                g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
                o.connect(g).connect(out);
                o.start(t);
                o.stop(t + dur + 0.05);
            }
        }
        // the clapper hitting metal
        const n = Math.floor(this.ctx.sampleRate * 0.03);
        const nb = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = nb.getChannelData(0);
        for (let i = 0; i < n; i++)
            d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
        const src = this.ctx.createBufferSource();
        src.buffer = nb;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = R(2400, 3600);
        bp.Q.value = 0.9;
        const ng = this.ctx.createGain();
        ng.gain.value = 0.9 * vel;
        src.connect(bp).connect(ng).connect(out);
        src.start(t);
    }
    // Carnival bell. More layers means more strikes, ringing over each other.
    bell(layers = 0) {
        const t = this.ctx.currentTime;
        const f0 = 784 * Math.pow(2, (Math.random() - 0.5) * 0.04);
        const hits = layers > 3 ? 4 : 1;
        let at = 0;
        for (let h = 0; h < hits; h++) {
            this.strike(t + at, f0 * (h % 2 ? 1.003 : 1), 1 - h * 0.16);
            at += 0.28 + Math.random() * 0.22;
        }
    }
    // rising whoosh while the puck flies
    whoosh(dur, intensity) {
        const t = this.ctx.currentTime;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const nb = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = nb.getChannelData(0);
        for (let i = 0; i < len; i++)
            d[i] = Math.random() * 2 - 1;
        const src = this.ctx.createBufferSource();
        src.buffer = nb;
        const f = this.ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.Q.value = 2;
        f.frequency.setValueAtTime(300, t);
        f.frequency.exponentialRampToValueAtTime(300 + 4000 * intensity, t + dur);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5 * intensity + 0.05, t + dur * 0.8);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f).connect(g).connect(this.ctx.destination);
        src.start(t);
    }
    // sad trombone-ish drop when the puck falls short
    fall() {
        const t = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(330, t);
        o.frequency.exponentialRampToValueAtTime(70, t + 0.9);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.18, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 900;
        o.connect(lp).connect(g).connect(this.ctx.destination);
        o.start(t);
        o.stop(t + 1);
    }
    tick() {
        this.tone(1500, this.ctx.currentTime, 0.05, 0.08, 'square');
    }
    // a wobbly sideshow-whistle that follows the puck up the tower
    climb(alt, on) {
        const t = this.ctx.currentTime;
        if (on && !this.climbO) {
            const g = this.ctx.createGain();
            g.gain.value = 0.0001;
            const lp = this.ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 2400;
            const o = this.ctx.createOscillator();
            const o2 = this.ctx.createOscillator();
            o.type = 'triangle';
            o2.type = 'sine';
            const lfo = this.ctx.createOscillator();
            const lg = this.ctx.createGain();
            lfo.frequency.value = 5.3;
            lg.gain.value = 14;
            lfo.connect(lg);
            lg.connect(o.detune);
            lg.connect(o2.detune);
            lfo.start();
            o.connect(lp);
            o2.connect(lp);
            lp.connect(g).connect(this.ctx.destination);
            o.start();
            o2.start();
            this.climbO = o;
            this.climbO2 = o2;
            this.climbG = g;
        }
        if (!this.climbO || !this.climbG)
            return;
        if (on) {
            const f = 180 * Math.pow(2, alt * 5);
            this.climbO.frequency.setTargetAtTime(f, t, 0.05);
            this.climbO2.frequency.setTargetAtTime(f * 1.5, t, 0.05);
            // thins out toward the vacuum
            this.climbG.gain.setTargetAtTime(0.09 * (1 - alt * 0.7), t, 0.04);
        }
        else {
            this.climbG.gain.setTargetAtTime(0.0001, t, 0.06);
            const o = this.climbO, o2 = this.climbO2;
            this.climbO = this.climbO2 = null;
            this.climbG = null;
            o.stop(t + 0.4);
            o2.stop(t + 0.4);
        }
    }
    // small tin ding when the puck crosses into a new biome
    chime(i) {
        const t = this.ctx.currentTime;
        const f = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12);
        this.tone(f, t, 0.9, 0.12, 'triangle');
        this.tone(f * 2.76, t, 0.35, 0.04, 'sine');
    }
}
