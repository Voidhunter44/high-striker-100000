// All sound is synthesized. No samples.
export class Sound {
  constructor(private ctx: AudioContext) {}

  private tone(freq: number, t0: number, dur: number, gain: number, type: OscillatorType = 'sine', detune = 0) {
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

  /** Carnival bell. layers = how many extra voices stack on top. */
  bell(layers = 0) {
    const t = this.ctx.currentTime;
    const base = 880;
    // inharmonic partials make it sound like metal, not a flute
    const partials = [1, 2.76, 5.4, 8.93];
    partials.forEach((p, i) => this.tone(base * p, t, 2.2 - i * 0.35, 0.28 / (i + 1), 'sine'));
    for (let l = 0; l < layers; l++) {
      const f = base * Math.pow(2, [0, 4, 7, 12, 16, 19, 24][l % 7] / 12) * (l >= 7 ? 2 : 1);
      this.tone(f, t + 0.06 * l, 1.8, 0.12, 'triangle', (l % 2 ? 6 : -6));
      this.tone(f * 2.01, t + 0.06 * l, 1.2, 0.05, 'sine');
    }
  }

  /** rising whoosh while the puck flies */
  whoosh(dur: number, intensity: number) {
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const nb = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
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

  /** sad trombone-ish drop when the puck falls short */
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
}
