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

  private climbO: OscillatorNode | null = null;
  private climbO2: OscillatorNode | null = null;
  private climbG: GainNode | null = null;

  /** a wobbly sideshow-whistle that follows the puck up the tower */
  climb(alt: number, on: boolean) {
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
      this.climbO = o; this.climbO2 = o2; this.climbG = g;
    }
    if (!this.climbO || !this.climbG) return;
    if (on) {
      const f = 180 * Math.pow(2, alt * 5);
      this.climbO.frequency.setTargetAtTime(f, t, 0.05);
      this.climbO2!.frequency.setTargetAtTime(f * 1.5, t, 0.05);
      // thins out toward the vacuum
      this.climbG.gain.setTargetAtTime(0.09 * (1 - alt * 0.7), t, 0.04);
    } else {
      this.climbG.gain.setTargetAtTime(0.0001, t, 0.06);
      const o = this.climbO, o2 = this.climbO2!;
      this.climbO = this.climbO2 = null;
      this.climbG = null;
      o.stop(t + 0.4);
      o2.stop(t + 0.4);
    }
  }

  /** small tin ding when the puck crosses into a new biome */
  chime(i: number) {
    const t = this.ctx.currentTime;
    const f = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][i % 8] / 12);
    this.tone(f, t, 0.9, 0.12, 'triangle');
    this.tone(f * 2.76, t, 0.35, 0.04, 'sine');
  }
}
