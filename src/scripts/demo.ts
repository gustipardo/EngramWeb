/**
 * The hero demo (components/SessionDemo.astro): a replica of the app's study screen,
 * driven by one timeline. `render(t)` draws the instant t, like Design/42-cinta-angosta
 * (index.html + cinta.html), whose values come from the app's code:
 *
 * - phases and their order: services/recordedSessionManager.ts (silence cut 1.2 s)
 * - deal 600 ms, exit 450 ms (right answer to the right, missed card down): DealtCard.tsx
 * - the sticker peeling off in 1400 ms: session/CardFace.tsx
 * - GOOD / AGAIN stamp, 300 ms, scale 1.6 → 1: VerdictStamp.tsx
 * - the voice tape: session/VoiceTape.tsx + voiceTapeModel.ts (172 × 50 here; tokens
 *   cafe.tape: pitch 3, column 2, 40 dp/s, spring ω 32 up / 10 down, frozen while
 *   evaluating, the answer recoloured by the verdict with a flash and a ✓ / ✗).
 *
 * The session is a recording (public/session/<lang>.mp3 and its timeline,
 * lib/sessions.json, both written by App/scripts/web-session.sh): the tutor's clips, a
 * learner's voice and the time the real grader took on each answer. It loops in silence;
 * "Hear this session" plays it from the start, the drawing follows the sound and what is
 * being said is written under the phone. After the last card it goes back to silence.
 *
 * It pauses off screen, in hidden tabs, with the Pause button and when the "try it" demo
 * speaks (event "engram:sound"). Reduced motion: still pictures, one per moment, also
 * while it sounds.
 */

import { foldSticker } from "./peel";
import { wavBase64 } from "./tryAudio";

type Phase = "asking" | "answer" | "evaluating" | "feedback";
type Who = "t" | "u" | null;
interface Speech {
  from: number;
  to: number;
  who: "t" | "u";
  text: string;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** cubic-bezier(.23,1,.32,1), the app's Easing.bezier for deals and stamps */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  return (t: number) => {
    let u = t;
    for (let i = 0; i < 8; i++) {
      const x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u ** 3 - t;
      const dx = 3 * (1 - u) ** 2 * x1 + 6 * (1 - u) * u * (x2 - x1) + 3 * u * u * (1 - x2);
      if (Math.abs(dx) < 1e-6) break;
      u = clamp(u - x / dx);
    }
    return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u ** 3;
  };
}
const easeOut = bezier(0.23, 1, 0.32, 1);
const quadIn = (t: number) => t * t;

/* ------------------------------------------------------------------ timeline */

/** One language of lib/sessions.json. */
interface Timeline {
  end: number;
  phases: [number, Phase][];
  deals: { at: number; to: number }[];
  grades: { at: number; card: number; good: boolean }[];
  speech: Speech[];
  /** loudness of the recording, 30 per second, one base-36 digit each */
  env: string;
}

/* -------------------------------------------------- the recording's loudness and tape */

const HZ = 240;
const ENV_HZ = 30;

interface Signal {
  lvl: Float32Array;
  who: Who[];
}
function buildSignal(tl: Timeline): Signal {
  const n = Math.ceil(tl.end * HZ) + 1;
  const lvl = new Float32Array(n);
  const who: Who[] = new Array(n).fill(null);
  let x = 0;
  let v = 0;
  const dt = 1 / HZ;
  const env = Array.from(tl.env, (c) => parseInt(c, 36) / 35);
  for (let i = 0; i < n; i++) {
    const t = i * dt;
    const sp = tl.speech.find((s) => t >= s.from && t < s.to);
    who[i] = sp ? sp.who : null;
    // voiceTapeModel: critically damped spring over the loudness
    const target = sp ? (env[Math.floor(t * ENV_HZ)] ?? 0) : 0;
    const w = target > x ? 32 : 10;
    v += (w * w * (target - x) - 2 * w * v) * dt;
    x += v * dt;
    lvl[i] = clamp(x);
  }
  return { lvl, who };
}

const MARKS = {
  good: [
    "......X",
    ".....X.",
    "....X..",
    "X..X...",
    ".XX....",
    ".X.....",
    ".......",
  ],
  bad: [
    "X.....X",
    ".X...X.",
    "..X.X..",
    "...X...",
    "..X.X..",
    ".X...X.",
    "X.....X",
  ],
};

type RGB = [number, number, number];
function parseColor(c: string): RGB {
  const m = c.trim().match(/^#([0-9a-f]{6})/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const r = c.match(/[\d.]+/g);
  return r ? [Number(r[0]), Number(r[1]), Number(r[2])] : [0, 0, 0];
}
const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];
const rgba = (c: RGB, a = 1) =>
  `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

class Tape {
  readonly W = 172;
  readonly H = 50;
  readonly SPEED = 40;
  readonly PITCH = 3;
  readonly COLW = 2;
  readonly HEADX = 172 - 12;
  readonly LEFT = 6;
  readonly CY = 25;
  readonly MAXH = 50 - 16;
  private g: CanvasRenderingContext2D;
  private col!: Record<string, RGB>;
  private evals: [number, number][];

  constructor(
    private cv: HTMLCanvasElement,
    private tl: Timeline,
    private sig: Signal,
  ) {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1)) * 1.5;
    cv.width = this.W * dpr;
    cv.height = this.H * dpr;
    this.g = cv.getContext("2d")!;
    this.g.scale(dpr, dpr);
    this.evals = tl.phases
      .map((p, i) => (p[1] === "evaluating" ? ([p[0], tl.phases[i + 1][0]] as [number, number]) : null))
      .filter((x): x is [number, number] => !!x);
    this.readColours();
  }

  /** colours come from the café tokens of the side on screen */
  readColours() {
    const cs = getComputedStyle(this.cv);
    const v = (n: string) => parseColor(cs.getPropertyValue(n));
    this.col = {
      tutor: v("--cafe-back"),
      you: v("--cafe-material-voice"),
      good: v("--tape-good"),
      bad: v("--cafe-miss-felt"),
      ink: v("--cafe-on-felt"),
      light: v("--tape-light"),
      flashGood: v("--tape-flash-good"),
      flashBad: v("--tape-flash-bad"),
    };
  }

  private lvlAt(t: number) {
    return this.sig.lvl[clamp(Math.round(t * HZ), 0, this.sig.lvl.length - 1)];
  }
  private whoAt(t: number) {
    return this.sig.who[clamp(Math.round(t * HZ), 0, this.sig.who.length - 1)];
  }
  private phaseAt(t: number): [number, Phase] {
    let p = this.tl.phases[0];
    for (const f of this.tl.phases) if (t >= f[0]) p = f;
    return p;
  }
  /** the tape stands still while evaluating: tape time = real time − frozen time */
  private tapeTime(t: number) {
    let f = 0;
    for (const [a, b] of this.evals) f += clamp(t, a, b) - a;
    return t - f;
  }
  private realTime(tau: number) {
    let r = tau;
    for (const [a, b] of this.evals) if (r >= a) r += b - a;
    return r;
  }
  /** which answer a learner column belongs to: the n-th answer is graded at grades[n] */
  private answerIndex(r: number) {
    let n = 0;
    for (const gr of this.tl.grades) if (r >= gr.at) n++;
    return n;
  }

  private mark(x: number, y: number, good: boolean, k: number) {
    const s = 2.4 * (1.6 - 0.6 * k);
    this.g.fillStyle = rgba(good ? this.col.good : this.col.bad, 0.95 * k);
    (good ? MARKS.good : MARKS.bad).forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === "X") this.g.fillRect(x + (i - 3.5) * s, y + (j - 3.5) * s, s, s);
      }),
    );
  }

  render(t: number) {
    const { g, W, H, SPEED, PITCH, COLW, HEADX, LEFT, CY, MAXH, col } = this;
    g.clearRect(0, 0, W, H);
    const [pStart, phase] = this.phaseAt(t);
    const tau = this.tapeTime(t);
    const jNow = Math.floor(tau / (PITCH / SPEED));
    const evalNow = this.evals.find(([a, b]) => t >= a && t < b);
    const nextGrade = this.answerIndex(t);
    const marks: { x: number; good: boolean; k: number }[] = [];
    let seg: { min: number; max: number } | null = null;

    for (let j = jNow; ; j--) {
      const tj = (j * PITCH) / SPEED;
      const x = HEADX - 7 - (tau - tj) * SPEED;
      if (x < LEFT - COLW) break;
      const r = this.realTime(tj);
      const who = r < 0 ? null : this.whoAt(r);
      const lv = r < 0 ? 0 : this.lvlAt(r);
      const fade = 0.25 + 0.75 * clamp((x - LEFT) / (W * 0.3));
      const ph = r < 0 ? "asking" : this.phaseAt(r)[1];
      const h = lv ** 1.15 * MAXH;
      if (!who || h < 1.5) {
        if (j % 2 === 0) {
          const awaiting = ph === "answer";
          g.fillStyle = rgba(awaiting ? col.you : col.ink, (awaiting ? 0.5 : 0.22) * fade);
          g.fillRect(x, CY - 0.75, COLW, 1.5);
        }
        continue;
      }
      let c = who === "t" ? col.tutor : col.you;
      if (who === "u") {
        const n = this.answerIndex(r);
        const gr = this.tl.grades[n];
        if (gr && t >= gr.at) {
          const k2 = clamp((t - gr.at) / 0.35);
          c = mixRGB(col.you, gr.good ? col.good : col.bad, k2);
          if (t - gr.at < 0.7) {
            const wave = clamp(1 - Math.abs((t - gr.at) / 0.5 - (x - HEADX + 200) / 200) * 4);
            c = mixRGB(c, gr.good ? col.flashGood : col.flashBad, wave * 0.9);
          }
          if (!marks[n] || x > marks[n].x) marks[n] = { x, good: gr.good, k: clamp((t - gr.at) / 0.3) };
        } else if (evalNow && n === nextGrade) {
          seg = seg ?? { min: x, max: x };
          seg.min = Math.min(seg.min, x);
          seg.max = Math.max(seg.max, x);
        }
      }
      g.fillStyle = rgba(c, fade);
      g.fillRect(x, CY - h / 2, COLW, h);
    }

    // evaluating: a light sweeps the answer, left to right every 0.9 s
    if (evalNow && seg) {
      const p = ((t - evalNow[0]) / 0.9) % 1;
      const bx = seg.min + (seg.max - seg.min + 24) * p - 12;
      g.save();
      g.globalCompositeOperation = "source-atop";
      const gr = g.createLinearGradient(bx - 14, 0, bx + 14, 0);
      gr.addColorStop(0, rgba(col.light, 0));
      gr.addColorStop(0.5, rgba(col.light, 0.95));
      gr.addColorStop(1, rgba(col.light, 0));
      g.fillStyle = gr;
      g.fillRect(bx - 14, 0, 28, H);
      g.restore();
    }
    marks.forEach((m) => m && this.mark(m.x + 14, CY, m.good, m.k));

    // the head
    const lv = this.lvlAt(t);
    const since = t - pStart;
    const pulse = (Math.sin(t * 6) + 1) / 2;
    if (phase === "answer") {
      const r = 3.2 + lv * 3.5 + (1 - clamp(lv * 4)) * pulse * 1.2;
      g.fillStyle = rgba(col.you, 0.55 + 0.45 * Math.max(pulse, clamp(lv * 3)));
      g.beginPath();
      g.arc(HEADX, CY, r, 0, 7);
      g.fill();
      if (since < 0.6) {
        g.strokeStyle = rgba(col.you, 0.6 * (1 - since / 0.6));
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(HEADX, CY, 4 + since * 22, 0, 7);
        g.stroke();
      }
    } else if (phase === "asking" || phase === "feedback") {
      const r = 3.4 + (this.whoAt(t) === "t" ? lv * 3 : 0);
      g.strokeStyle = rgba(col.tutor, 0.95);
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(HEADX, CY, r, 0, 7);
      g.stroke();
    } else if (phase === "evaluating") {
      for (let i = 0; i < 3; i++) {
        const on = Math.floor(since * 6 - i * 2 + 60) % 6 < 3;
        g.fillStyle = rgba(col.ink, on ? 0.8 : 0.2);
        g.fillRect(HEADX - 6.5 + i * 5, CY - 1.5, 3, 3);
      }
    }
  }
}

/* ------------------------------------------------------------------ the demo */

export function runDemo(root: HTMLElement) {
  const tl: Timeline = JSON.parse(root.dataset.session!);
  const labels: Record<Phase, [string, string]> = JSON.parse(root.dataset.phases || "{}");
  const stepSays: string[] = JSON.parse(root.dataset.steps || "[]");
  const STEP_OF: Record<Phase, number> = { asking: 0, answer: 1, evaluating: 2, feedback: 3 };
  const stepBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-step]"));
  const stepSay = root.querySelector<HTMLElement>("[data-step-say]");
  let shownStep = -1;
  const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const cardEls = Array.from(root.querySelectorAll<HTMLElement>("[data-card]"));
  const segs = Array.from(q("[data-segs]").children) as HTMLElement[];
  const el = {
    done: q("[data-done]"),
    ok: q("[data-ok]"),
    ko: q("[data-ko]"),
    label: q("[data-phase-label]"),
    hint: q("[data-phase-hint]"),
    pause: q<HTMLButtonElement>("[data-pause]"),
    listen: q<HTMLButtonElement>("[data-listen]"),
    listenText: q("[data-listen-text]"),
  };
  /** the recording, while it is being heard; the drawing follows its clock */
  let sound: HTMLAudioElement | null = null;
  let loading = false;
  let recording: string | null = null;
  const tape = new Tape(q<HTMLCanvasElement>("[data-tape]"), tl, buildSignal(tl));
  document.addEventListener("engram:theme", () => {
    tape.readColours();
    render(last);
  });

  // the sticker's own box: 284 × 130 in the drawn phone, the card's width on a real one
  const small = matchMedia("(max-width: 639px)");
  let stickerW = 284;
  let stickerH = 130;
  function sizeSticker() {
    const stage = q(".stage");
    stickerW = small.matches ? Math.max(200, stage.clientWidth - 46) : 284;
    stickerH = small.matches ? 118 : 130;
    root.querySelectorAll<SVGElement>("[data-sticker]").forEach((s) => {
      s.setAttribute("viewBox", `0 0 ${stickerW} ${stickerH}`);
      s.querySelectorAll("rect").forEach((r) => {
        const inset = r.classList.contains("st-dash") ? 15 : 1;
        r.setAttribute("width", String(stickerW - inset));
        r.setAttribute("height", String(stickerH - inset));
      });
      const text = s.querySelector("text")!;
      text.setAttribute("x", String(stickerW / 2));
      text.setAttribute("y", String(stickerH / 2 + 4));
    });
  }
  sizeSticker();
  addEventListener("resize", () => {
    sizeSticker();
    render(last);
  });

  // the sticker's diagonal peel (CardFace.tsx)
  function reveal(card: HTMLElement, p: number) {
    foldSticker(card.querySelector("[data-clip]")!, card.querySelector<SVGElement>("[data-flap]")!, stickerW, stickerH, p);
    card.querySelector<HTMLElement>("[data-ans]")!.style.opacity = String(clamp(p / 0.15));
    card.querySelector<HTMLElement>("[data-q]")!.style.color =
      `color-mix(in srgb, var(--cafe-study-card-label) ${Math.round(clamp((p - 0.3) / 0.6) * 100)}%, var(--cafe-study-card-ink))`;
    card.querySelector<SVGElement>("[data-sticker]")!.style.display = p >= 1 ? "none" : "";
  }
  function stamp(card: HTMLElement, good: boolean | undefined, since: number | null) {
    const s = card.querySelector<HTMLElement>("[data-stamp]")!;
    if (good === undefined) {
      s.style.opacity = "0";
      return;
    }
    s.classList.toggle("again", !good);
    const k = since == null ? 1 : easeOut(clamp(since / 0.3));
    s.style.opacity = String(0.95 * k);
    s.style.transform = `scale(${lerp(1.6, 1, k)})`;
  }

  /** under the phone: what the current step is about (in silence) */
  function sayStep() {
    if (!stepSay) return;
    delete stepSay.dataset.who;
    stepSay.textContent = stepSays[shownStep] ?? "";
  }

  let last = 0;
  function render(t: number) {
    last = t;
    let phase: Phase = "asking";
    for (const [a, p] of tl.phases) if (t >= a) phase = p;
    let cur = 0;
    let deal: Timeline["deals"][number] | null = null;
    for (const d of tl.deals)
      if (t >= d.at) {
        cur = d.to;
        deal = d;
      }
    const graded = tl.grades.filter((g) => t >= g.at);
    const gradeOf = (i: number) => graded.find((g) => g.card === i);

    cardEls.forEach((card, i) => {
      const g = gradeOf(i);
      if (i === cur) {
        card.hidden = false;
        card.style.zIndex = "1";
        let tx = 0, ty = 0, rot = 0, sc = 1, op = 1;
        if (deal && deal.to === i) {
          const k = easeOut(clamp((t - deal.at) / 0.6));
          tx = lerp(-90, 0, k);
          ty = lerp(-170, 0, k);
          rot = lerp(-16, 0, k);
          sc = lerp(0.3, 1, k);
          op = lerp(0.3, 1, k);
        }
        card.style.transform = `translate(${tx}px,${ty}px) rotate(${rot}deg) scale(${sc})`;
        card.style.opacity = String(op);
        reveal(card, g ? easeOut(clamp((t - g.at) / 1.4)) : 0);
        stamp(card, g?.good, g ? t - g.at : null);
      } else if (deal && deal.to === i + 1 && t - deal.at < 0.45) {
        // the card leaving: a right one to the right (your pile), a missed one down
        card.hidden = false;
        const p = quadIn(clamp((t - deal.at) / 0.45));
        const known = g?.good;
        card.style.zIndex = known ? "2" : "0";
        card.style.opacity = String(1 - p);
        card.style.transform = known
          ? `translateX(${p * 420}px) rotate(${p * 8}deg)`
          : `translateY(${p * 70}px) scale(${1 - p * 0.08})`;
        reveal(card, 1);
        stamp(card, g?.good, null);
      } else card.hidden = true;
    });

    // SessionProgress: numerator = cards retired (answered right)
    const ok = graded.filter((g) => g.good).length;
    const ko = graded.length - ok;
    el.done.textContent = String(ok);
    el.ok.textContent = `✓${ok}`;
    el.ko.textContent = `✗${ko}`;
    segs.forEach((s, i) => s.classList.toggle("on", i < ok));

    const step = STEP_OF[phase];
    if (step !== shownStep) {
      shownStep = step;
      stepBtns.forEach((b, i) => b.setAttribute("aria-pressed", String(i === step)));
      if (!sound) sayStep();
    }
    if (sound) {
      const sp = tl.speech.filter((x) => t >= x.from).pop();
      if (stepSay && sp && stepSay.textContent !== sp.text) {
        stepSay.textContent = sp.text;
        stepSay.dataset.who = sp.who;
      }
    }

    const [label, hint] = labels[phase];
    if (el.label.textContent !== label) el.label.textContent = label;
    if (el.hint.textContent !== hint) el.hint.textContent = hint;
    tape.render(t);
  }

  /** start of `step` for the card on screen at time t (phases go 4 per card, in order) */
  function stepStart(t: number, step: number) {
    const card = tl.deals.filter((d) => t >= d.at).length;
    const entry = tl.phases[card * 4 + step];
    return entry ? entry[0] + 0.01 : t;
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  /** Without motion: the moment t belongs to, once its animations are over. */
  function settled(t: number) {
    const i = tl.phases.findLastIndex(([at]) => t >= at);
    const [at, phase] = tl.phases[Math.max(0, i)];
    return at + { asking: 0.7, answer: 0.8, evaluating: 0.4, feedback: 1.5 }[phase];
  }
  const show = (t: number) => render(reduce.matches ? settled(t) : t);

  // play loop: the timeline repeats; time stops while paused, off screen or hidden
  let clock = reduce.matches ? tl.grades[0].at + 0.01 : 0;
  let prev = 0;
  let paused = reduce.matches;
  let visible = true;
  let running = false;
  const stopped = () => paused || !visible || document.hidden;

  function frame(now: number) {
    if (!running) return;
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (!stopped()) {
      // the sound leads; until it starts (loading) the picture waits
      if (loading) show(clock);
      else if (sound) clock = Math.min(sound.currentTime, tl.end - 0.01);
      else clock = (clock + dt) % tl.end;
      show(clock);
    }
    requestAnimationFrame(frame);
  }
  function start() {
    if (running) return;
    running = true;
    prev = performance.now();
    requestAnimationFrame(frame);
  }

  el.pause.hidden = false;
  function sync() {
    const label = paused ? el.pause.dataset.playLabel! : el.pause.dataset.pauseLabel!;
    el.pause.setAttribute("aria-label", label);
    el.pause.title = label;
    el.pause.setAttribute("aria-pressed", String(paused));
    q("[data-icon-pause]").toggleAttribute("hidden", paused);
    q("[data-icon-play]").toggleAttribute("hidden", !paused);
    q("[data-pause-text]").textContent = label;
    el.listen.toggleAttribute("data-on", !!sound);
    el.listenText.textContent = sound ? el.listen.dataset.mute! : el.listen.dataset.listen!;
    if (sound && !loading) {
      if (stopped()) sound.pause();
      else if (sound.paused && !sound.ended) {
        const playing = sound;
        playing.play().catch((e) => {
          // pause() before it began is not a failure; no file or no permission is
          if (e?.name !== "AbortError" && sound === playing) silence();
        });
      }
    }
  }
  /** Back to the silent loop, from wherever it is. */
  function silence() {
    const old = sound;
    sound = null;
    loading = false;
    old?.pause();
    if (reduce.matches) paused = true;
    sayStep();
    sync();
  }

  function jump(t: number) {
    clock = t;
    if (sound && !loading) sound.currentTime = t;
    show(clock);
  }

  new IntersectionObserver((e) => {
    visible = e[0].isIntersecting;
    if (visible) start();
    else running = false;
    sync();
  }).observe(root);
  document.addEventListener("visibilitychange", sync);
  show(clock);
  sync();

  stepBtns.forEach((b) => b.addEventListener("click", () => jump(stepStart(clock, Number(b.dataset.step)))));
  el.pause.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  el.listen.addEventListener("click", () => {
    if (sound) return silence();
    document.dispatchEvent(new CustomEvent("engram:sound", { detail: root }));
    // The host answers no partial requests, and without them a browser cannot seek and
    // Safari may not play at all: the whole file is fetched first and played from
    // memory. The tap has to start this same element, hence the instant of silence.
    const track = new Audio(`data:audio/wav;base64,${wavBase64(new Float32Array(160))}`);
    track.play().catch(() => {});
    sound = track;
    loading = true;
    paused = false;
    jump(0);
    sync();
    void load(track);
  });
  async function load(track: HTMLAudioElement) {
    try {
      if (!recording) {
        const res = await fetch(root.dataset.audio!);
        if (!res.ok) throw new Error(String(res.status));
        recording = URL.createObjectURL(await res.blob());
      }
    } catch {
      if (sound === track) silence();
      return;
    }
    if (sound !== track) return;
    track.src = recording;
    track.currentTime = clock;
    loading = false;
    track.addEventListener("ended", () => {
      if (sound !== track || !track.ended) return;
      silence();
      jump(0);
    });
    track.addEventListener("error", () => sound === track && silence());
    sync();
  }
  document.addEventListener("engram:sound", (e) => {
    if (sound && (e as CustomEvent).detail !== root) silence();
  });
  reduce.addEventListener?.("change", () => {
    paused = reduce.matches;
    show(clock);
    sync();
  });
}
