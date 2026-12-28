# CLAUDE.md — Web/ (landing page)

Guidance for working inside the Astro landing page (engramcards.com).

> For the whole-project map, see `../CLAUDE.md` at the repo root.
> Visual system: Café continuo, same look as the app since 2026-11-13: `../Design/26-cafe-recorrido/UI-CAFE-CONTINUO.md` (palette, materials, rounded controls), `../Design/34-musgo/MUSGO.md` (the mascot). The landing moved from Mesa to Café on 2026-12-04.
> Voice: `../Design/01-identidad.md` §10.

## What this is

Landing in all twelve app languages for Engram (product name Flashcards Conversacionales / Conversational Flashcards). Astro 5 + Tailwind 3.4, static output. Deployed by Cloudflare Pages on every push to `main` of `github.com/gustipardo/EngramWeb`, so **a push is a deploy**.

As of 2026-12-04 the UTN domain loan has ended. engramcards.com serves the Engram landing.

## Commands

```bash
npm install
npm run dev      # dev server on localhost:4321
npm run build    # static build to dist/
npm run preview  # preview the built site
node_modules/.bin/tsc --noEmit -p .   # type-check src/lib + src/scripts (the build does not)
```

## Stack

- **Astro 5.7**, **Tailwind 3.4** via `@astrojs/tailwind` with `applyBaseStyles: false` (base styles come from `src/styles/global.css`), **@astrojs/sitemap**.
- No UI framework. Interactivity is three small TS modules in `src/scripts/` (`mesa.ts`, `demo.ts`, `musgo.ts`).
- `Design/` docs target Tailwind v4 + shadcn/ui. This codebase is not migrated; don't mix.

## Routing & i18n

Astro i18n: `defaultLocale: 'es'`, `prefixDefaultLocale: false` → Spanish at `/`, each other language at `/<code>/`.

- `src/pages/index.astro` and the localized index pages are one-line wrappers around `components/LandingPage.astro` (the shared stack). Edit the components, not the pages.
- Legal pages (`privacy`, `terms`, `delete-account`, each ES + EN) use `layouts/LegalLayout.astro`. Their long-form text lives inline in the page by design.
- Copy: `src/i18n/en.json` and `es.json`, same key tree (`meta`, `nav`, `hero`, `demo`, `manifesto`, `session`, `decks`, `details`, `pricing`, `faq`, `cta`, `footer`). The hero demo's cards are copy too (`demo.cards`). Spanish uses voseo. Keep both files key-for-key.

## File layout

```
Web/
├── astro.config.mjs        ← site, sitemap, i18n, tailwind (applyBaseStyles: false)
├── tailwind.config.mjs     ← `mesa-*` colours = the role variables; fonts disp / ui / mono / wordmark
├── public/                 ← favicon.svg + favicon.ico + apple-touch-icon.png (green card), og-en.png / og-es.png, robots.txt
└── src/
    ├── styles/
    │   ├── cafe-tokens.css ← MIRROR of the cafe block (+ mesa fixed colours) of Design/03-tokens/tokens.css
    │   └── global.css      ← role layer (--mesa-* → --cafe-*), mat, buttons, chips, study card, card
    │                         backs, stamps, night halo, logo + Musgo palette classes; utilities load last
    ├── lib/
    │   ├── pixel.ts        ← literal port of the UI kit's drawLogoN / logoSeqN, icons
    │   ├── musgo.ts        ← Musgo's decoder and SVG (port of App Musgo.tsx)
    │   ├── musgoFrames.ts  ← COPY of App/src/components/mesa/sprites/musgo.ts (generated in App)
    │   └── site.ts         ← SITE_URL, SUPPORT_EMAIL, PLAY_URL, JSON-LD prices, MODES (day/night/system)
    ├── scripts/
    │   ├── mesa.ts         ← day/night toggle, Day/Night/System picker, logo flip loop, reveals, menu
    │   ├── demo.ts         ← the hero demo: replica of the app's study screen + voice tape + the four steps, one timeline
    │   └── musgo.ts        ← Musgo's frames at 8 fps (loop, one-shot on view and on tap)
    ├── layouts/
    │   ├── Layout.astro      ← landing <html>: canonical, hreflang, Open Graph, JSON-LD (FAQPage + SoftwareApplication)
    │   └── LegalLayout.astro ← legal chrome, own canonical/hreflang, no marketing JSON-LD
    ├── components/
    │   ├── Head.astro         ← shared <head>: fonts, favicon, global.css, inline day/night resolver (window.engramTheme)
    │   ├── LandingPage.astro  ← section order
    │   ├── Header / Hero / SessionDemo / TryDemo / Manifesto / Session (voice commands) / Decks /
    │   │   Details / Pricing / FAQ / CTA / Footer
    │   └── PixelLogo / Musgo / PxIcon / SectionHead   ← building blocks
    └── i18n/ (en.json, es.json, index.ts)
```

## Conventions

- **Day and night.** `<html data-pal="cafe|cafe-dark" data-cafe="day|night">`; every colour is a `--cafe-*` token or a `--mesa-*` role pointed at one (global.css), so all components follow it. Like the app's Account: Day / Night / System, System (follows the phone) by default. Only the header toggle (the Musgo section with its three tiles was removed on 2026-12-22: the user saw no point in it). Stored in `localStorage` (`engram-mode`); a flip that matches the phone clears it. The resolver is inline in `Head.astro` so there is no flash. The old Mesa tables (Gold / Sage / Sky) are gone; their stored `engram-table` key is cleared.
- **No hardcoded colours.** Use `var(--cafe-…)` / `var(--mesa-…)` or the `mesa-*` Tailwind colours. Exceptions: `public/favicon.svg` and the OG PNGs (resolved café day values, regenerated by script), and the voice-tape colours in global.css (`--tape-*`, mirror of tokens.json `cafe.tape`, not generated into tokens.css yet).
- **Shapes.** Café has no stepped corners: radii from tokens (`--cafe-radius-control` 7, `button` 10, `card` 8, `panel` 14). Primary buttons are the coffee gradient; outline buttons are the session's Pause button.
- **Type.** Headings (`.disp`) are Fraunces 500, the wordmark's letter (user, 2026-12-22: whole sentences in Doto were hard to read, and thickening it looked clumsy). Doto 900 (`.pixel-type`) is an accent: big numbers and the words between asterisks in `hero.title` and the try title (`Title.astro`), never under ~16 px or for running text. Its full stop renders as a small cross, so big numbers never carry one: prices use superscript cents, amounts are written "1600", not "1.600". Geist for UI, Geist Mono for meta and stamps, Russian headings use Geist, Japanese / Korean / Chinese Noto Sans.
- **Pixel art** comes from `src/lib/pixel.ts` (logo, icons; the logo is the café green object) and `src/lib/musgo.ts` (Musgo, frames copied from the app), never redrawn by eye. Green objects get a brown light behind them by night only (`.halo`). The logo port reproduces the kit frame for frame: the Graph frames at 16/24/48/96 px match `App/src/components/mesa/__tests__/fixtures/kitLogoHashes.json` (sha1 of `logoGridN` rows).
- **Hero demo.** `SessionDemo.astro` + `scripts/demo.ts` replicate the app's study screen (`App/src/app/(main)/session.tsx`): header, SessionProgress, study card with the "Say your answer" sticker that peels off, GOOD / AGAIN stamp, voice tape (Design/42-cinta-angosta), phase label, Pause / End Session. Strings are the app's own (`demo.*`, copied from `App/src/i18n/{en,es}.ts`). When the app's session screen changes, change the demo with it. It has sound in the twelve languages: "Hear this session" (`demo.listen`) plays `public/session/<lang>.mp3` and writes what is said under the phone. The recording and its timeline (`lib/sessions.json`) are generated from `demo.cards` (`said` = the learner's words): after changing them run `App/scripts/web-session.sh`. Both voices are synthetic; the grades and their delays are the real grader's, so don't call it a recording of a person. The host answers no Range requests, so `demo.ts` fetches the whole MP3 and plays it from memory: don't point an `<audio>` at the file. Whichever demo sounds hushes the other (event `engram:sound`).
- **"Try it" demo** (`#try`, right after the hero; ES and EN only). `TryDemo.astro` + `scripts/try.ts` (the turn) + `scripts/tryAudio.ts` (clips, microphone, silence cut; test: `node --test src/scripts/tryAudio.test.ts`). A tap on one of the three decks deals it; the back arrow and "Again" return to the decks. The visitor answers three sample cards out loud or typed; "A hint", "Repeat" and "I don't know" are buttons that never call the server; and the cloud function `webDemo` (`App/functions/src/webDemo.ts`) grades them with the app's rules. `lib/tryCards.json` and `public/try/*.mp3` are generated: edit `App/functions/src/webDemoCards.ts` and run `App/scripts/web-demo.sh`, then redeploy the function. Copy is in `i18n/try.ts`, not in the JSON files; a language without an entry has no demo. `PUBLIC_DEMO_API` points a local build at another server. The function allows engramcards.com, the workers.dev address and localhost. What it sends and keeps is stated in `/privacy#demo` (not on the landing, by the user's choice): change both together.
- **Voice commands** (`Session.astro` + `scripts/commands.ts`). Each phrase is acted out: its words light up, a wave of voice travels to the card and the card does what the app does (read again, hint strip, sticker off, back of the pile, AGAIN → GOOD, box, deck squared up). `pose(scene, u)` holds the whole choreography; `Glide` smooths every number, so a tap can cut in at any time. Cards and hint come from `demo.cards` and `session.hint` (about card 1: change them together).
- **The four steps under the hero demo** (Question / You answer / It checks / Feedback) stay: the user asked for them back.
- **Scenes down the page** (2026-12-22). `motion.ts` has the easings, `Ink` (a canvas that fits) and `film` (plays once in view, ends on its still, plays again under the pointer or on a tap). `flow.ts` = Manifesto, pinned and driven by the scroll. `films.ts` = the drawings of Decks, Details and Pricing (one square = 10 minutes, 160 squares = Pro: if plans change, change the grid). `walk.ts` = the pixel walk under the CTA, coloured from tokens, with a Pause button (`Hold.astro`). Every scene has a still for reduced motion, stops off screen, and shows its result if scripts fail: keep the three when adding one.
- **Motion** respects `prefers-reduced-motion` (the demo then shows the graded first card, still; Musgo shows his first frame). The demo pauses off screen, in hidden tabs and with its Pause button.
- **Download CTA.** Every download button takes `getEngramHref()` from `src/lib/site.ts`. `PLAY_URL` is empty until the Play listing exists; until then the buttons say "Join the test" and open a mail to support directly (the envelope icon says so). Set the URL and every CTA switches to "Get Engram" / "Get it on Google Play".
- **Plans.** Minutes and AI decks come from `App/functions/src/plans.ts` (free 300 min + 1 AI deck, Pro 1600 + 30 since 2026-11-17). Pro's price is not set: the page says so and the JSON-LD lists only the free offer. Change both when the Play Console price exists.
- **Interface copy** (2026-12-22 pass with the "interfaces intuitivas" guide). Nothing under 15 px outside the phone replica (`.phone`). No kickers, no lede that repeats its title, no grey captions: a section is its title and an object that shows the rest (decks with their due count, a card and an empty slot, file sheets, level bars). Before adding a sentence, cover it and see what is left unclear. What needs words goes to the FAQ (voice data, "I was right", driving) or stays because it changes a decision (closed test is free, not on Google Play yet, minutes are shared).
- **Copy rules.** Never mention "Anki" or "AnkiDroid" anywhere on the site, legal pages included, nor the author's name or UTN (user, 2026-12-28). Say "decks you already have" on the landing and "another flashcard app" in the legal pages. No em dashes. Never suggest using the app while driving. Don't sell "no streaks / no lives" (01-conventions, since 2026-10-27). Grades are only Good or Again (the app writes pass/fail).
- **SEO.** When adding a page, add canonical/hreflang and check the sitemap. JSON-LD prices come from `site.ts`.
- **Accessibility.** Skip link, labelled controls (`aria-pressed` on the voice phrases, `aria-expanded` on the menu), the demo has a text caption, captions of what is said and a pause control.

## Regenerating assets

- **Tokens:** change `Design/03-tokens/tokens.json`, regenerate `tokens.css`, then copy its `BEGIN cafe … END cafe` block (and the mesa `:root` fixed colours) into `src/styles/cafe-tokens.css`.
- **Musgo:** when the app regenerates `App/src/components/mesa/sprites/musgo.ts`, copy it to `src/lib/musgoFrames.ts` (keep the header comment).
- **OG images:** build, `npm run preview`, then screenshot the hero at 1200 × 630 with Puppeteer, light scheme + `prefers-reduced-motion: reduce`, header / secondary button / hint hidden. Save as `public/og-en.png` and `public/og-es.png`.
- **Favicon:** `logoGridN(32, 18, false, null, 0)` cropped to the card (no ray), colours resolved for café day (`cafe.objects`: ink #332E2A, green #3E6E40, light #FFFEFC; `lt`/`dk`/`q` mixed as in global.css), viewBox `1 1 20 24`. `favicon.ico` (16/32/48, the card on transparent) and `apple-touch-icon.png` (180, the card on café #E7D8C8) are cut from the app's launcher icon `App/assets/icon.png`. Head.astro links all three with `?v=`: change the value whenever the icon changes, or browsers keep the cached one.
