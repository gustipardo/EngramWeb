/**
 * Musgo's frames, 8 fps (App Musgo.tsx): each [data-musgo] loops its animation; one
 * with data-musgo-play plays it once when it first scrolls into view and again when
 * pressed, then goes back to the loop. Off screen or in a hidden tab nothing redraws.
 * Reduced motion: the first frame, still.
 */
import {
  MUSGO_ANIMATIONS,
  MUSGO_FRAME_MS,
  musgoFramePaths,
  type MusgoAnimation,
} from "../lib/musgo";

export const reduceMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Sprite {
  svg: SVGSVGElement;
  loop: readonly number[];
  shot: readonly number[] | null;
  shotAt: number;
  last: number;
  visible: boolean;
}

const sprites = new Map<Element, Sprite>();

/** Play a one-shot on an element already set up by this module. */
export function playMusgo(el: Element, animation?: MusgoAnimation) {
  const s = sprites.get(el);
  const name = animation ?? ((el as HTMLElement).dataset.musgoPlay as MusgoAnimation);
  if (!s || !name || reduceMotion()) return;
  s.shot = MUSGO_ANIMATIONS[name];
  s.shotAt = performance.now();
}

/** Switch the looping animation (the hero demo changes it with the session phase). */
export function loopMusgo(el: Element, animation: MusgoAnimation) {
  const s = sprites.get(el);
  if (s) s.loop = MUSGO_ANIMATIONS[animation];
}

export function setupMusgo(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>("[data-musgo]").forEach((el) => {
    if (sprites.has(el)) return;
    const svg = el.querySelector("svg");
    if (!svg) return;
    sprites.set(el, {
      svg,
      loop: MUSGO_ANIMATIONS[el.dataset.musgo as MusgoAnimation] ?? MUSGO_ANIMATIONS.reposo,
      shot: null,
      shotAt: 0,
      last: -1,
      visible: false,
    });
    seen.observe(el);
    if (el.tagName === "BUTTON") el.addEventListener("click", () => playMusgo(el));
  });
}

const greeted = new WeakSet<Element>();
const seen = new IntersectionObserver((entries) =>
  entries.forEach((e) => {
    const s = sprites.get(e.target);
    if (!s) return;
    s.visible = e.isIntersecting;
    const el = e.target as HTMLElement;
    if (e.isIntersecting && el.dataset.musgoPlay && !greeted.has(el)) {
      greeted.add(el);
      setTimeout(() => playMusgo(el), 300);
    }
  }),
);

if (!reduceMotion()) {
  const t0 = performance.now();
  setInterval(() => {
    if (document.hidden) return;
    const now = performance.now();
    sprites.forEach((s) => {
      if (!s.visible) return;
      let frame: number;
      if (s.shot) {
        const n = Math.floor((now - s.shotAt) / MUSGO_FRAME_MS);
        if (n >= s.shot.length) {
          s.shot = null;
          frame = s.loop[0];
        } else frame = s.shot[n];
      } else {
        const n = Math.floor((now - t0) / MUSGO_FRAME_MS);
        frame = s.loop[n % s.loop.length];
      }
      if (frame !== s.last) {
        s.svg.innerHTML = musgoFramePaths(frame);
        s.last = frame;
      }
    });
  }, MUSGO_FRAME_MS / 2);
}

setupMusgo();
