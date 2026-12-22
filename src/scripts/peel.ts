/**
 * The "Say your answer" sticker coming off along its diagonal (App session/CardFace.tsx):
 * `clip` keeps the part still stuck, `flap` is the part folded over it.
 */
export function foldSticker(clip: Element, flap: SVGElement, width: number, height: number, p: number) {
  const diag = (width + height) / Math.SQRT2;
  const t = Math.min(1, Math.max(0, p / 0.9));
  const c = (diag - diag * 1.15 * (t * t * (3 - 2 * t))) * Math.SQRT2;
  clip.setAttribute("points", `-4000,-4000 ${c + 4000},-4000 -4000,${c + 4000}`);
  flap.setAttribute("transform", `matrix(0,-1,-1,0,${c},${c})`);
  flap.style.opacity = p > 0 ? String(1 - Math.min(1, Math.max(0, (t - 0.55) / 0.3))) : "0";
}
