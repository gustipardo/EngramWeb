import assert from "node:assert/strict";
import { test } from "node:test";
import { AnswerDetector, wavBase64 } from "./tryAudio.ts";

/** Feeds a level per moment, every 40 ms; returns when and how the answer ended. */
function run(level: (t: number) => number) {
  const d = new AnswerDetector();
  for (let t = 0; t <= 20000; t += 40) {
    const s = d.push(level(t), t);
    if (s !== "go") return { s, t };
  }
  return { s: "never", t: 0 };
}
const between = (t: number, a: number, b: number) => t >= a && t < b;

test("1.2 s of quiet after speech ends the answer", () => {
  const r = run((t) => (between(t, 1000, 2000) ? 0.1 : 0.003));
  assert.equal(r.s, "done");
  assert.ok(between(r.t, 3100, 3300), String(r.t));
});
test("a pause to think does not", () => {
  const r = run((t) => (between(t, 1000, 1600) || between(t, 2500, 3200) ? 0.1 : 0.003));
  assert.ok(r.t > 4200);
});
test("silence, steady noise and a click are not answers", () => {
  assert.equal(run(() => 0.002).s, "silent");
  assert.equal(run(() => 0.02).s, "silent");
  assert.equal(run((t) => (between(t, 1000, 1080) ? 0.3 : 0.003)).s, "silent");
});
test("starting at once is heard, and talking on is cut at 12 s", () => {
  assert.equal(run((t) => (t < 1500 ? 0.1 : 0.003)).s, "done");
  assert.deepEqual(run(() => 0.2), { s: "done", t: 12000 });
});
test("the WAV is 16 kHz mono PCM", () => {
  const b = Buffer.from(wavBase64(new Float32Array(16000).fill(2)), "base64");
  assert.equal(b.length, 32044);
  assert.equal(b.toString("ascii", 0, 4) + b.toString("ascii", 36, 40), "RIFFdata");
  assert.equal(b.readUInt32LE(24), 16000);
  assert.equal(b.readInt16LE(44), 32767);
});
