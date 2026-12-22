/**
 * "The ones you know leave. The ones you miss come back." (components/Manifesto.astro).
 * The section is taller than the screen and its picture stays put; how far it has been
 * scrolled is the clock. Three turns: the known card, the missed one, and the missed one
 * again, known by now.
 */
import { clamp, Ink, lerp, ramp, seeded, spring } from "./motion";
import { reduceMotion } from "./musgo";

interface Spot {
  x: number;
  y: number;
  s: number;
  rz: number;
  /** 0 face up, 180 face down */
  ry: number;
}
const TURNS = [
  { from: 0.02, to: 0.34, card: "known", good: true },
  { from: 0.34, to: 0.72, card: "missed", good: false },
  { from: 0.72, to: 0.98, card: "missed", good: true },
] as const;
const STAMPED = 0.42;
const GO = 0.56;

export function runFlow(root: HTMLElement) {
  const $ = <T extends Element = HTMLElement>(s: string, el: Element = root) => el.querySelector<T>(s)!;
  const pin = $("[data-pin]");
  const table = $("[data-table]");
  const halves = Array.from(root.querySelectorAll<HTMLElement>("[data-half]"));
  const cards = Object.fromEntries(
    ["known", "missed"].map((k) => {
      const c = $(`[data-c="${k}"]`);
      return [k, { c, again: $("[data-again-stamp]", c), good: $("[data-good-stamp]", c) }];
    }),
  );
  const ink = new Ink($<HTMLCanvasElement>("[data-trail]"));
  let colour = { good: "", again: "" };
  function readColours() {
    const cs = getComputedStyle(root);
    colour = { good: cs.getPropertyValue("--tape-good").trim(), again: cs.getPropertyValue("--cafe-miss-felt").trim() };
  }

  /** Where a card is, q of the way through its turn. */
  function spot(q: number, good: boolean): Spot {
    const scale = Math.min(1, ink.w / 620 + 0.2);
    const up = ramp(q, 0, 0.34);
    const go = clamp((q - GO) / (1 - GO));
    const at: Spot = {
      x: 0, y: -34 * scale * up, s: scale * lerp(1, 1.24, up), rz: -2 * up, ry: 180 * (1 - up),
    };
    if (good) {
      const e = go * go * (1.6 - 0.6 * go);
      at.x += (ink.w / 2 + 240) * e;
      at.y -= Math.sin(e * Math.PI * 0.75) * ink.h * 0.16;
      at.rz += 26 * e;
    } else {
      // out to the left, over the top of the turn and back in under the deck
      const e = ramp(go, 0, 1);
      const reach = Math.min(ink.w * 0.4, 430);
      at.x -= reach * Math.sin(Math.PI * e);
      at.y += (34 * scale) * e + Math.sin(2 * Math.PI * e) * -ink.h * 0.12;
      at.rz -= 24 * Math.sin(Math.PI * e);
      at.s = lerp(at.s, scale, e);
      at.ry = 180 * ramp(e, 0.45, 0.95);
    }
    return at;
  }

  function place(name: string, at: Spot, z: number) {
    const { c } = cards[name];
    c.style.zIndex = String(z);
    c.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) rotate(${at.rz.toFixed(2)}deg) rotateY(${at.ry.toFixed(1)}deg) scale(${at.s.toFixed(4)})`;
  }
  function stamp(name: string, good: boolean, v: number) {
    const { again, good: ok } = cards[name];
    for (const [el, on] of [[again, !good], [ok, good]] as const) {
      el.style.opacity = on ? String(clamp(v * 2)) : "0";
      el.style.transform = `translateX(-50%) rotate(-5deg) scale(${lerp(1.8, 1, spring(v, 0, 1))})`;
    }
  }
  /** pixels left behind along the way, and the burst when it goes */
  function trail(q: number, good: boolean) {
    const { g } = ink;
    const cx = ink.w / 2;
    const cy = ink.h * 0.68;
    g.fillStyle = good ? colour.good : colour.again;
    for (let i = 0; i < 46; i++) {
      const back = (i / 46) * 0.34;
      const was = q - back;
      if (was <= GO + 0.01 || q <= GO) continue;
      const p = spot(Math.min(1, was), good);
      const px = 3 + Math.round(seeded(i) * 6);
      const fade = (1 - i / 46) ** 1.5 * (1 - ramp(q, 0.9, 1.1));
      g.globalAlpha = 0.75 * fade;
      g.fillRect(cx + p.x + (seeded(i + 90) - 0.5) * 150 * p.s, cy + p.y + (seeded(i + 40) - 0.5) * 190 * p.s, px, px);
    }
    const t = (q - STAMPED) / 0.16;
    if (t > 0 && t < 1)
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + seeded(i);
        const far = (110 + 120 * seeded(i + 7)) * (1 - (1 - t) ** 3);
        const px = 3 + Math.round(seeded(i + 3) * 5);
        g.globalAlpha = (1 - t) ** 1.3;
        g.fillRect(cx + Math.cos(a) * far, cy - 34 + Math.sin(a) * far, px, px);
      }
    g.globalAlpha = 1;
  }

  function draw(p: number) {
    ink.g.clearRect(0, 0, ink.w, ink.h);
    const scale = Math.min(1, ink.w / 620 + 0.2);
    table.querySelectorAll<HTMLElement>(".pile").forEach((el) => (el.style.scale = String(scale)));
    const down: Spot = { x: 0, y: 0, s: scale, rz: 0, ry: 180 };
    const turn = p < TURNS[1].from ? 0 : p < TURNS[2].from ? 1 : 2;
    place("known", turn ? { ...down, x: ink.w } : down, 6);
    place("missed", down, 5);
    const { from, to, card, good } = TURNS[turn];
    const q = clamp((p - from) / (to - from));
    // coming back it slides in under the pile
    place(card, spot(q, good), !good && q > 0.86 ? 0 : 8);
    stamp(card, good, clamp((q - STAMPED + 0.05) / 0.1));
    trail(q, good);
    // the sentence that is happening is the one that is lit
    const second = ramp(p, 0.3, 0.38) * (1 - ramp(p, 0.72, 0.78));
    const first = 1 - ramp(p, 0.3, 0.38) + ramp(p, 0.72, 0.78);
    [first, second + ramp(p, 0.9, 0.98)].forEach((v, i) => {
      if (halves[i]) {
        halves[i].style.opacity = String(lerp(0.28, 1, clamp(v)).toFixed(3));
        halves[i].style.transform = `scale(${lerp(0.96, 1, clamp(v)).toFixed(4)})`;
      }
    });
  }
  /** one of each, on their way */
  function still() {
    ink.g.clearRect(0, 0, ink.w, ink.h);
    place("known", { ...spot(0.5, true), x: Math.min(ink.w * 0.27, 250), rz: 8 }, 8);
    place("missed", { ...spot(0.5, false), x: -Math.min(ink.w * 0.27, 250), rz: -8 }, 7);
    stamp("known", true, 1);
    stamp("missed", false, 1);
    halves.forEach((h) => (h.style.opacity = h.style.transform = ""));
  }

  let shown = 0;
  let near = false;
  let running = false;
  let prev = 0;
  const target = () => clamp(-root.getBoundingClientRect().top / Math.max(1, root.offsetHeight - pin.offsetHeight));
  function frame(now: number) {
    if (!near || reduceMotion()) return void (running = false);
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    const to = target();
    const next = shown + (to - shown) * (1 - Math.exp(-dt * 9));
    if (Math.abs(next - shown) > 0.00005 || shown === 0) draw(next);
    shown = next;
    requestAnimationFrame(frame);
  }
  function wake() {
    if (reduceMotion()) return still();
    if (running || !near) return;
    running = true;
    prev = performance.now();
    requestAnimationFrame(frame);
  }
  function setup() {
    root.toggleAttribute("data-live", !reduceMotion());
    ink.fit();
    if (reduceMotion()) still();
    else draw(shown);
  }
  readColours();
  setup();
  new ResizeObserver(setup).observe(pin);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", () => {
    setup();
    wake();
  });
  document.addEventListener("engram:theme", () => {
    readColours();
    if (!reduceMotion()) draw(shown);
  });
  new IntersectionObserver((e) => {
    near = e[0].isIntersecting;
    wake();
  }).observe(root);
}
