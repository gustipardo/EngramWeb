/** What the landing's animated scenes share: easings, a canvas that fits, and `film`. */
import { reduceMotion } from "./musgo";

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 → 1 between a and b seconds, eased at both ends */
export const ramp = (u: number, a: number, b: number) => {
  const t = clamp((u - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** same, arriving with a little overshoot */
export const spring = (u: number, a: number, len = 0.7) => {
  const t = clamp((u - a) / len);
  return t <= 0 ? 0 : 1 - Math.exp(-6 * t) * Math.cos(9 * t) * (1 - t);
};
/** 0 → 1 → 0 between a and b */
export const bump = (u: number, a: number, b: number) => Math.sin(Math.PI * clamp((u - a) / (b - a)));
/** a repeatable random number in 0..1 for the whole number i */
export const seeded = (i: number) => {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

export class Ink {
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

/**
 * A short scene that plays once when most of it is on screen, ends on its still picture
 * and plays again under the pointer or on a tap. `draw(u)` draws the instant u, in
 * seconds; `draw(length)` is the still, the only thing drawn under reduced motion.
 */
export function film(root: HTMLElement, length: number, draw: (u: number) => void) {
  let from = 0;
  let playing = false;
  let done = false;
  function frame(now: number) {
    const u = Math.min(length, Math.max(0, now - from) / 1000);
    draw(u);
    if (u < length) return void requestAnimationFrame(frame);
    playing = false;
    done = true;
  }
  function play() {
    if (playing || reduceMotion()) return;
    playing = true;
    from = performance.now();
    requestAnimationFrame(frame);
  }
  if (reduceMotion()) return draw(length);
  draw(0);
  const seen = new IntersectionObserver(
    (e) => {
      if (!e[0].isIntersecting) return;
      seen.disconnect();
      play();
    },
    { threshold: 0.6 },
  );
  seen.observe(root);
  const again = () => done && play();
  root.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && again());
  root.addEventListener("click", again);
}
