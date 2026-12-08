import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PreloadQueue, nearestLoaded, preloadOrder } from '../src/preload-queue.js';

test('preloadOrder visits every frame exactly once', () => {
  for (const n of [1, 2, 3, 7, 60, 121]) {
    const o = preloadOrder(n);
    assert.equal(o.length, n, `n=${n}`);
    assert.equal(new Set(o).size, n);
    assert.ok(o.every((i) => i >= 0 && i < n));
  }
  assert.deepEqual(preloadOrder(0), []);
});

test('preloadOrder is coarse to fine: ends first, then middle', () => {
  assert.deepEqual(preloadOrder(9).slice(0, 5), [0, 8, 4, 2, 6]);
});

test('after a few loads no frame is far from a loaded one', () => {
  const n = 120;
  const order = preloadOrder(n);
  const loaded = new Array(n).fill(false);
  order.slice(0, 17).forEach((i) => (loaded[i] = true));
  let worst = 0;
  for (let i = 0; i < n; i++) worst = Math.max(worst, Math.abs(nearestLoaded(i, loaded) - i));
  assert.ok(worst <= 4, `worst gap ${worst}`);
});

test('nearestLoaded prefers the frame itself, then the earlier neighbour', () => {
  const l = [false, true, false, true, false];
  assert.equal(nearestLoaded(1, l), 1);
  assert.equal(nearestLoaded(2, l), 1);
  assert.equal(nearestLoaded(4, l), 3);
  assert.equal(nearestLoaded(0, l), 1);
  assert.equal(nearestLoaded(2, [false, false, false]), -1);
});

const tick = () => new Promise((r) => setImmediate(r));

test('PreloadQueue respects the concurrency limit and loads everything', async () => {
  let active = 0, peak = 0;
  const seen = [];
  const q = new PreloadQueue(preloadOrder(20), async (i) => {
    active++; peak = Math.max(peak, active);
    await tick(); seen.push(i); active--;
  }, { concurrency: 3 });
  q.start();
  while (!q.finished) await tick();
  assert.equal(peak, 3);
  assert.equal(new Set(seen).size, 20);
});

test('prioritize moves a frame to the front of the queue', async () => {
  const seen = [];
  const q = new PreloadQueue([0, 1, 2, 3, 4, 5], async (i) => { seen.push(i); await tick(); }, { concurrency: 1 });
  q.start();          // 0 starts at once
  q.prioritize(5);    // reader jumped to the end
  while (!q.finished) await tick();
  assert.deepEqual(seen.slice(0, 2), [0, 5]);
});

test('a failed frame is reported and does not stall the queue', async () => {
  const errors = [];
  const ok = [];
  const q = new PreloadQueue([0, 1, 2], async (i) => { if (i === 1) throw new Error('404'); },
    { concurrency: 1, onLoad: (i) => ok.push(i), onError: (i) => errors.push(i) });
  q.start();
  while (!q.finished) await tick();
  assert.deepEqual(errors, [1]);
  assert.deepEqual(ok, [0, 2]);
});

test('stop() halts new requests', async () => {
  const seen = [];
  const q = new PreloadQueue([0, 1, 2, 3], async (i) => { seen.push(i); await tick(); }, { concurrency: 1 });
  q.start(); q.stop();
  for (let k = 0; k < 10; k++) await tick();
  assert.deepEqual(seen, [0]);
});
