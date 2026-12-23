/** 用可控的文档坐标、帧队列和尺寸通知，验证首页选行不依赖鼠标或计时器。 */
import assert from 'node:assert/strict';
import test from 'node:test';

async function setup(t) {
  const frames = new Map();
  let reads = 0, serial = 0, shift = 0, observer;
  const document = new EventTarget(), window = new EventTarget();
  function list(compact) {
    return {
      closest: () => compact ? {} : null,
      getBoundingClientRect: () => ({ top: 900 + shift - scrollY }),
      style: { setProperty(name, value) {
        assert.equal(name, '--record-y');
        assert.ok(compact, '时间轴不需要简表的光标坐标');
        this.marker = value;
      } },
    };
  }
  const first = list(true), second = list(false);
  const rows = [900, 960, 1200, 1380].map((top, i) => ({
    dataset: {}, parentElement: i < 2 ? first : second,
    getBoundingClientRect() {
      reads++;
      return { top: top + shift - scrollY, height: i < 2 ? 60 : 100 };
    },
  }));
  const profile = { querySelectorAll: () => rows };
  document.body = {};
  document.documentElement = Object.assign(new EventTarget(), { scrollHeight: 1510 });
  document.querySelector = s => s === '.profile' ? profile : { clientHeight: 80 };
  const globals = {
    document, window, scrollY: 0, innerHeight: 800,
    requestAnimationFrame(fn) { frames.set(++serial, fn); return serial; },
    cancelAnimationFrame(id) { frames.delete(id); },
    ResizeObserver: class {
      constructor(fn) { this.notify = fn; observer = this; }
      observe() {}
      disconnect() { this.closed = true; }
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : Reflect.deleteProperty(globalThis, name));
  }
  const flush = () => {
    const scheduled = [...frames.values()];
    frames.clear();
    scheduled.forEach(fn => fn());
    return rows.flatMap((row, i) => row.dataset.lit ? [i] : []);
  };
  function scroll(y) {
    globalThis.scrollY = y;
    window.dispatchEvent(new Event('scroll'));
  }
  await import('../src/scripts/profile-records.ts?' + encodeURIComponent(t.name));
  document.dispatchEvent(new Event('astro:page-load'));
  observer.notify();
  assert.deepEqual(flush(), []);
  return {
    scroll, flush, frames, rows, observer, reads: () => reads,
    expand() { shift += 400; document.documentElement.scrollHeight += 400; observer.notify(); },
  };
}

test('成果与经历按滚动位置依次点亮，快速滚动合并到一帧，末行可达', async t => {
  const q = await setup(t);
  for (const [y, i] of [[345, 0], [490, 1], [580, 2], [710, 3], [580, 2], [490, 1], [345, 0]]) {
    q.scroll(y - 1);
    q.scroll(y);
    assert.equal(q.frames.size, 1);
    assert.deepEqual(q.flush(), [i]);
    if (i < 2) assert.equal(q.rows[i].parentElement.style.marker, (30 + 60 * i) + 'px');
  }
  assert.equal(q.reads(), 4);
  q.scroll(0);
  assert.deepEqual(q.flush(), []);
});

test('指针移入和移出不改活动行，展开简介后只重测一次，换页彻底释放', async t => {
  const q = await setup(t);
  q.scroll(490);
  assert.deepEqual(q.flush(), [1]);
  document.dispatchEvent(Object.assign(new Event('pointermove'), { pointerType: 'mouse', clientX: 80, clientY: 250 }));
  document.documentElement.dispatchEvent(new Event('pointerleave'));
  assert.equal(q.frames.size, 0);
  assert.deepEqual(q.flush(), [1]);
  q.expand();
  window.dispatchEvent(new Event('resize'));
  assert.equal(q.frames.size, 1);
  assert.deepEqual(q.flush(), []);
  assert.equal(q.reads(), 8);
  q.scroll(890);
  assert.deepEqual(q.flush(), [1]);
  q.scroll(950);
  document.dispatchEvent(new Event('astro:before-swap'));
  assert.equal(q.observer.closed, true);
  q.scroll(900);
  assert.equal(q.frames.size, 0);
  assert.deepEqual(q.flush(), []);
});
