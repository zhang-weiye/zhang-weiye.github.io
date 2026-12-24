/** 在独立的测试进程里模拟空闲队列和图片请求，避免等待真实网络或定时器。 */
import assert from 'node:assert/strict';
import test from 'node:test';

/** 每个用例使用独立的主题缓存。只模拟预热策略实际读取的浏览器接口。 */
async function setup(t) {
  const images = [], idle = [], handlers = new Map();
  const reduced = { matches: false }, connection = {};
  const worlds = ['nature', 'technology', 'magic'];
  const sources = Object.fromEntries(worlds.map(world => [world, ['art', 'texture', 'rail'].map(part => world + '/' + part)]));
  const portal = { dataset: { portalWorld: 'technology' } };
  const document = {
    readyState: 'complete', body: { dataset: { world: 'nature' } },
    fonts: { check: () => false, load: async () => [] },
    addEventListener: (name, fn) => handlers.set(name, fn),
    querySelector(selector) {
      if (selector === '.hero-artboard') return { dataset: { worldArt: JSON.stringify(sources) } };
      if (selector === '.world-portal') return portal;
      return null;
    },
  };
  const globals = {
    document, navigator: { connection },
    window: { addEventListener: (name, fn) => handlers.set(name, fn), setTimeout() { assert.fail('支持空闲回调时不能额外引入固定等待'); } },
    requestIdleCallback: fn => idle.push(fn),
    Image: class {
      naturalWidth = 1;
      decodes = 0;
      constructor() { images.push(this); }
      async decode() { this.decodes++; }
    },
    Element: class { closest() { return this; } },
    PointerEvent: class {},
    MutationObserver: class {},
  };
  for (const [name, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : Reflect.deleteProperty(globalThis, name));
  }
  const { warmWorlds, preparePaint, prepareDestination } = await import('../src/scripts/world-paint.ts?' + encodeURIComponent(t.name));
  warmWorlds(reduced);
  return { images, idle, handlers, reduced, connection, preparePaint, prepareDestination, portal };
}

test('首击反向只中止刚启动的空闲请求，迟到的解码不得影响重新选中的目标', async t => {
  const { images, idle, prepareDestination } = await setup(t);
  let resume;
  const held = new Promise(resolve => { resume = resolve; });
  const cancelled = [];
  t.mock.method(performance, 'now', () => 55);
  t.mock.method(Image.prototype, 'decode', function () {
    if (images.indexOf(this) < 3) return held;
    return Promise.resolve();
  });
  const warm = idle.shift()();
  for (const image of images) image.removeAttribute = key => { cancelled.push(image.src); assert.equal(key, 'src'); };
  images[2].complete = true;
  const reverse = prepareDestination('magic');
  assert.deepEqual(cancelled, ['technology/art', 'technology/texture']);
  const retry = prepareDestination('technology');
  resume();
  await warm;
  assert.equal((await reverse).image, images[3]);
  assert.equal((await retry).image, images[6]);
  assert.equal((await prepareDestination('technology')).image, images[6]);
});

test('起步期过后或已表达访问意图的图组继续复用，不因改选而重新下载', async t => {
  const { images, idle, preparePaint, prepareDestination } = await setup(t);
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const warm = idle.shift()();
  now = 150;
  const reverse = prepareDestination('magic');
  const forward = preparePaint('technology');
  await Promise.all([warm, reverse, forward]);
  assert.equal(images.length, 6);
  assert.equal((await prepareDestination('technology')).image, images[0]);
});

test('先准备主环目标，下一次空闲立即补反向', async t => {
  const { idle, images } = await setup(t);
  await idle.shift()();
  assert.deepEqual(images.map(image => image.src), ['technology/art', 'technology/texture', 'technology/rail']);
  assert.ok(images.every(image => image.fetchPriority === 'low'));
  assert.equal(idle.length, 1);
  await idle.shift()();
  assert.equal(images.length, 6);
  assert.equal(images[3].src, 'magic/art');
  assert.ok(images.every(image => image.fetchPriority === 'low'));
});

test('聚焦与点击合并正在进行的解码，后续导航仍能复核', async t => {
  const { idle, handlers, images, preparePaint } = await setup(t);
  await idle.shift()();
  handlers.get('focusin')({ target: Object.assign(new Element(), { dataset: { navWorld: 'magic' } }) });
  assert.equal(images[3].fetchPriority, 'high');
  assert.equal((await preparePaint('magic')).image, images[3]);
  await idle.shift()();
  assert.equal(images.length, 6);
  assert.equal(images[3].decodes, 1);
  await preparePaint('magic');
  assert.equal(images[3].decodes, 2);
});

test('反向回调遇到转场、切页或新调度时丢弃旧目标', async t => {
  const { idle, handlers, images } = await setup(t);
  await idle.shift()();
  const old = idle.shift();
  document.body.dataset.crossing = 'release';
  old();
  delete document.body.dataset.crossing;
  document.body.dataset.world = 'technology';
  old();
  document.body.dataset.world = 'nature';
  handlers.get('visibilitychange')();
  old();
  assert.equal(images.length, 3);
});

test('空闲回调再次检查省流、弱网、后台、减少动效与转场，实际导航仍能准备', async t => {
  const { idle, images, connection, reduced, preparePaint } = await setup(t);
  const warm = idle.shift();
  for (const [target, key, value] of [
    [connection, 'saveData', true], [connection, 'effectiveType', '2g'], [connection, 'effectiveType', '3g'],
    [navigator, 'onLine', false],
    [document, 'hidden', true], [reduced, 'matches', true], [document.body.dataset, 'crossing', 'gather'],
  ]) {
    const previous = target[key];
    target[key] = value;
    await warm();
    assert.equal(images.length, 0);
    target[key] = previous;
  }
  connection.saveData = true;
  assert.equal((await preparePaint('magic')).image.fetchPriority, 'high');
});

test('短时间反复扫过与聚焦只预热一次，点击、闲置后和失败重试仍复核图像', async t => {
  const { images, handlers, preparePaint } = await setup(t);
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  document.fonts.check = () => true;
  document.fonts.load = () => assert.fail('已加载的字体不需要再次请求');
  const target = Object.assign(new Element(), { dataset: { navWorld: 'magic' } });
  async function hover() {
    handlers.get('pointerover')({ target });
    await new Promise(resolve => setImmediate(resolve));
  }
  await hover();
  now = 200;
  handlers.get('focusin')({ target });
  await hover();
  assert.equal(images[0].decodes, 1);
  await preparePaint('magic');
  assert.equal(images[0].decodes, 2);
  now = 2000;
  await hover();
  assert.equal(images[0].decodes, 3);
  images[0].naturalWidth = 0;
  assert.equal(await preparePaint('magic'), undefined);
  await hover();
  assert.equal(images.length, 6);
  assert.equal(images[3].decodes, 1);
});

test('恢复时只复核主环下一张主画，频繁切出不重复解码，点击仍检查其余素材', async t => {
  const { idle, handlers, images, preparePaint } = await setup(t);
  let now = 100;
  t.mock.method(Date, 'now', () => now);
  await idle.shift()();
  await idle.shift()();
  document.hidden = true;
  handlers.get('visibilitychange')();
  assert.equal(idle.length, 0);
  document.hidden = false;
  handlers.get('visibilitychange')();
  await idle.shift()();
  assert.deepEqual(images.map(i => i.decodes), [2, 1, 1, 1, 1, 1]);
  handlers.get('pageshow')({ persisted: false });
  assert.equal(idle.length, 0);
  handlers.get('pageshow')({ persisted: true });
  await idle.shift()();
  assert.equal(images[0].decodes, 2);
  now += 30_001;
  handlers.get('pageshow')({ persisted: true });
  const restore = idle.shift()();
  await Promise.all([restore, preparePaint('technology')]);
  assert.deepEqual(images.map(i => i.decodes), [3, 2, 2, 1, 1, 1]);
  await preparePaint('technology');
  assert.deepEqual(images.map(i => i.decodes), [4, 3, 3, 1, 1, 1]);
});

test('先预热主画，空闲只取下一站页面，有反向访问意图时才预取反向页面', async t => {
  const { idle, handlers, images, portal, connection } = await setup(t);
  const pages = [];
  portal.href = 'https://example.test/work/';
  const magic = Object.assign(new Element(), { dataset: { navWorld: 'magic' }, href: 'https://example.test/blog/' });
  Object.defineProperty(globalThis, 'location', { value: new URL('https://example.test/'), configurable: true });
  t.after(() => Reflect.deleteProperty(globalThis, 'location'));
  t.mock.method(globalThis, 'fetch', async url => {
    pages.push([url, images.length]);
    return new Response('<head></head>', { headers: { 'Content-Type': 'text/html' } });
  });
  const parser = class { parseFromString() { return { head: { querySelectorAll: () => [] } }; } };
  Object.defineProperty(globalThis, 'DOMParser', { value: parser, configurable: true });
  document.querySelectorAll = () => [];
  t.after(() => Reflect.deleteProperty(globalThis, 'DOMParser'));
  await idle.shift()();
  await idle.shift()();
  assert.deepEqual(pages, [[portal.href, 3]]);
  connection.saveData = true;
  handlers.get('focusin')({ target: magic });
  assert.equal(pages.length, 1);
  connection.saveData = false;
  handlers.get('focusin')({ target: magic });
  handlers.get('pointerover')({ target: magic });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(pages, [[portal.href, 3], [magic.href, 6]]);
});
