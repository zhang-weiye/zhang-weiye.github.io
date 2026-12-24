/** 模拟分辨率跨档，确保首屏、预热和转场使用同一幅画。 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { selectWorldArt } from '../src/scripts/world-resolution.ts';

test('主画按首屏媒体条件同步选源，点击准备和旋转期间延后换档，整页替换后重新接管', t => {
  const large = { nature: ['eye', 'leaves', 'vine'], magic: ['seal', 'flame', 'spark'] };
  const compact = { nature: 'small-eye', magic: 'small-seal' };
  const media = Object.assign(new EventTarget(), { matches: true });
  const nav = { getAttribute: () => busy };
  let busy = 'false', notify, changes = 0;
  function createBoard(paint) {
    const art = { src: large[paint][0], getAttribute() { return this.src; } };
    const source = { media: 'narrow', removed: false, remove() { this.removed = true; } };
    return {
      dataset: { paint, worldArt: JSON.stringify(large), worldCompact: JSON.stringify(compact) },
      querySelector: selector => selector === 'img' ? art : source.removed ? null : source,
      art, source,
    };
  }
  let board = createBoard('nature');
  const document = Object.assign(new EventTarget(), {
    body: { dataset: {} }, querySelector: selector => selector === '.site-nav' ? nav : board,
  });
  const globals = {
    document,
    matchMedia(query) { assert.equal(query, 'narrow'); return media; },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe() { notify = this.callback; }
      disconnect() { notify = undefined; }
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : Reflect.deleteProperty(globalThis, name));
  }

  const selected = selectWorldArt(board, () => changes++);
  assert.ok(board.source.removed);
  assert.equal(board.art.src, 'small-eye');
  assert.deepEqual(selected.magic, ['small-seal', 'flame', 'spark']);
  const initial = changes;
  busy = 'true';
  media.matches = false;
  media.dispatchEvent(new Event('change'));
  assert.equal(board.art.src, 'small-eye');
  document.body.dataset.crossing = 'release';
  busy = 'false';
  notify();
  assert.equal(changes, initial);
  board.dataset.paint = 'magic';
  board.art.src = 'small-seal';
  delete document.body.dataset.crossing;
  notify();
  assert.equal(board.art.src, 'seal');
  assert.deepEqual(selected, large);
  assert.equal(changes, initial + 1);
  assert.equal(notify, undefined);

  board = createBoard('nature');
  document.dispatchEvent(new Event('astro:after-swap'));
  assert.ok(board.source.removed);
  media.matches = true;
  media.dispatchEvent(new Event('change'));
  assert.equal(board.art.src, 'small-eye');
  assert.equal(selected.magic[0], 'small-seal');
});
