/**
 * The "try it" demo (components/TryDemo.astro): the app's recorded-voice turn, in the
 * browser. The tutor reads the card; the visitor answers out loud or types; the cloud
 * function `webDemo` grades it with the app's rules; the sticker peels off, the card is
 * stamped GOOD / AGAIN and a miss is read back. A hint, a repeat and "I don't know" work
 * by voice, like in the app, or with their buttons (no call to the grader).
 *
 * The first answer needs a tap on the microphone. After one spoken answer the next cards
 * open it on their own, so the rest is hands-free. `turn` numbers every change of card:
 * whatever finishes late for an older one is dropped.
 *
 * Scrolled away, in a hidden tab or with the hero sounding, the session rests: no voice, no
 * microphone, no next card. It stays on the card and goes on when the visitor taps.
 */
import { reduceMotion } from "./musgo";
import { foldSticker } from "./peel";
import { canRecord, TryAudio } from "./tryAudio";

const API =
  import.meta.env.PUBLIC_DEMO_API || "https://us-central1-engram-3392a.cloudfunctions.net/webDemo";
const GRADE_TIMEOUT_MS = 15000;

interface Card {
  id: string;
  q: string;
  a: string;
  h: string;
}
type Verdict = "correct" | "incorrect" | "no_answer" | "unclear" | "repeat" | "hint" | "skip";
type Status =
  | "asking" | "ready" | "listening" | "grading" | "correct" | "incorrect" | "incomplete" | "no_answer"
  | "silence" | "unclear" | "denied" | "error" | "rate_limited" | "daily_limit";
class DemoError extends Error {
  constructor(readonly status: Status) {
    super(status);
  }
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

async function grade(card: string, answer: { audio: string } | { text: string }) {
  let res: Response;
  try {
    res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ card, ...answer }),
      signal: AbortSignal.timeout(GRADE_TIMEOUT_MS),
    });
  } catch {
    throw new DemoError("error");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.verdict) {
    const code = body?.error?.code;
    throw new DemoError(code === "daily_limit" || code === "rate_limited" ? code : "error");
  }
  return body as { verdict: Verdict; issue: string };
}

/** The voice tape, live: what sounds now enters on the right and scrolls left. */
class LiveTape {
  private g: CanvasRenderingContext2D;
  private cols: { h: number; who: "t" | "u" | null; verdict?: "good" | "again" }[] = [];
  private carry = 0;
  private prev = 0;
  private colour!: Record<"t" | "u" | "good" | "again" | "rest", string>;
  who: "t" | "u" | null = null;
  frozen = false;

  constructor(private cv: HTMLCanvasElement, private level: () => number) {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = 236 * dpr;
    cv.height = 44 * dpr;
    this.g = cv.getContext("2d")!;
    this.g.scale(dpr, dpr);
    this.readColours();
  }
  readColours() {
    const cs = getComputedStyle(this.cv);
    const v = (n: string) => cs.getPropertyValue(n).trim();
    this.colour = {
      t: v("--cafe-back"),
      u: v("--cafe-material-voice"),
      good: v("--tape-good"),
      again: v("--cafe-miss-felt"),
      rest: v("--cafe-on-felt"),
    };
  }
  clear() {
    this.cols = [];
    this.frozen = false;
    this.who = null;
  }
  /** Colour the answer just graded. */
  mark(verdict: "good" | "again") {
    for (const c of this.cols) if (c.who === "u") c.verdict = verdict;
  }
  draw(now: number) {
    const dt = Math.min(0.1, (now - this.prev) / 1000);
    this.prev = now;
    if (!this.frozen) {
      this.carry += (dt * 40) / 3;
      for (; this.carry >= 1; this.carry--) {
        const h = Math.min(1, this.level() * 5) ** 0.7 * 34;
        this.cols.unshift({ h: this.who ? h : 0, who: this.who });
      }
      this.cols.length = Math.min(this.cols.length, 78);
    }
    const { g } = this;
    g.clearRect(0, 0, 236, 44);
    for (let i = 0; i < 78; i++) {
      const c = this.cols[i];
      const x = 232 - i * 3;
      const loud = c && c.h >= 2;
      if (!loud && i % 2) continue;
      const sweep = this.frozen && c?.who === "u" ? 0.55 + 0.45 * Math.sin(now / 130 + i / 4) : 1;
      g.globalAlpha = Math.min(1, 0.25 + (78 - i) / 26) * (loud ? sweep : 0.25);
      g.fillStyle = loud ? this.colour[c.verdict ?? c.who ?? "rest"] : this.colour.rest;
      const h = loud ? c.h : 1.5;
      g.fillRect(x, 22 - h / 2, 2, h);
    }
    g.globalAlpha = 1;
  }
}

export function runTry(root: HTMLElement) {
  const decks: Record<string, Card[]> = JSON.parse(root.dataset.cards!);
  const says: Record<Status, string> = JSON.parse(root.dataset.status!);
  const locale = root.dataset.locale!;
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const el = {
    card: $("[data-card]"),
    n: $("[data-n]"),
    q: $("[data-q]"),
    a: $("[data-a]"),
    ans: $("[data-ans]"),
    hint: $("[data-hint]"),
    hintText: $("[data-hint-text]"),
    sticker: $<SVGElement>("[data-sticker]"),
    clip: $<SVGElement>("[data-clip]"),
    flap: $<SVGElement>("[data-flap]"),
    stamp: $("[data-stamp]"),
    status: $("[data-status-line]"),
    mic: $<HTMLButtonElement>("[data-mic]"),
    input: $<HTMLInputElement>("[data-input]"),
    next: $<HTMLButtonElement>("[data-next]"),
    sound: $<HTMLButtonElement>("[data-sound]"),
    score: $("[data-score]"),
  };
  const segs = Array.from($("[data-segs]").children);
  const topics = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-topic]"));

  const audio = new TryAudio();
  const tape = new LiveTape($<HTMLCanvasElement>("[data-tape]"), () => audio.level());
  let topic = topics[0].dataset.topic!;
  let at = 0;
  let score = 0;
  let turn = 0;
  let handsFree = false;
  let misheard = 0;
  /** nobody is here: nothing sounds until the visitor touches a control */
  let resting = false;
  let state: "intro" | "answer" | "feedback" | "end" = "intro";
  const pick: Record<string, number> = {};

  const card = () => decks[topic][at];
  const say = (s: Status) => (el.status.textContent = says[s]);
  function setState(s: typeof state) {
    state = s;
    root.dataset.state = s;
  }
  const busy = (on: boolean) => root.toggleAttribute("data-busy", on);
  function listening(on: boolean) {
    root.toggleAttribute("data-listening", on);
    el.mic.setAttribute("aria-label", on ? el.mic.dataset.stopLabel! : el.mic.dataset.startLabel!);
  }
  /** A tutor line from its pool, in turns: never the same one twice running. */
  function line(kind: string, of: number) {
    pick[kind] = ((pick[kind] ?? 0) % of) + 1;
    return `${locale}-${kind}-${pick[kind]}`;
  }
  async function speak(...names: string[]) {
    const mine = turn;
    for (const [i, name] of names.entries()) {
      if (i) await wait(350);
      if (mine !== turn || resting) return;
      tape.who = "t";
      await audio.play(name);
      if (mine === turn) tape.who = null;
    }
  }

  /* ---- the sticker's peel (hero demo / CardFace.tsx) ---- */
  function peel(p: number) {
    foldSticker(el.clip, el.flap, 284, 104, p);
    el.ans.style.opacity = String(Math.min(1, p / 0.15));
    el.sticker.style.display = p >= 1 ? "none" : "";
  }
  function reveal() {
    el.a.textContent = card().a;
    el.ans.removeAttribute("aria-hidden");
    if (reduceMotion()) return peel(1);
    const mine = turn;
    const from = performance.now();
    const step = (now: number) => {
      if (mine !== turn) return;
      const p = Math.min(1, Math.max(0, now - from) / 1100);
      peel(1 - (1 - p) ** 3);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---- the turn ---- */
  async function deal() {
    const mine = ++turn;
    audio.stop();
    tape.clear();
    misheard = 0;
    busy(false);
    listening(false);
    const c = card();
    el.n.textContent = String(at + 1);
    el.q.textContent = c.q;
    el.a.textContent = ""; // the answer is not on the page until it is graded
    el.ans.setAttribute("aria-hidden", "true");
    el.hint.hidden = true;
    el.input.value = "";
    el.stamp.className = el.stamp.className.replace(/ (on|good|again)\b/g, "");
    el.stamp.textContent = "";
    peel(0);
    setState("answer");
    el.card.classList.remove("deal");
    void el.card.offsetWidth; // restart the deal
    el.card.classList.add("deal");
    [`${c.id}-a`, `${c.id}-h`].forEach((n) => void audio.load(n));
    say("asking");
    await speak(`${c.id}-q`);
    if (mine === turn) await yourTurn();
  }

  async function yourTurn(status: Status = "ready") {
    if (handsFree) return listen();
    say(status);
  }

  async function listen() {
    const mine = turn;
    if (!canRecord()) return void say("denied");
    try {
      const wav = await audio.record(
        () => {
          tape.who = "u";
          listening(true);
          say("listening");
        },
        () => mine !== turn,
      );
      if (mine !== turn) return;
      tape.who = null;
      listening(false);
      if (!wav) {
        handsFree = false;
        return void say("silence");
      }
      handsFree = true;
      await check({ audio: wav });
    } catch {
      if (mine !== turn) return;
      tape.who = null;
      listening(false);
      handsFree = false;
      say("denied");
    }
  }

  async function check(answer: { audio: string } | { text: string }) {
    const mine = turn;
    busy(true);
    tape.frozen = true;
    say("grading");
    let ruling: Awaited<ReturnType<typeof grade>>;
    try {
      ruling = await grade(card().id, answer);
    } catch (e) {
      if (mine !== turn) return;
      busy(false);
      tape.frozen = false;
      handsFree = false;
      return void say(e instanceof DemoError ? e.status : "error");
    }
    if (mine !== turn) return;
    busy(false);
    tape.frozen = false;
    return act(ruling.verdict, ruling.issue);
  }

  /** What follows a verdict, whether the grader gave it or one of the three buttons did. */
  async function act(verdict: Verdict, issue = "") {
    const mine = turn;
    const c = card();
    el.input.value = "";
    switch (verdict) {
      case "repeat":
        say("asking");
        await speak(`${c.id}-q`);
        return mine === turn ? yourTurn() : undefined;
      case "hint":
        el.hintText.textContent = c.h;
        el.hint.hidden = false;
        say("asking");
        await speak(line("hint_lead", 1), `${c.id}-h`);
        return mine === turn ? yourTurn() : undefined;
      case "unclear":
        misheard++;
        say("unclear");
        await speak(line("not_heard", 2));
        if (mine !== turn) return;
        // twice in a row: stop reopening the microphone, leave the choice to them
        if (misheard >= 2) handsFree = false;
        return yourTurn("unclear");
      case "skip":
        segs[at].className = "again";
        await speak(line("skip", 1));
        return mine === turn ? advance() : undefined;
      default:
        return feedback(verdict, issue);
    }
  }

  async function feedback(verdict: "correct" | "incorrect" | "no_answer", issue: string) {
    const mine = turn;
    const good = verdict === "correct";
    const c = card();
    // someone typing keeps the keyboard: Enter goes on
    const typed = document.activeElement === el.input || root.contains(document.activeElement);
    setState("feedback");
    if (good) score++;
    tape.mark(good ? "good" : "again");
    segs[at].className = good ? "good" : "again";
    el.stamp.textContent = good ? "GOOD" : "AGAIN";
    el.stamp.classList.add("on", good ? "good" : "again");
    reveal();
    if (typed) el.next.focus({ preventScroll: true });
    say(good ? "correct" : verdict === "no_answer" ? "no_answer" : issue === "incomplete" ? "incomplete" : "incorrect");
    if (at + 1 < decks[topic].length) void audio.load(`${decks[topic][at + 1].id}-q`);
    if (good) await speak(line("correct", 3));
    else {
      const why =
        verdict === "no_answer" ? line("no_answer", 2)
        : issue === "incomplete" ? line("incomplete", 1)
        : issue === "reversed" ? line("reversed", 1)
        : line("wrong", 2);
      await speak(why, `${c.id}-a`);
    }
    if (!handsFree || mine !== turn) return;
    await wait(good ? 1300 : 1900);
    if (mine === turn) advance();
  }

  function advance() {
    if (at + 1 < decks[topic].length) {
      at++;
      void deal();
      return;
    }
    turn++;
    audio.stop();
    el.score.textContent = String(score);
    setState("end");
    document.dispatchEvent(new Event("engram:try-end"));
  }

  /** One demo sounds at a time (the hero's session is the other one). */
  const claimSound = () => {
    resting = false;
    document.dispatchEvent(new CustomEvent("engram:sound", { detail: root }));
  };
  document.addEventListener("engram:sound", (e) => {
    if ((e as CustomEvent).detail !== root) quiet();
  });

  function start() {
    document.dispatchEvent(new Event("engram:try-start"));
    claimSound();
    audio.unlock();
    at = 0;
    score = 0;
    segs.forEach((s) => (s.className = ""));
    // on a phone the panel starts below the fold: bring the card and the microphone in
    const box = root.getBoundingClientRect();
    if (box.bottom > innerHeight || box.top < 64) root.scrollIntoView({ block: "start" });
    void deal();
  }

  /* ---- controls ---- */
  topics.forEach((b) =>
    b.addEventListener("click", () => {
      topic = b.dataset.topic!;
      start();
      el.mic.focus({ preventScroll: true });
    }),
  );
  /** Back to the three decks. */
  function choose() {
    hush();
    busy(false);
    setState("intro");
    topics.find((b) => b.dataset.topic === topic)!.focus({ preventScroll: true });
  }
  $("[data-back]").addEventListener("click", choose);
  $("[data-again]").addEventListener("click", choose);
  root.querySelectorAll<HTMLButtonElement>("[data-ask]").forEach((b) =>
    b.addEventListener("click", () => {
      if (root.hasAttribute("data-busy")) return;
      const talking = handsFree;
      hush();
      handsFree = talking; // asking by hand doesn't end a spoken session
      claimSound();
      audio.unlock();
      void act(b.dataset.ask as Verdict);
    }),
  );
  el.next.addEventListener("click", () => {
    claimSound();
    audio.unlock();
    advance();
  });
  el.mic.addEventListener("click", () => {
    if (root.hasAttribute("data-busy")) return;
    if (root.hasAttribute("data-listening")) return audio.finishAnswer();
    claimSound();
    audio.unlock();
    turn++; // cuts the tutor short if still reading
    audio.stop();
    tape.who = null;
    void listen();
  });
  $("[data-form]").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = el.input.value.trim();
    if (!text || root.hasAttribute("data-busy")) return;
    hush();
    claimSound();
    void check({ text });
  });
  // someone who starts typing is not talking: close the microphone
  el.input.addEventListener("input", () => {
    if (!root.hasAttribute("data-listening")) return;
    hush();
    say("ready");
  });
  el.sound.addEventListener("click", () => {
    audio.muted = !audio.muted;
    const label = audio.muted ? el.sound.dataset.off! : el.sound.dataset.on!;
    el.sound.setAttribute("aria-pressed", String(!audio.muted));
    el.sound.setAttribute("aria-label", label);
    el.sound.title = label;
    if (audio.muted && tape.who === "t") audio.stop();
  });
  /** Closes the microphone, cuts the tutor and drops whatever was under way. */
  function hush() {
    turn++;
    audio.stop();
    listening(false);
    tape.who = null;
    handsFree = false;
  }
  /** Out of sight, leaving the page or another demo sounding: the card waits. */
  function quiet() {
    if (state === "intro" || state === "end") return;
    resting = true;
    handsFree = false;
    // an answer being graded still gets its stamp, in silence
    if (root.hasAttribute("data-busy")) return;
    hush();
    if (state === "answer") say("ready");
    else peel(1);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) quiet();
  });
  document.addEventListener("engram:theme", () => tape.readColours());

  /* ---- scrolled away: less than a quarter of the panel left under the header ---- */
  new IntersectionObserver(
    (e) => {
      if (e[e.length - 1].intersectionRatio < 0.25) quiet();
    },
    { rootMargin: "-64px 0px 0px 0px", threshold: [0, 0.25] },
  ).observe(root);

  /* ---- tape: only while a card is up and on screen ---- */
  let visible = false;
  new IntersectionObserver((e) => {
    visible = e[0].isIntersecting;
    if (visible) requestAnimationFrame(frame);
  }).observe(root);
  function frame(now: number) {
    if (!visible) return;
    if (state === "answer" || state === "feedback") tape.draw(now);
    requestAnimationFrame(frame);
  }
}
