/**
 * The short scenes of the lower half of the page (`film` in motion.ts): the three kinds
 * of deck (Decks.astro), the three facts (Details.astro) and the minutes (Pricing.astro).
 * Each ends on the picture the page has without scripts.
 */
import { bump, clamp, film, Ink, lerp, ramp, spring } from "./motion";

const all = (root: Element, s: string) => Array.from(root.querySelectorAll<HTMLElement>(s));

/** Decks you already have: the due counts go down, a card turned for each one. */
function due(root: HTMLElement) {
  const rows = all(root, "[data-row]").map((r) => ({
    r,
    back: r.querySelector<HTMLElement>("i")!,
    n: r.querySelector<HTMLElement>("b")!,
    from: Number(r.querySelector("b")!.textContent),
  }));
  film(root, 5.2, (u) =>
    rows.forEach(({ r, back, n, from }, k) => {
      const inn = spring(u, 0.1 + k * 0.13, 0.8);
      r.style.transform = `translateX(${(-46 * (1 - inn)).toFixed(1)}px)`;
      r.style.opacity = String(clamp(inn * 1.5));
      const at = clamp((u - 1.1 - k * 1.25) / 1.3) * 5;
      const done = Math.floor(at);
      const part = at - done;
      n.textContent = String(from - done);
      n.style.transform = `scale(${1 + 0.28 * bump(part, 0, 0.45) * (done > 0 && done < 5 ? 1 : 0)})`;
      back.style.transform = `translateY(${(-5 * Math.sin(Math.PI * part)).toFixed(1)}px) rotateY(${(180 * ramp(part, 0, 1) + 180 * done).toFixed(0)}deg)`;
    }),
  );
}

/** Your own: a card grows out of the empty space, gets written and makes room. */
function make(root: HTMLElement) {
  const card = root.querySelector<HTMLElement>("[data-new]")!;
  const slot = root.querySelector<HTMLElement>("[data-slot]")!;
  const plus = slot.querySelector<SVGElement>("svg")!;
  const letters = all(card, "span");
  film(root, 4.2, (u) => {
    const step = slot.offsetLeft - card.offsetLeft - (card.offsetWidth - slot.offsetWidth) / 2;
    const born = spring(u, 0.75, 0.8);
    const move = ramp(u, 2.7, 3.4);
    plus.style.transform = `rotate(${90 * ramp(u, 0.3, 0.8) + 90 * ramp(u, 3.1, 3.7)}deg) scale(${1 + 0.5 * bump(u, 0.3, 0.8) + 0.3 * bump(u, 3.1, 3.7)})`;
    card.style.opacity = String(clamp(born * 3));
    card.style.transform =
      `translate(${(step * (1 - move)).toFixed(1)}px,${(-26 * Math.sin(Math.PI * move)).toFixed(1)}px) ` +
      `rotate(${(-3 * move - 7 * Math.sin(Math.PI * move)).toFixed(2)}deg) scale(${lerp(0.3, 1, born).toFixed(3)})`;
    letters.forEach((l, i) => (l.style.opacity = u > 1.35 + (i / letters.length) * 1.1 ? "1" : "0"));
  });
}

/** From your notes: you ask, the files go into Musgo and cards come out. */
function write(root: HTMLElement) {
  const files = all(root, "[data-file]");
  const flying = all(root, "[data-flying]");
  const cards = all(root, "[data-card]");
  const toad = root.querySelector<HTMLElement>("[data-toad]")!;
  const letters = all(root, "[data-ask] span");
  film(root, 5.6, (u) => {
    root.toggleAttribute("data-typing", u < 1.5);
    letters.forEach((l, i) => (l.style.opacity = u > 0.2 + (i / letters.length) * 1.3 ? "1" : "0"));
    const mouth = toad.offsetLeft + toad.offsetWidth / 2;
    let gulp = 0;
    flying.forEach((f, i) => {
      const a = 1.6 + i * 0.42;
      const t = ramp(u, a, a + 0.62);
      const go = mouth - files[i].offsetLeft - files[i].offsetWidth / 2;
      f.style.opacity = t > 0 && t < 1 ? "1" : "0";
      f.style.transform = `translate(${(go * t).toFixed(1)}px,${(-62 * Math.sin(Math.PI * t) + 6 * t).toFixed(1)}px) rotate(${(190 * t).toFixed(0)}deg) scale(${lerp(1, 0.2, t).toFixed(3)})`;
      gulp += bump(u, a + 0.56, a + 0.86);
    });
    cards.forEach((c, i) => {
      const a = 2.95 + i * 0.36;
      const t = ramp(u, a, a + 0.55);
      const from = mouth - (c.parentElement!.offsetLeft + c.offsetLeft + c.offsetWidth / 2);
      c.style.opacity = t > 0 ? "1" : "0";
      c.style.transform = `translate(${(from * (1 - t)).toFixed(1)}px,${(-48 * Math.sin(Math.PI * t)).toFixed(1)}px) rotate(${lerp(-200, (i - 1.5) * 7, t).toFixed(1)}deg) scale(${lerp(0.2, 1, t).toFixed(3)})`;
      gulp -= 0.8 * bump(u, a - 0.08, a + 0.22);
    });
    toad.style.transform = `scale(${(1 + 0.2 * gulp).toFixed(3)},${(1 - 0.17 * gulp).toFixed(3)})`;
  });
}

/** Any subject: the three cards turn over and over, a different one each time. */
function subjects(root: HTMLElement) {
  const cards = all(root, "[data-subject]").map((el) => ({ el, text: el.querySelector<HTMLElement>("span")!, last: el.innerText.trim() }));
  const before = [["A", "∑", "¿?"], ["♪", "%", "ñ"], ["§", "H₂O", "+ −"]];
  film(root, 4.6, (u) =>
    cards.forEach(({ el, text, last }, k) => {
      const seq = [...before[k], last];
      const at = clamp((u - 0.4 - k * 0.22) / 3.4) * 3;
      const n = Math.floor(at);
      const part = ramp(at - n, 0.15, 0.85);
      text.textContent = seq[Math.min(3, part > 0.5 ? n + 1 : n)];
      const turn = part < 0.5 ? part * 180 : part * 180 - 180;
      el.style.transform = `translateY(${(-16 * Math.sin(Math.PI * part)).toFixed(1)}px) rotateY(${turn.toFixed(1)}deg)`;
    }),
  );
}

/** How strict: each level fills one block further. */
function levels(root: HTMLElement) {
  const rows = all(root, "p").map((p) => all(p, "[data-on]"));
  film(root, 3, (u) =>
    rows.forEach((bars, r) =>
      bars.forEach((b, i) => {
        const t = spring(u, 0.25 + r * 0.55 + i * 0.22, 0.7);
        b.style.transform = `scaleX(${t.toFixed(3)}) translateY(${(-7 * (1 - clamp(t))).toFixed(1)}px)`;
      }),
    ),
  );
}

/** Screen off: the picture folds to a line and goes; the voices carry on. */
function dark(root: HTMLElement) {
  const lit = root.querySelector<HTMLElement>("[data-lit]")!;
  const bars = all(root, "[data-voice] i");
  const tall = bars.map((b) => parseFloat(b.style.height));
  film(root, 7, (u) => {
    lit.style.opacity = u < 2.1 ? "1" : "0";
    lit.style.transform = `scale(${lerp(1, 0.02, ramp(u, 1.9, 2.1)).toFixed(3)},${lerp(1, 0.012, ramp(u, 1.5, 1.85)).toFixed(3)})`;
    const calm = ramp(u, 5.8, 7);
    bars.forEach((b, i) => {
      const talk = Math.abs(Math.sin(u * 5.2 - i * 0.55) * 0.75 + Math.sin(u * 9.1 + i * 1.3) * 0.35);
      b.style.transform = `scaleY(${lerp(0.15 + talk, 1, calm).toFixed(3)})`;
      b.style.height = `${tall[i]}px`;
    });
  });
}

/** A plan's minutes: one square for every ten, over the size of the bigger plan. */
function minutes(root: HTMLElement) {
  const amount = root.querySelector<HTMLElement>("[data-amount]")!;
  const total = Number(amount.textContent);
  const ink = new Ink(root.querySelector<HTMLCanvasElement>("canvas")!);
  const COLS = 45;
  const ROWS = 4;
  let last = 0;
  function draw(u: number) {
    last = u;
    const t = ramp(u, 0.15, 0.6 + total / 1000);
    amount.textContent = String(Math.round((total * t) / 10) * 10);
    const cs = getComputedStyle(root);
    const on = cs.getPropertyValue("--cafe-material-progress").trim();
    const off = cs.getPropertyValue("--cafe-material-progress-track").trim();
    const { g, w } = ink;
    const pitch = w / COLS;
    const size = pitch * 0.68;
    g.clearRect(0, 0, w, ink.h);
    const full = (total / 10) * t;
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = (i % COLS) * pitch;
      const y = Math.floor(i / COLS) * pitch;
      g.fillStyle = off;
      g.fillRect(x, y, size, size);
      const lit = clamp(full - i);
      if (!lit) continue;
      // the newest ones land from above
      const fresh = u < 0.6 + total / 1000 ? clamp((full - i) / 9) : 1;
      g.fillStyle = on;
      g.globalAlpha = lit;
      g.fillRect(x, y - (1 - fresh) ** 2 * 9, size, size);
      g.globalAlpha = 1;
    }
  }
  ink.fit();
  film(root, 0.7 + total / 1000, draw);
  new ResizeObserver(() => {
    ink.fit();
    draw(last);
  }).observe(root);
  document.addEventListener("engram:theme", () => draw(last));
}

const SCENES: Record<string, (el: HTMLElement) => void> = { due, make, write, subjects, levels, dark, minutes };
document.querySelectorAll<HTMLElement>("[data-film]").forEach((el) => SCENES[el.dataset.film!]?.(el));
