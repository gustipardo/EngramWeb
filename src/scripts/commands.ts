/**
 * Voice commands, acted out (components/Session.astro). One phrase at a time: its words
 * light up as they are said, the voice travels to the card, and the card does what the
 * app does with that request.
 *
 * `pose(scene, u)` is the whole choreography: where everything should be, u seconds into
 * a scene. Every number then glides to its target (`Glide`), so a tap on another phrase
 * bends the movement instead of cutting it. Two canvases: the voice behind the cards,
 * sparks and dust in front. It runs only on screen, stops with its Pause button, and
 * under reduced motion each phrase is a still picture of its result.
 */
import { reduceMotion } from "./musgo";
import { foldSticker } from "./peel";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 → 1 between a and b seconds, eased at both ends */
const ramp = (u: number, a: number, b: number) => {
  const t = clamp((u - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** same, arriving with a little overshoot */
const spring = (u: number, a: number, len = 0.7) => {
  const t = clamp((u - a) / len);
  return t <= 0 ? 0 : 1 - Math.exp(-6 * t) * Math.cos(9 * t) * (1 - t);
};
const bump = (u: number, a: number, b: number) => Math.sin(Math.PI * clamp((u - a) / (b - a)));

/** the learner speaks from SAY to SAID; the voice reaches the card at HIT */
const SAY = 0.45;
const SAID = 1.65;
const HIT = 1.8;
const LENGTHS = [4.8, 4.6, 5.0, 4.0, 4.6, 5.2, 5.4];
/** reduced motion: the moment that shows each result */
const STILL = [2.9, 3.6, 3.5, 3.9, 3.8, 2.75, 4.6];

interface CardPose {
  x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; o: number;
  peel: number; again: number; good: number;
}
interface Pose {
  cards: CardPose[];
  /** drawing order, back to front */
  order: number[];
  read: number; // how much of the front question has been read again
  strip: number; boxY: number; lid: number; squash: number;
  musgo: number; recap: number; glow: number;
  /** what the tutor says: from, to */
  tutor: [number, number] | null;
}

/** Resting place in the pile: 0 is the front card. */
function rest(rank: number): CardPose {
  const at = (v: number[]) => {
    const i = Math.min(1, Math.floor(rank));
    return lerp(v[i], v[i + 1], rank - i);
  };
  return {
    x: at([0, 20, -18]), y: at([0, 9, 15]), z: -40 * rank, rx: 0, ry: 0, rz: at([-1.5, 6, -8]),
    s: 1, o: 1, peel: 0, again: 0, good: 0,
  };
}

/** The pile at the start of each scene, front card first. */
const PILES = [[0, 1, 2], [0, 1, 2], [0, 1, 2], [1, 2, 0], [2, 0, 1], [2, 0, 1], [0, 1]];

function pose(scene: number, u: number): Pose {
  const pile = PILES[scene];
  const cards = [rest(2), rest(2), rest(2)];
  pile.forEach((c, r) => (cards[c] = rest(r)));
  const front = cards[pile[0]];
  const p: Pose = {
    cards, order: [...pile].reverse(), read: 1, strip: 0, boxY: 1, lid: 0, squash: 0,
    musgo: 0, recap: 0, glow: 0.35 + 0.65 * bump(u, SAY, HIT + 1), tutor: null,
  };
  // the voice arrives: the card takes it like a tap on a spring
  const k = u - HIT;
  if (k > 0) {
    front.rx += 9 * Math.exp(-4 * k) * Math.sin(13 * k);
    front.s += 0.035 * Math.exp(-5 * k) * Math.cos(11 * k);
  }
  /** the front card swings out, round the pile, and in at the back */
  const tuck = (from: number) => {
    const t = ramp(u, from, from + 1.15);
    const first = pile[0];
    pile.forEach((c, r) => (cards[c] = { ...rest(r ? r - t : 2 * t), peel: cards[c].peel, again: cards[c].again }));
    const swing = Math.sin(Math.PI * t);
    const card = cards[first];
    card.x += 262 * swing;
    card.y -= 34 * swing;
    card.rz += 15 * swing;
    card.ry -= 38 * swing;
    card.z += t < 0.5 ? 60 * swing : -60 * swing;
    if (t > 0.5) p.order = [first, ...p.order.filter((c) => c !== first)];
  };

  switch (scene) {
    case 0: { // can you repeat that: the question comes forward and is read again
      const up = ramp(u, HIT, HIT + 0.5) * (1 - ramp(u, 4.1, 4.7));
      front.s += 0.09 * up;
      front.y -= 10 * up;
      front.rz += 1.5 * up;
      p.read = u < HIT ? 1 : clamp((u - HIT - 0.15) / 1.9);
      p.tutor = [HIT + 0.1, 3.9];
      // the pile is dealt as the round begins
      pile.forEach((c, r) => {
        const t = ramp(u, (2 - r) * 0.12, 0.6 + (2 - r) * 0.12);
        cards[c].y -= 560 * (1 - t);
        cards[c].rz -= 26 * (1 - t);
        cards[c].x -= 120 * (1 - t);
      });
      break;
    }
    case 1: { // a hint: a strip slides out from under the card
      p.strip = spring(u, HIT, 0.9) * (1 - ramp(u, 4.1, 4.6));
      cards.forEach((c) => (c.y -= 44 * p.strip));
      front.y -= 8 * p.strip;
      p.tutor = [HIT + 0.2, 3.5];
      break;
    }
    case 2: // I don't know: the sticker comes off; the card will be back
      front.peel = clamp((u - HIT) / 1.2);
      p.tutor = [HIT + 0.7, 3.6];
      if (u > 3.8) tuck(3.8);
      break;
    case 3: // skip: straight to the back of the pile
      tuck(HIT);
      break;
    case 4: { // I was right: AGAIN turns into GOOD
      front.peel = clamp(u / 0.4);
      front.again = u < HIT + 0.25 ? clamp((u - 0.1) / 0.2) : 0;
      front.good = u < HIT + 0.25 ? 0 : 1;
      front.ry += 360 * ramp(u, HIT, HIT + 0.95);
      front.z += 90 * bump(u, HIT, HIT + 0.95);
      break;
    }
    case 5: { // archive: into a box, lid down, away
      front.peel = 1;
      front.good = 1 - ramp(u, HIT, HIT + 0.3);
      p.boxY = 1 - spring(u, HIT - 0.55, 0.8) * (1 - ramp(u, 4.0, 4.7));
      p.lid = ramp(u, HIT - 0.2, HIT + 0.25) * (1 - ramp(u, 3.0, 3.25));
      const lift = ramp(u, HIT, HIT + 0.5);
      const drop = ramp(u, HIT + 0.45, HIT + 1.1);
      front.y += -64 * lift * (1 - drop) + 196 * drop;
      front.rz *= 1 - lift;
      front.s *= lerp(1, 0.62, lift) * lerp(1, 0.48, drop);
      front.rx -= 16 * bump(u, HIT, HIT + 1.1);
      if (u > HIT + 1.2) front.o = 0;
      p.squash = u > 3.2 ? Math.exp(-7 * (u - 3.2)) * Math.sin(16 * (u - 3.2)) : 0;
      const up = ramp(u, HIT + 0.3, HIT + 1);
      pile.slice(1).forEach((c, i) => {
        cards[c] = rest(i + 1 - up);
        cards[c].y -= 40 * p.lid;
      });
      break;
    }
    case 6: { // that's enough: cards face down, squared up, and the count
      cards[2].o = 0;
      const out = 1 - ramp(u, 4.8, 5.4);
      const t = ramp(u, HIT, HIT + 0.9);
      pile.forEach((c, r) => {
        const d = ramp(u, HIT + r * 0.12, HIT + 0.9 + r * 0.12);
        cards[c].ry += 180 * d;
        cards[c].rz *= 1 - 0.8 * d;
        cards[c].x *= 1 - 0.8 * d;
        cards[c].s *= lerp(1, 0.66, d);
        cards[c].y = lerp(cards[c].y, 96 + 8 * r, d) + 460 * (1 - out);
      });
      p.musgo = spring(u, HIT + 0.75, 0.8) * out;
      p.recap = ramp(u, HIT + 1.05, HIT + 1.6) * out;
      p.glow = Math.max(p.glow, t * out);
      break;
    }
  }
  return p;
}

/** Loudness of a voice between a and b: syllables, softer at the ends. */
function voice(t: number, a: number, b: number) {
  if (t <= a || t >= b) return 0;
  const edge = clamp((t - a) / 0.12) * clamp((b - t) / 0.18);
  return edge * (0.55 + 0.3 * Math.sin(t * 21) + 0.15 * Math.sin(t * 34 + 1));
}

/** Numbers that glide to their target instead of jumping. */
class Glide {
  private now = new Map<string, number>();
  private k = 1;
  step(dt: number, snap: boolean) {
    this.k = snap ? 1 : 1 - Math.exp(-dt * 17);
  }
  to(key: string, target: number) {
    const from = this.now.get(key) ?? target;
    const v = from + (target - from) * this.k;
    this.now.set(key, v);
    return v;
  }
  set(key: string, v: number) {
    this.now.set(key, v);
  }
}

class Ink {
  readonly g: CanvasRenderingContext2D;
  w = 0;
  h = 0;
  constructor(private cv: HTMLCanvasElement) {
    this.g = cv.getContext("2d")!;
  }
  fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = this.cv.clientWidth;
    this.h = this.cv.clientHeight;
    this.cv.width = this.w * dpr;
    this.cv.height = this.h * dpr;
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

export function runCommands(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const rows = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-cmd]")).map((b) => ({
    b,
    text: b.querySelector<HTMLElement>("[data-text]")!,
    words: Array.from(b.querySelectorAll<HTMLElement>("[data-text] span")),
    bar: b.querySelector<HTMLElement>("[data-bar]")!,
  }));
  const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-c]")).map((c) => ({
    c,
    words: Array.from(c.querySelectorAll<HTMLElement>("[data-q] span")),
    ans: c.querySelector<HTMLElement>("[data-ans]")!,
    clip: c.querySelector("[data-clip]")!,
    flap: c.querySelector<SVGElement>("[data-flap]")!,
    sticker: c.querySelector<SVGElement>("[data-sticker]")!,
    again: c.querySelector<HTMLElement>("[data-again-stamp]")!,
    good: c.querySelector<HTMLElement>("[data-good-stamp]")!,
  }));
  const stage = $("[data-stage]");
  const rig = $("[data-rig]");
  const strip = $("[data-strip]");
  const box = { all: Array.from(root.querySelectorAll<HTMLElement>("[data-box]")), l: $("[data-lid-l]"), r: $("[data-lid-r]") };
  const musgo = $("[data-hop]");
  const recap = $("[data-recap]");
  const glow = $("[data-glow]");
  const pause = $<HTMLButtonElement>("[data-pause]");
  const wave = new Ink($<HTMLCanvasElement>("[data-wave]"));
  const fx = new Ink($<HTMLCanvasElement>("[data-fx]"));

  let colour = { you: "", tutor: "", good: "" };
  function readColours() {
    const cs = getComputedStyle(root);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    colour = { you: v("--cafe-material-voice"), tutor: v("--cafe-back"), good: v("--tape-good") };
  }

  let scene = 0;
  let u = 0;
  let clock = 0;
  let still = reduceMotion();
  let paused = false;
  const glide = new Glide();
  const tilt = { x: 0, y: 0 };
  let scale = 1;
  /** card centre, and where the voice leaves each phrase, in the root's own px */
  let centre = { x: 0, y: 0 };
  let mouths: { x: number; y: number }[] = [];
  let wide = true;

  function measure() {
    wave.fit();
    fx.fit();
    const o = root.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    scale = Math.min(1, s.width / 470, s.height / 500);
    centre = { x: s.left - o.left + s.width / 2, y: s.top - o.top + s.height / 2 };
    wide = s.left - o.left > 200;
    mouths = rows.map(({ text }) => {
      const r = text.getBoundingClientRect();
      return { x: r.right - o.left + 14, y: r.top - o.top + r.height / 2 };
    });
  }

  /* ---- the voice: three ribbons along a curve, loudest where the sound is passing ---- */
  function ribbons(at: (p: number) => [number, number, number, number], loud: (p: number) => number, ink: string, size: number, fade: number) {
    if (fade <= 0) return;
    const { g } = wave;
    const N = 90;
    for (let line = 0; line < 3; line++) {
      const top: [number, number][] = [];
      const low: [number, number][] = [];
      for (let i = 0; i <= N; i++) {
        const p = i / N;
        const [x, y, nx, ny] = at(p);
        const a = loud(p) * Math.sin(Math.PI * p) ** 0.6 * size;
        const f = Math.sin(p * (17 + line * 6) - clock * (9 + line * 2.4) + line * 2) * a * (1 - line * 0.22);
        const f2 = Math.sin(p * (13 + line * 5) - clock * (7.4 + line * 2) + line) * a * 0.55;
        top.push([x + nx * f, y + ny * f]);
        low.push([x - nx * f2, y - ny * f2]);
      }
      g.beginPath();
      top.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.strokeStyle = ink;
      g.lineWidth = 2.4 - line * 0.6;
      g.globalAlpha = (0.95 - line * 0.27) * fade;
      g.stroke();
      low.reverse().forEach(([x, y]) => g.lineTo(x, y));
      g.closePath();
      g.fillStyle = ink;
      g.globalAlpha = 0.13 * fade;
      g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawVoice(p: Pose) {
    const { g } = wave;
    g.clearRect(0, 0, wave.w, wave.h);
    if (still) return;
    /** no line is left behind when nobody speaks */
    const shown = (a: number, b: number) => clamp((u - a) / 0.2) * clamp((b - u) / 0.35);
    const from = wide ? mouths[scene] : { x: -20, y: centre.y };
    // from the phrase to the card
    if (u > SAY && u < HIT + 0.6) {
      const dx = (centre.x - from.x) * 0.55;
      const at = (q: number): [number, number, number, number] => {
        const r = 1 - q;
        const x = r ** 3 * from.x + 3 * r * r * q * (from.x + dx) + 3 * r * q * q * (centre.x - dx) + q ** 3 * centre.x;
        const y = (r ** 3 + 3 * r * r * q) * from.y + (3 * r * q * q + q ** 3) * centre.y;
        const tx = 3 * r * r * dx + 6 * r * q * (centre.x - from.x - 2 * dx) + 3 * q * q * dx;
        const ty = 6 * r * q * (centre.y - from.y);
        const n = Math.hypot(tx, ty) || 1;
        return [x, y, -ty / n, tx / n];
      };
      ribbons(at, (q) => voice(u - q * 0.45, SAY, SAID), colour.you, 46 * scale, shown(SAY, SAID + 0.45));
    }
    // the tutor, out of the card to both sides
    if (p.tutor && u > p.tutor[0]) {
      const reach = wide ? Math.min(430, wave.w - centre.x + 40) : wave.w * 0.6;
      for (const side of [-1, 1])
        ribbons(
          (q) => [centre.x + side * q * reach, centre.y, 0, side],
          (q) => voice(u - q * 0.4, p.tutor![0], p.tutor![1]) * (1 - q * 0.55),
          colour.tutor,
          58 * scale,
          shown(p.tutor[0], p.tutor[1] + 0.4),
        );
    }
  }

  /* ---- sparks when a grade is put right, dust when the box shuts ---- */
  function drawFx() {
    const { g } = fx;
    g.clearRect(0, 0, fx.w, fx.h);
    if (still) return;
    const burst = (since: number, life: number, n: number, x: number, y: number, ink: string, speed: number, flat: number) => {
      if (since <= 0 || since > life) return;
      const t = since / life;
      g.fillStyle = ink;
      for (let i = 0; i < n; i++) {
        const seed = Math.sin(i * 127.1) * 43758.5;
        const rnd = seed - Math.floor(seed);
        const a = (i / n) * Math.PI * 2 + rnd;
        const far = speed * (0.5 + rnd * 0.6) * (1 - (1 - t) ** 3) * scale;
        const px = Math.round((3 + rnd * 5) * (1 - t * 0.6));
        g.globalAlpha = (1 - t) ** 1.4;
        g.fillRect(x + Math.cos(a) * far - px / 2, y + Math.sin(a) * far * flat + 70 * t * t * flat * scale - px / 2, px, px);
      }
      g.globalAlpha = 1;
    };
    if (scene === 4) {
      const t = (u - HIT - 0.62) / 0.8;
      if (t > 0 && t < 1) {
        g.strokeStyle = colour.good;
        g.globalAlpha = (1 - t) ** 2;
        g.lineWidth = 3 * (1 - t) + 0.5;
        g.beginPath();
        g.arc(centre.x, centre.y, (120 + 150 * (1 - (1 - t) ** 3)) * scale, 0, 7);
        g.stroke();
        g.globalAlpha = 1;
      }
      burst(u - HIT - 0.62, 1.3, 26, centre.x, centre.y, colour.good, 280, 0.9);
    }
    if (scene === 5) burst(u - 3.2, 0.8, 16, centre.x, centre.y + 225 * scale, colour.tutor, 190, 0.22);
    if (scene === 6) burst(u - HIT - 1.05, 0.7, 10, centre.x, centre.y - 18 * scale, colour.tutor, 110, 0.2);
  }

  function draw(dt: number) {
    glide.step(dt, still);
    const p = pose(scene, u);
    const to = (k: string, v: number) => glide.to(k, v);

    rows.forEach(({ b, words, bar }, i) => {
      const on = i === scene;
      if ((b.getAttribute("aria-pressed") === "true") !== on) b.setAttribute("aria-pressed", String(on));
      const said = still ? 1 : clamp((u - SAY) / (SAID - SAY));
      words.forEach((w, n) => {
        const lit = on ? clamp(said * words.length - n + 0.35) : 0;
        w.style.setProperty("--lit", `${Math.round(100 * to(`w${i}.${n}`, lit))}%`);
      });
      bar.style.transform = `scaleY(${on ? (still ? 1 : clamp(u / LENGTHS[i])) : 0})`;
      b.style.setProperty("--in", to(`in${i}`, on ? 1 : 0).toFixed(3));
    });

    const tx = to("tx", tilt.x);
    const ty = to("ty", tilt.y);
    rig.style.transform = `scale(${scale}) rotateX(${-ty * 5}deg) rotateY(${tx * 7}deg)`;
    glow.style.opacity = to("glow", p.glow).toFixed(3);

    cards.forEach((c, i) => {
      const t = p.cards[i];
      const g = (k: keyof CardPose) => to(`c${i}.${k}`, t[k]);
      c.c.style.zIndex = String(10 + p.order.indexOf(i));
      c.c.style.opacity = String(t.o < 1 ? t.o : 1);
      c.c.style.transform =
        `translate3d(${g("x").toFixed(2)}px,${g("y").toFixed(2)}px,${g("z").toFixed(2)}px) ` +
        `rotateX(${g("rx").toFixed(2)}deg) rotateY(${g("ry").toFixed(2)}deg) rotate(${g("rz").toFixed(2)}deg) scale(${g("s").toFixed(4)})`;
      const peel = g("peel");
      foldSticker(c.clip, c.flap, 216, 96, peel);
      c.sticker.style.display = peel > 0.985 ? "none" : "";
      c.ans.style.opacity = String(clamp(peel / 0.15));
      for (const [el, v] of [[c.again, g("again")], [c.good, g("good")]] as const) {
        el.style.opacity = String(clamp(v * 1.4));
        el.style.transform = `rotate(-5deg) scale(${1.7 - 0.7 * v})`;
      }
      const reading = i === PILES[scene][0] ? p.read : 1;
      c.words.forEach((w, n) => (w.style.opacity = to(`q${i}.${n}`, reading >= 1 ? 1 : clamp(reading * c.words.length - n + 0.3, 0.28)).toFixed(2)));
    });

    const s = to("strip", p.strip);
    strip.style.transform = `translate3d(0,${(lerp(90, 188, s)).toFixed(1)}px,-4px) rotate(${(1.5 * s).toFixed(2)}deg)`;
    strip.style.opacity = String(clamp(s * 4));
    const by = to("box", p.boxY);
    const sq = p.squash;
    box.all.forEach((b) => {
      b.style.transform = `translate3d(0,${(196 + by * 260).toFixed(1)}px,0) scale(${(1 + sq * 0.07).toFixed(3)},${(1 - sq * 0.12).toFixed(3)})`;
      b.style.opacity = String(clamp((1 - by) * 3));
    });
    const lid = to("lid", p.lid);
    box.l.style.transform = `rotate(${(-118 * lid).toFixed(1)}deg)`;
    box.r.style.transform = `rotate(${(118 * lid).toFixed(1)}deg)`;
    const m = to("musgo", p.musgo);
    const air = still ? 0 : Math.sin(Math.PI * clamp(m)) * 90;
    musgo.style.transform = `translate3d(0,${(lerp(60, -66, m) - air).toFixed(1)}px,0) scale(${clamp(m, 0.3, 1.1).toFixed(3)})`;
    musgo.style.opacity = String(clamp(m * 3));
    const r = to("recap", p.recap);
    recap.style.transform = `translate3d(0,${(-186 + 22 * (1 - r)).toFixed(1)}px,0)`;
    recap.style.opacity = r.toFixed(3);

    drawVoice(p);
    drawFx();
  }

  /** The round starts over: cards that left come back from above, not through the table. */
  function enter(next: number) {
    const last = scene;
    scene = next;
    u = 0;
    if (next === 0 && last === 6)
      pose(0, 0).cards.forEach((c, i) =>
        (Object.keys(c) as (keyof CardPose)[]).forEach((k) => glide.set(`c${i}.${k}`, c[k])),
      );
  }

  let visible = false;
  let running = false;
  let prev = 0;
  function frame(now: number) {
    if (!visible || document.hidden || still) return void (running = false);
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (!paused) {
      clock += dt;
      u += dt;
      if (u >= LENGTHS[scene]) enter((scene + 1) % rows.length);
    }
    draw(dt);
    requestAnimationFrame(frame);
  }
  function wake() {
    if (still) {
      u = STILL[scene];
      return draw(0);
    }
    if (running || !visible || document.hidden) return;
    running = true;
    prev = performance.now();
    requestAnimationFrame(frame);
  }
  function sync() {
    const label = paused ? pause.dataset.playLabel! : pause.dataset.pauseLabel!;
    pause.hidden = still;
    pause.setAttribute("aria-label", label);
    pause.title = label;
    $("[data-icon-pause]").toggleAttribute("hidden", paused);
    $("[data-icon-play]").toggleAttribute("hidden", !paused);
  }

  rows.forEach(({ b }, i) =>
    b.addEventListener("click", () => {
      enter(i);
      paused = false;
      sync();
      wake();
    }),
  );
  pause.addEventListener("click", () => {
    paused = !paused;
    sync();
  });
  if (matchMedia("(hover: hover)").matches) {
    stage.addEventListener("pointermove", (e) => {
      const r = stage.getBoundingClientRect();
      tilt.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      tilt.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    });
    stage.addEventListener("pointerleave", () => (tilt.x = tilt.y = 0));
  }
  document.addEventListener("engram:theme", () => {
    readColours();
    if (still) wake();
  });
  document.addEventListener("visibilitychange", wake);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => {
    still = reduceMotion();
    sync();
    wake();
  });
  new ResizeObserver(() => {
    measure();
    if (still) wake();
  }).observe(root);
  document.fonts?.ready.then(measure);
  new IntersectionObserver((e) => {
    visible = e[0].isIntersecting;
    wake();
  }).observe(root);
  readColours();
  measure();
  sync();
  draw(0);
  wake();
}
