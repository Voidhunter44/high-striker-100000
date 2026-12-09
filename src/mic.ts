// Microphone input with cross-browser shims.
// Raw getUserMedia with the browser's voice "helpers" off, because echo
// cancel / noise suppression / auto gain flatten a scream on iOS and Chrome.

type AC = typeof AudioContext;
export function makeContext(): AudioContext {
  const w = window as unknown as { AudioContext?: AC; webkitAudioContext?: AC };
  const Ctor = (w.AudioContext || w.webkitAudioContext) as AC;
  return new Ctor({ latencyHint: 'interactive' });
}

// Safari/iOS keep the context suspended until a gesture, and re-suspend it
// after the tab is backgrounded. Call from a tap and on visibilitychange.
export async function unlock(ctx: AudioContext) {
  if (ctx.state !== 'running') {
    // resume() can hang forever with no output device; never let it block the start
    try {
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 700))]);
    } catch {
      /* retried on the next gesture */
    }
  }
  // iOS quirk: a silent one-sample buffer played inside the gesture wakes output
  try {
    const b = ctx.createBuffer(1, 1, 22050);
    const s = ctx.createBufferSource();
    s.buffer = b;
    s.connect(ctx.destination);
    s.start(0);
  } catch {
    /* ignore */
  }
}

async function getStream(): Promise<MediaStream> {
  const md = navigator.mediaDevices;
  const legacy = navigator as unknown as {
    webkitGetUserMedia?: (
      c: MediaStreamConstraints,
      ok: (s: MediaStream) => void,
      no: (e: unknown) => void,
    ) => void;
    mozGetUserMedia?: (
      c: MediaStreamConstraints,
      ok: (s: MediaStream) => void,
      no: (e: unknown) => void,
    ) => void;
  };
  const raw: MediaStreamConstraints = {
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  };
  if (md && md.getUserMedia) {
    try {
      return await md.getUserMedia(raw);
    } catch (e) {
      // some browsers reject unknown constraints or a locked-down device; retry plain
      const name = (e as DOMException)?.name;
      if (name === 'NotAllowedError' || name === 'SecurityError') throw e;
      return await md.getUserMedia({ audio: true });
    }
  }
  const old = legacy.webkitGetUserMedia || legacy.mozGetUserMedia;
  if (old) return new Promise((ok, no) => old.call(navigator, { audio: true }, ok, no));
  throw new Error('NO_MIC_API');
}

export class Mic {
  ctx!: AudioContext;
  private analyser!: AnalyserNode;
  private f32: Float32Array<ArrayBuffer> | null = null;
  private u8!: Uint8Array<ArrayBuffer>;
  ready = false;
  // smoothed level in dBFS, about -90 (silence) to 0 (clipping)
  db = -90;
  private stream: MediaStream | null = null;
  private src: MediaStreamAudioSourceNode | null = null;

  async start(ctx: AudioContext): Promise<void> {
    this.ctx = ctx;
    this.stream = await getStream();
    const src = (this.src = ctx.createMediaStreamSource(this.stream));
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0;
    if (typeof this.analyser.getFloatTimeDomainData === 'function') {
      this.f32 = new Float32Array(this.analyser.fftSize) as Float32Array<ArrayBuffer>;
    }
    this.u8 = new Uint8Array(this.analyser.fftSize) as Uint8Array<ArrayBuffer>;
    src.connect(this.analyser); // not connected to the speakers, so no feedback
    this.ready = true;
    // if the mic is unplugged or permission is revoked, fall back cleanly
    this.stream.getAudioTracks().forEach((t) =>
      t.addEventListener('ended', () => {
        this.ready = false;
      }),
    );
  }

  // Let go of the microphone: stop every track so the browser's mic light goes out.
  stop() {
    this.ready = false;
    this.db = -90;
    try {
      this.src?.disconnect();
    } catch {
      /* already gone */
    }
    this.src = null;
    this.stream?.getTracks().forEach((t) => {
      try {
        t.stop();
      } catch {
        /* ignore */
      }
    });
  }

  // for the test rig: state of the tracks of the last stream
  trackStates(): string[] {
    return this.stream ? this.stream.getAudioTracks().map((t) => t.readyState) : [];
  }

  // call once per frame
  sample(): number {
    if (!this.ready) return this.db;
    let sum = 0;
    if (this.f32) {
      this.analyser.getFloatTimeDomainData(this.f32);
      for (let i = 0; i < this.f32.length; i++) sum += this.f32[i] * this.f32[i];
      sum /= this.f32.length;
    } else {
      this.analyser.getByteTimeDomainData(this.u8);
      for (let i = 0; i < this.u8.length; i++) {
        const v = (this.u8[i] - 128) / 128;
        sum += v * v;
      }
      sum /= this.u8.length;
    }
    const db = 10 * Math.log10(Math.max(sum, 1e-10));
    this.db = db > this.db ? this.db + (db - this.db) * 0.6 : this.db + (db - this.db) * 0.15;
    return this.db;
  }
}
