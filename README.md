<!-- scroll-scrub-hero · README styled per stanisic-dev README-STYLE.md -->
<p align="center">
  <a href="https://stanisic-dev.github.io/scroll-scrub-hero/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/media/banner-dark.png">
      <source media="(prefers-color-scheme: light)" srcset="docs/media/banner-light.png">
      <img alt="scroll-scrub-hero — Scroll-scrubbed cinematic hero, zero deps" src="docs/media/banner-dark.png" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/stanisic-dev/scroll-scrub-hero/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/stanisic-dev/scroll-scrub-hero/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square"></a>
  <a href="https://github.com/stanisic-dev/scroll-scrub-hero/commits/main"><img alt="Version" src="https://img.shields.io/badge/version-0.1.0-ff8a3d?style=flat-square"></a>
  <a href="https://github.com/stanisic-dev/scroll-scrub-hero"><img alt="JavaScript" src="https://img.shields.io/badge/language-JavaScript-e3a008?style=flat-square&logo=javascript&logoColor=white"></a>
  <a href="https://stanisic-dev.github.io/scroll-scrub-hero/"><img alt="Live demo" src="https://img.shields.io/badge/demo-live-ff5a1f?style=flat-square&logo=googlechrome&logoColor=white"></a>
</p>

# scroll-scrub-hero

**Scroll-scrubbed cinematic hero, zero deps**

A scroll-scrubbed hero for the web: an image sequence drawn to one `<canvas>`, where the scroll position is the
timeline. Scroll down and it plays, scroll up and it plays backwards. No WebGL, no three.js, no dependencies.

<p align="center">
  <a href="https://stanisic-dev.github.io/scroll-scrub-hero/"><img alt="Open the live demo" src="https://img.shields.io/badge/%E2%96%B6%20%20Live%20demo-stanisic--dev.github.io%2Fscroll--scrub--hero-ff5a1f?style=for-the-badge"></a>
</p>

![demo](docs/demo.jpg)

## Background

At [Vendreel](https://vendreel.com) I build product and real-estate sites where the opening scene moves with the
reader: a camera flying from a courtyard into a room, a product turning as you scroll. The first versions did
this the obvious way, by setting `video.currentTime` on every scroll event. It looks fine on a fast desktop and
falls apart everywhere else. Browsers can only jump cleanly to keyframes, so the picture lags behind the hand,
and on phones it often freezes until the scroll stops. I had pages where the progress bar was at 100 % while the
video was still seeking.

Drawing still frames to a canvas fixes that. Every frame is already decoded, so the image is exactly where the
scroll says it should be. The cost moves somewhere else: you now have dozens of images to download. Most of the
code here is about making that cheap and invisible.

This repository is that technique, pulled out of the client work and rewritten as a small standalone module with
its own generated frames. No client assets are in it.

## What it does

- **Scroll to frame.** A tall section with a sticky canvas. Scroll inside the section becomes a value from 0 to 1,
  that value becomes a frame index, and the canvas eases towards that frame on the next animation frame.
- **Coarse-to-fine preloading.** Frames are not fetched 1, 2, 3… Instead: first, last, middle, then the middle of
  every gap. After about 17 of 120 requests, no point of the scroll is more than 4 frames from a loaded image.
  While frames are missing, the nearest loaded one is drawn. When the reader jumps, the frame they landed on
  moves to the front of the queue.
- **A lighter set for phones.** Pass `mobileFrames` and small screens get fewer, portrait frames.
- **Reduced motion.** With `prefers-reduced-motion: reduce`, only the poster is drawn and no frames are downloaded.
- **Sharp on any screen.** The canvas follows its CSS size times the device pixel ratio (capped at 2), and frames
  are drawn like `object-fit: cover`.
- **Scrolls inside a box too.** Pass `scroller` instead of a section and the scrub follows that element's own
  scrollbar. My portfolio uses this for a small demo inside a card.

## Use it

```html
<section data-scrub style="height: 400vh">
  <div style="position: sticky; top: 0; height: 100vh">
    <canvas id="hero" style="width: 100%; height: 100%"></canvas>
  </div>
</section>

<script type="module">
  import { ScrollScrubHero } from './src/scroll-scrub-hero.js';

  new ScrollScrubHero({
    canvas: document.querySelector('#hero'),
    frames:       { pattern: 'frames/d/{i}.webp', count: 72 },   // frames/d/001.webp … 072.webp
    mobileFrames: { pattern: 'frames/m/{i}.webp', count: 36 },
    poster: 'frames/poster-d.webp',
    onProgress: (progress, frame) => { /* drive a progress bar, captions… */ },
  });
</script>
```

| Option | Default | What it does |
|---|---|---|
| `canvas` | required | the canvas to draw on |
| `frames` | required | array of URLs, or `{ pattern, count, pad = 3, start = 1 }` |
| `mobileFrames` | – | same shape, used when `mobileQuery` matches |
| `mobileQuery` | `(max-width: 760px)` | which screens get the mobile set |
| `poster` | first frame | the still image for reduced motion |
| `section` | closest `[data-scrub]` | the tall element that drives page scroll |
| `scroller` | – | an element with its own scrollbar, instead of the page |
| `smoothing` | `0.22` | share of the gap to the target frame closed per animation frame (1 = no easing) |
| `concurrency` | `4` | parallel image requests |

The math and the queue are exported on their own (`scroll-scrub-hero/math`, `scroll-scrub-hero/preload`) and have
no DOM code, so they also work in a worker or on the server.

## Making frames

Export the sequence from whatever you have (a render, a drone shot, a product turntable) as numbered WebP files.
What has worked for me:

- 60–120 frames on desktop is plenty for a full-screen hero; 30–40 on phones.
- WebP at quality 65–75. The demo's 72 desktop frames are 1.5 MB together, the 36 mobile frames 0.7 MB.
- Make the first frame good on its own. It is the poster, and it is what slow connections see first.

The demo frames are generated by `tools/make_frames.py` (Pillow + NumPy): a ring of particles turning around a
wireframe globe while the sky goes from dusk to night. They are drawn from code, so they are free to reuse.

## Tests

```bash
npm test          # frame math and the preload queue, node:test, no dependencies
npm run check:docs  # the demo in docs/ runs the same code as src/ and has every frame
```

The tests check that every frame is reachable from some scroll position, that the load order visits each frame
exactly once and stays coarse to fine, that the queue never runs more requests than allowed, that a jump moves a
frame to the front, and that one failed image does not stall the rest.

## Architecture

```mermaid
flowchart LR
  S["Scroll position<br/>section or own scroller"] --> P["progress 0…1"]
  P --> FM["frame-math.js<br/>index · cover fit · DPR"]
  Q["preload-queue.js<br/>coarse-to-fine order"] --> I["loaded frames"]
  FM --> C["sticky canvas<br/>eases to target frame"]
  I --> C
  RM["prefers-reduced-motion"] -.-> PO["poster only"]
```


## Tech stack

- Plain JavaScript (ES modules), zero dependencies
- Canvas 2D, `requestAnimationFrame`
- Python + Pillow + NumPy script that draws the demo frames (`tools/make_frames.py`)
- `node:test`, GitHub Actions, GitHub Pages


## Project structure

```text
package.json
src/frame-math.js
src/preload-queue.js
src/scroll-scrub-hero.js
test/frame-math.test.js
test/preload-queue.test.js
tools/check-docs.mjs
tools/make_frames.py
docs/            the browser demo, served by GitHub Pages
```

## Limits

- It is a sequence of still images, so it costs bandwidth. For long scenes, a scroll-linked video with dense
  keyframes can be smaller. I use frames when the motion has to be exact.
- One canvas per instance. Several heroes on one page work, but each downloads its own frames.

## Contributing

Issues and pull requests are welcome. Please keep changes small and run the tests before opening a PR; a bug report with a failing input is the most useful thing you can send me.

## License

MIT

---

<p align="center">
  <a href="https://github.com/stanisic-dev"><img alt="stanisic-dev" src="docs/media/banner-mark.svg" width="28" height="28"></a><br>
  <sub>Part of the <a href="https://github.com/stanisic-dev"><b>stanisic-dev</b></a> portfolio · built by Stanišić in Belgrade · <a href="mailto:stanisic.dev@gmail.com">stanisic.dev@gmail.com</a></sub>
</p>
