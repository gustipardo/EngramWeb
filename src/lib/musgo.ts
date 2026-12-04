/**
 * Musgo, the mascot (Design/34-musgo/MUSGO.md): a 40 × 48 pixel toad played frame by
 * frame at 8 fps. Port of App/src/components/mesa/Musgo.tsx + musgoFrames.ts: frames
 * are run-length decoded and drawn as one SVG path per colour role (class m-a … m-p in
 * global.css, coloured from the cafe.musgo tokens, day and night).
 */
import {
  MUSGO_ANIMATIONS,
  MUSGO_FRAMES,
  MUSGO_H,
  MUSGO_W,
  type MusgoAnimation,
} from "./musgoFrames";

export { MUSGO_ANIMATIONS, type MusgoAnimation };
/** One frame every 125 ms (tokens.json cafe.duration.musgoFrame). */
export const MUSGO_FRAME_MS = 125;

/** Decode one run-length encoded frame into sprite rows (App musgoFrames.ts). */
export function decodeMusgoFrame(encoded: string): string[] {
  return encoded.split("|").map((row) => {
    let out = "";
    let count = "";
    for (const ch of row) {
      if (ch >= "0" && ch <= "9") {
        count += ch;
        continue;
      }
      out += ch.repeat(count ? Number(count) : 1);
      count = "";
    }
    return out;
  });
}

const cache = new Map<number, string>();

/** The <path> elements of frame `index`, one per colour key. */
export function musgoFramePaths(index: number): string {
  let out = cache.get(index);
  if (out) return out;
  const byKey = new Map<string, string[]>();
  decodeMusgoFrame(MUSGO_FRAMES[index]).forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const c = row[x];
      if (c === ".") {
        x++;
        continue;
      }
      let w = 1;
      while (row[x + w] === c) w++;
      const parts = byKey.get(c) ?? [];
      parts.push(`M${x} ${y}h${w}v1h${-w}z`);
      byKey.set(c, parts);
      x += w;
    }
  });
  out = [...byKey]
    .map(([c, parts]) => `<path class="m-${c}" d="${parts.join("")}"/>`)
    .join("");
  cache.set(index, out);
  return out;
}

/** The whole <svg> for the first frame of `animation`. */
export function musgoSvg(animation: MusgoAnimation = "reposo"): string {
  const first = MUSGO_ANIMATIONS[animation][0];
  return `<svg viewBox="0 0 ${MUSGO_W} ${MUSGO_H}" aria-hidden="true">${musgoFramePaths(first)}</svg>`;
}
