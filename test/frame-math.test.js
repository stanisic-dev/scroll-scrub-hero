import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approach, clamp, coverCrop, frameForProgress, frameUrls, scrollProgress } from '../src/frame-math.js';

test('clamp', () => {
  assert.equal(clamp(-1, 0, 1), 0);
  assert.equal(clamp(2, 0, 1), 1);
  assert.equal(clamp(0.4, 0, 1), 0.4);
});

test('frameForProgress covers both ends and rounds to nearest', () => {
  assert.equal(frameForProgress(0, 120), 0);
  assert.equal(frameForProgress(1, 120), 119);
  assert.equal(frameForProgress(0.5, 3), 1);
  assert.equal(frameForProgress(0.24, 3), 0);
  assert.equal(frameForProgress(0.26, 3), 1);
  assert.equal(frameForProgress(1.7, 10), 9);
  assert.equal(frameForProgress(-3, 10), 0);
  assert.equal(frameForProgress(NaN, 10), 0);
  assert.equal(frameForProgress(0.8, 1), 0);
});

test('frameForProgress rejects a bad count', () => {
  assert.throws(() => frameForProgress(0.5, 0), RangeError);
  assert.throws(() => frameForProgress(0.5, 2.5), RangeError);
});

test('every frame is reachable from some scroll position', () => {
  const count = 61;
  const hit = new Set();
  for (let px = 0; px <= 3000; px++) hit.add(frameForProgress(px / 3000, count));
  assert.equal(hit.size, count);
});

test('scrollProgress over a pinned section', () => {
  // section 3000 px tall at y=500, viewport 1000 → 2000 px of scrub
  assert.equal(scrollProgress(0, 500, 3000, 1000), 0);
  assert.equal(scrollProgress(500, 500, 3000, 1000), 0);
  assert.equal(scrollProgress(1500, 500, 3000, 1000), 0.5);
  assert.equal(scrollProgress(2500, 500, 3000, 1000), 1);
  assert.equal(scrollProgress(9000, 500, 3000, 1000), 1);
});

test('scrollProgress when the section is not taller than the viewport', () => {
  assert.equal(scrollProgress(100, 200, 800, 1000), 0);
  assert.equal(scrollProgress(300, 200, 800, 1000), 1);
});

test('approach eases and snaps when close', () => {
  assert.equal(approach(0, 10, 0.5), 5);
  assert.equal(approach(9.995, 10, 0.5), 10);
  assert.equal(approach(3, 10, 1), 10);
  assert.equal(approach(3, 10, 0), 3);
});

test('coverCrop crops the long side, keeps aspect', () => {
  const c = coverCrop(1600, 900, 900, 900); // square box from 16:9 image → crop width
  assert.equal(c.sh, 900);
  assert.equal(c.sw, 900);
  assert.equal(c.sx, 350);
  assert.equal(c.sy, 0);
  const d = coverCrop(900, 1600, 1600, 900); // landscape box from portrait image → crop height
  assert.ok(Math.abs(d.sw - 900) < 1e-9);
  assert.ok(Math.abs(d.sh / d.sw - 900 / 1600) < 1e-9);
});

test('frameUrls pads and starts at 1', () => {
  assert.deepEqual(frameUrls('f/{i}.webp', 3), ['f/001.webp', 'f/002.webp', 'f/003.webp']);
  assert.deepEqual(frameUrls('m-{i}.jpg', 2, 2, 0), ['m-00.jpg', 'm-01.jpg']);
});
