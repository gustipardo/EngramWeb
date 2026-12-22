/**
 * The walk under the last call (components/CTA.astro): Musgo hops along a path, and each
 * landing answers the card that was waiting there. Pixel art drawn on a small canvas
 * that CSS enlarges, so Musgo's pixels and the landscape's are the same size. The ground
 * moves only while he is in the air. Day: sun and clouds; night: moon and stars.
 * Loops on screen, stops with its Pause button; reduced motion: one still picture.
 */
import { decodeMusgoFrame, MUSGO_ANIMATIONS, MUSGO_FRAME_MS } from "../lib/musgo";
import { MUSGO_FRAMES } from "../lib/musgoFrames";
import { clamp, ramp, seeded } from "./motion";
import { reduceMotion } from "./musgo";

const HOP = MUSGO_ANIMATIONS.salto.slice(0, 14);
const HOP_S = (HOP.length * MUSGO_FRAME_MS) / 1000;
/** from one card to the next, in scene pixels */
const STEP = 74;
const ROLES: Record<string, string> = {
  a: "outline", b: "shadow", c: "body", d: "light", e: "shine", f: "belly", g: "belly-shade", h: "pupil",
  i: "eye", j: "stroke", k: "leaf", l: "grey", m: "water", n: "red", o: "cream", p: "spark",
};
const ASK = [".XXX.", "X...X", "...X.", "..X..", ".....", "..X.."];
const OK = ["......X", ".....XX", "X...XX.", "XX.XX..", ".XXX...", "..X...."];

export function runWalk(root: HTMLElement) {
  const cv = root.querySelector<HTMLCanvasElement>("[data-land]")!;
  const g = cv.getContext("2d")!;
  const button = root.querySelector<HTMLButtonElement>("[data-pause]")!;
  const frames = HOP.map((f) => decodeMusgoFrame(MUSGO_FRAMES[f]));
  const rest = decodeMusgoFrame(MUSGO_FRAMES[0]);
  let W = 0;
  let H = 0;
  let ink: Record<string, string> = {};
  let night = false;
  /** the title, the line and the button, in scene pixels */
  let words = { left: 0, right: 0, top: 24, bottom: 0 };

  function readColours() {
    const cs = getComputedStyle(root);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    night = document.documentElement.dataset.night === "1";
    ink = {
      felt: v("--cafe-felt"), felt2: v("--cafe-felt2"), text: v("--cafe-ink"), surface: v("--cafe-surface"),
      card: v("--cafe-study-card-from"), edge: v("--cafe-study-card-border"), good: v("--mesa-good"),
      coffee: v("--cafe-back"), leaf: v("--cafe-musgo-body"), leaf2: v("--cafe-musgo-light"), dark: v("--cafe-musgo-shadow"),
      spark: v("--cafe-musgo-spark"), ground: v("--cafe-material-button-from"),
    };
    for (const [k, role] of Object.entries(ROLES)) ink[`m${k}`] = v(`--cafe-musgo-${role}`);
  }
  function fit() {
    const px = root.clientWidth < 640 ? 3 : 4;
    W = Math.ceil(root.clientWidth / px);
    H = Math.ceil(root.clientHeight / px);
    cv.width = W;
    cv.height = H;
    const o = root.getBoundingClientRect();
    const all = Array.from(root.querySelector(".wrap")!.children, (e) => e.getBoundingClientRect());
    words = {
      left: (Math.min(...all.map((r) => r.left)) - o.left) / px - 4,
      right: (Math.max(...all.map((r) => r.right)) - o.left) / px + 4,
      top: (Math.min(...all.map((r) => r.top)) - o.top) / px - 6,
      bottom: (Math.max(...all.map((r) => r.bottom)) - o.top) / px + 4,
    };
  }
  const box = (c: string, x: number, y: number, w: number, h: number, a = 1) => {
    g.globalAlpha = a;
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    g.globalAlpha = 1;
  };
  const glyph = (rows: string[], c: string, x: number, y: number) =>
    rows.forEach((r, j) => [...r].forEach((ch, i) => ch === "X" && box(c, x + i, y + j, 1, 1)));
  /** a filled pixel disc */
  function disc(c: string, x: number, y: number, r: number, a = 1) {
    for (let j = -r; j <= r; j++) {
      const w = Math.floor(Math.sqrt(r * r - j * j + r * 0.6));
      box(c, x - w, y + j, 2 * w + 1, 1, a);
    }
  }
  /** a crescent: the disc minus the same disc moved aside */
  function moon(c: string, x: number, y: number, r: number) {
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++)
        if (i * i + j * j <= r * r + r * 0.6 && (i - 5) ** 2 + (j + 3) ** 2 > r * r - r) box(c, x + i, y + j, 1, 1);
  }
  /** things repeated along the way at their own distance (depth 0 far, 1 near) */
  function along(way: number, depth: number, gap: number, seed: number, put: (x: number, i: number) => void) {
    const off = way * depth;
    for (let i = Math.floor((off - 40) / gap); i * gap - off < W + 40; i++)
      put(i * gap + (seeded(i + seed) - 0.5) * gap * 0.6 - off, i);
  }
  function hills(way: number, depth: number, base: number, tall: number, seed: number, c: string, a: number) {
    const off = Math.round(way * depth);
    for (let x = 0; x < W; x++) {
      const p = x + off;
      const y = base - tall * (0.5 + 0.3 * Math.sin(p / 47 + seed) + 0.2 * Math.sin(p / 19 + seed * 2));
      box(c, x, y, 1, H - y, a);
    }
  }
  function tree(x: number, y: number, i: number, far: boolean) {
    const a = far ? 0.45 : 1;
    const s = far ? 0.7 : 1;
    const h = (15 + seeded(i) * 9) * s;
    box(ink.ground, x - 1, y - h * 0.6, 3 * s, h * 0.6, a);
    if (seeded(i + 5) > 0.5) {
      // a pine: steps of three
      for (let k = 0; k < 4; k++) box(k % 2 ? ink.leaf : ink.dark, x - (2 + k * 2) * s, y - h - 9 * s + k * 5 * s, (5 + k * 4) * s, 5 * s, a);
    } else {
      disc(ink.dark, Math.round(x), Math.round(y - h), Math.round(9 * s), a);
      disc(ink.leaf, Math.round(x - 1), Math.round(y - h - 1), Math.round(7 * s), a);
      disc(ink.leaf2, Math.round(x - 3 * s), Math.round(y - h - 4 * s), Math.round(3 * s), a);
    }
  }
  function lamp(x: number, y: number) {
    box(ink.text, x, y - 44, 2, 44, 0.75);
    box(ink.text, x - 3, y - 47, 8, 3, 0.75);
    if (night) {
      disc(ink.spark, Math.round(x + 1), Math.round(y - 42), 11, 0.13);
      disc(ink.spark, Math.round(x + 1), Math.round(y - 42), 6, 0.2);
    }
    box(night ? ink.spark : ink.surface, x - 1, y - 44, 4, 3);
  }

  function draw(t: number, still = false) {
    const hop = Math.floor(t / HOP_S);
    const f = (t / HOP_S - hop) * HOP.length;
    // in the air from the fourth to the tenth frame
    const air = clamp((f - 3) / 6.5);
    const way = (hop + (air * 0.75 + ramp(air, 0, 1) * 0.25)) * STEP;
    const ground = H - 16;
    const me = Math.round(W < 160 ? W * 0.42 : W * 0.36);
    g.clearRect(0, 0, W, H);

    // sky
    const high = Math.min(24, words.top - 11);
    if (night) {
      for (let i = 0; i < 46; i++) {
        const on = 0.25 + 0.55 * Math.abs(Math.sin(t * (0.6 + seeded(i)) + i));
        const x = (seeded(i) * W * 1.1 + W + 10 - ((way * 0.02) % W)) % W;
        const y = seeded(i + 60) * (H - 70);
        // none among the words, where they would read as full stops
        if (y > words.top && y < words.bottom && x > words.left && x < words.right) continue;
        box(ink.mi, x, y, 1, 1, on);
      }
      moon(ink.mo, Math.round(W * 0.86), high, 9);
    } else {
      disc(ink.spark, Math.round(W * 0.86), high, 14, 0.25);
      disc(ink.spark, Math.round(W * 0.86), high, 9);
      along(way + t * 14, 0.06, 90, 3, (x, i) => {
        const y = 5 + seeded(i + 8) * (words.top - 14);
        box(ink.surface, x, y, 26, 5, 0.75);
        box(ink.surface, x + 5, y - 4, 13, 4, 0.75);
      });
    }
    hills(way, 0.08, H - 30, 34, 1, ink.coffee, 0.16);
    hills(way, 0.18, H - 22, 26, 4, ink.leaf, 0.28);
    along(way, 0.35, 38, 20, (x, i) => tree(x, ground - 3, i, true));
    // the path
    box(ink.leaf, 0, ground - 4, W, H, 0.55);
    along(way, 0.7, 96, 50, (x, i) => tree(x, ground - 1, i, false));
    along(way, 0.7, 190, 80, (x) => lamp(x, ground - 1));
    box(ink.ground, 0, ground, W, H, 1);
    box(ink.felt, 0, ground, W, 2, 0.6);
    along(way, 1, 9, 120, (x, i) => box(seeded(i + 1) > 0.5 ? ink.felt : ink.text, x, ground + 4 + seeded(i + 2) * 9, 2 + seeded(i + 3) * 3, 1, 0.35));

    // the cards waiting on the path; the one he lands by is answered and goes up
    for (let i = Math.floor((way - me) / STEP) - 1; i * STEP - way + me < W + 20; i++) {
      const x = Math.round(i * STEP - way + me + 30);
      if (x < -30) continue;
      const since = still ? (i < hop ? 9 : -1) : t - (i - 1) * HOP_S - (9.5 / HOP.length) * HOP_S;
      if (i < 1 || since > 1.5) continue;
      const got = since > 0;
      const rise = got ? ramp(since, 0.35, 1.5) * 34 + Math.sin(clamp(since / 0.3) * Math.PI) * 5 : Math.sin(t * 2 + i) * 1.5;
      const a = got ? 1 - ramp(since, 0.9, 1.5) : 1;
      const y = ground - 36 - rise;
      const turn = got ? Math.abs(Math.cos(clamp(since / 0.4) * Math.PI)) : 1;
      const w = Math.max(2, 19 * turn);
      box(ink.text, x - w / 2 + 1, y + 1, w + 1, 26, 0.25 * a);
      box(ink.edge, x - w / 2 - 1, y - 1, w + 2, 27, a);
      box(ink.card, x - w / 2, y, w, 25, a);
      if (turn > 0.8) {
        g.globalAlpha = a;
        if (got && since > 0.2) glyph(OK, ink.good, x - 3, y + 9);
        else glyph(ASK, ink.ground, x - 2, y + 9);
      }
      if (got && since < 0.9)
        for (let k = 0; k < 14; k++) {
          const an = (k / 14) * 6.28 + seeded(k);
          const far = (12 + 18 * seeded(k + 4)) * (1 - (1 - since / 0.9) ** 3);
          box(k % 3 ? ink.good : ink.spark, x + Math.cos(an) * far, y + 12 + Math.sin(an) * far, 2, 2, 1 - since / 0.9);
        }
    }

    // Musgo, his feet on the path
    const rows = still ? rest : frames[Math.min(HOP.length - 1, Math.floor(f))];
    const jump = still ? 0 : Math.round(Math.sin(Math.PI * air) * 17);
    const top = ground + 3 - rows.length - jump;
    box(ink.dark, me - 13 + jump / 4, ground + 1, 26 - jump / 2, 2, 0.45);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; ) {
        const c = row[x];
        let n = 1;
        while (row[x + n] === c) n++;
        if (c !== ".") box(ink[`m${c}`], me - 20 + x, top + y, n, 1);
        x += n;
      }
    });
    // grass in front
    along(way, 1.35, 23, 200, (x, i) => {
      const h = 3 + seeded(i) * 5;
      box(ink.dark, x, H - h, 1, h);
      box(ink.leaf, x + 2, H - h - 2, 1, h + 2);
      box(ink.leaf2, x + 4, H - h + 1, 1, h);
    });
  }

  let t = 0;
  let prev = 0;
  let near = false;
  let running = false;
  let paused = false;
  const show = () => (reduceMotion() ? draw(0, true) : draw(t));
  function frame(now: number) {
    if (!near || paused || document.hidden || reduceMotion()) return void (running = false);
    t += Math.min(0.1, (now - prev) / 1000);
    prev = now;
    draw(t);
    requestAnimationFrame(frame);
  }
  function wake() {
    if (running || !near || paused || document.hidden || reduceMotion()) return;
    running = true;
    prev = performance.now();
    requestAnimationFrame(frame);
  }
  function sync() {
    const label = paused ? button.dataset.playLabel! : button.dataset.pauseLabel!;
    button.hidden = reduceMotion();
    button.setAttribute("aria-label", label);
    button.title = label;
    button.querySelector("[data-icon-pause]")!.toggleAttribute("hidden", paused);
    button.querySelector("[data-icon-play]")!.toggleAttribute("hidden", !paused);
  }
  button.addEventListener("click", () => {
    paused = !paused;
    sync();
    wake();
  });
  document.addEventListener("engram:theme", () => {
    readColours();
    show();
  });
  document.addEventListener("visibilitychange", wake);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => {
    sync();
    show();
    wake();
  });
  new ResizeObserver(() => {
    fit();
    show();
  }).observe(root);
  new IntersectionObserver((e) => {
    near = e[0].isIntersecting;
    wake();
  }).observe(root);
  readColours();
  fit();
  show();
  sync();
}
