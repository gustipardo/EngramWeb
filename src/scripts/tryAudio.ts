/**
 * Sound for the "try it" demo: the tutor's clips out, one spoken answer in. The answer
 * ends like in the app (App recordedVoice/vad.ts + audio.ts): 300 ms measure the room,
 * speech is 2.5× louder than it for 120 ms, 1.2 s of quiet after speech cut it. The
 * microphone is released after every answer.
 */
const CALIBRATION_MS = 300;
const FLOOR_RATIO = 2.5;
const MIN_THRESHOLD = 0.012;
const MIN_SPEECH_MS = 120;
const END_SILENCE_MS = 1200;
const NO_SPEECH_MS = 7000;
const MAX_ANSWER_MS = 12000;
const RATE = 16000;

/** Loudness of the time-domain window, 0..1. */
function rms(node: AnalyserNode, buf: Float32Array<ArrayBuffer>) {
  node.getFloatTimeDomainData(buf);
  let sum = 0;
  for (const v of buf) sum += v * v;
  return Math.sqrt(sum / buf.length);
}

/** Decides when an answer is over, from loudness samples. Pure, no audio. */
export class AnswerDetector {
  private floor = 0;
  private samples = 0;
  private loudSince: number | null = null;
  private lastLoud = 0;
  spoke = false;

  /** `t` = ms since the microphone opened. */
  push(level: number, t: number): "go" | "done" | "silent" {
    if (t < CALIBRATION_MS) {
      this.floor = (this.floor * this.samples + level) / ++this.samples;
      return "go";
    }
    // someone who starts at once must not raise the bar over their own voice
    const bar = Math.max(MIN_THRESHOLD, Math.min(this.floor * FLOOR_RATIO, 0.05));
    if (level > bar) {
      this.loudSince ??= t;
      this.lastLoud = t;
      if (t - this.loudSince >= MIN_SPEECH_MS) this.spoke = true;
    } else if (t - this.lastLoud > 150) this.loudSince = null;
    if (this.spoke) return t - this.lastLoud >= END_SILENCE_MS || t >= MAX_ANSWER_MS ? "done" : "go";
    return t >= NO_SPEECH_MS ? "silent" : "go";
  }
}

/** 16-bit mono WAV of float samples, base64. */
export function wavBase64(samples: Float32Array, rate = RATE): string {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 32767, true));
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

export const canRecord = () =>
  typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;

export class TryAudio {
  private ctx: AudioContext | null = null;
  private clips = new Map<string, Promise<AudioBuffer | null>>();
  private meter: { node: AnalyserNode; buf: Float32Array<ArrayBuffer> } | null = null;
  private stopClip: (() => void) | null = null;
  private stopRecording: ((keep: boolean) => void) | null = null;
  /** counts stop() calls: a clip still loading when one comes must not sound after it */
  private stops = 0;
  muted = false;

  /** Inside a tap: browsers only let a page make sound from one. */
  unlock() {
    this.ctx ??= new AudioContext();
    if (this.ctx.state !== "running") void this.ctx.resume();
  }

  load(name: string) {
    let clip = this.clips.get(name);
    if (!clip) {
      const ctx = this.ctx!;
      clip = fetch(`/try/${name}.mp3`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(name))))
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => {
          this.clips.delete(name); // tried again next time; the text is on screen
          return null;
        });
      this.clips.set(name, clip);
    }
    return clip;
  }

  /** Plays to the end, or until stop(). Muted or missing clips are skipped. */
  async play(name: string) {
    if (this.muted || !this.ctx) return;
    const stops = this.stops;
    const buffer = await this.load(name);
    if (!buffer || this.muted || stops !== this.stops) return;
    const ctx = this.ctx;
    await new Promise<void>((done) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const node = this.listenTo(src);
      node.connect(ctx.destination);
      // a context the browser suspended never fires `ended`
      const guard = setTimeout(() => finish(), buffer.duration * 1000 + 1500);
      const finish = () => {
        clearTimeout(guard);
        src.onended = null;
        try {
          src.stop();
        } catch {
          /* never started */
        }
        node.disconnect();
        this.meter = null;
        this.stopClip = null;
        done();
      };
      src.onended = finish;
      this.stopClip = finish;
      src.start();
    });
  }

  private listenTo(source: AudioNode) {
    const node = this.ctx!.createAnalyser();
    node.fftSize = 1024;
    source.connect(node);
    this.meter = { node, buf: new Float32Array(node.fftSize) };
    return node;
  }

  /** What is sounding now (tutor or learner), for the tape. */
  level() {
    return this.meter ? rms(this.meter.node, this.meter.buf) : 0;
  }

  /**
   * One answer as WAV base64; null when nobody spoke or it was cancelled. Rejects when
   * the microphone is denied. `onOpen` runs once it is listening.
   */
  async record(onOpen: () => void, cancelled: () => boolean): Promise<string | null> {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
    });
    const release = () => stream.getTracks().forEach((t) => t.stop());
    if (cancelled()) {
      release();
      return null;
    }
    const ctx = this.ctx!;
    try {
      const source = ctx.createMediaStreamSource(stream);
      const node = this.listenTo(source);
      const recorder = new MediaRecorder(stream);
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => parts.push(e.data);
      const keep = await new Promise<boolean>((resolve) => {
        const detector = new AnswerDetector();
        let result = false;
        const opened = performance.now();
        const tick = setInterval(() => {
          const state = detector.push(this.level(), performance.now() - opened);
          if (state !== "go") finish(state === "done");
        }, 40);
        const finish = (ok: boolean) => {
          clearInterval(tick);
          this.stopRecording = null;
          result = ok;
          if (recorder.state === "inactive") resolve(result);
          else recorder.stop();
        };
        recorder.onstop = () => {
          clearInterval(tick);
          resolve(result);
        };
        recorder.onerror = () => finish(false);
        this.stopRecording = finish;
        recorder.start();
        onOpen();
      });
      source.disconnect();
      node.disconnect();
      if (!keep) return null;
      const heard = await ctx.decodeAudioData(await new Blob(parts, { type: recorder.mimeType }).arrayBuffer());
      const length = Math.min(Math.ceil(heard.duration * RATE), (MAX_ANSWER_MS / 1000 + 1) * RATE);
      const offline = new OfflineAudioContext(1, length, RATE);
      const src = offline.createBufferSource();
      src.buffer = heard;
      src.connect(offline.destination);
      src.start();
      return wavBase64((await offline.startRendering()).getChannelData(0));
    } finally {
      this.meter = null;
      release();
    }
  }

  /** The learner says they are done (tap on the microphone). */
  finishAnswer() {
    this.stopRecording?.(true);
  }

  /** Silence everything: another card, another topic, the tab went away. */
  stop() {
    this.stops++;
    this.stopClip?.();
    this.stopRecording?.(false);
  }
}
