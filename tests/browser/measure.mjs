/**
 * 手动性能对照。运行 npm run build 后执行 node tests/browser/measure.mjs。
 * 在本机回环地址读取根路径正式构建，不访问作者资料、互联网或已有浏览器会话。
 * 每次使用新的浏览器上下文，输出 JSON，耗时仅供同机同条件对照。
 */
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { serve } from './fixture.mjs';
import { launch } from './run.mjs';

const paths = { nature: '/', technology: '/work/', magic: '/blog/' };

/** 从发出点击开始记录反馈、收拢、换画和归位。只在采样时观察 DOM 和动画帧。 */
async function sample({ to, portal, reselect }) {
  const body = document.body;
  const art = document.querySelector('.hero-art');
  const rotor = document.querySelector('.hero-rotor');
  const startBox = rotor.getBoundingClientRect();
  const nav = world => document.querySelector('[data-nav-world="' + world + '"]');
  const first = reselect ? 'technology' : to;
  const initial = performance.now();
  const now = () => Math.round(performance.now() - initial);
  const marks = {};
  const gaps = [];
  const observer = new MutationObserver(() => {
    if (document.querySelector('[data-destination]')) marks.feedback ??= now();
    const phase = body.dataset.crossing;
    if (phase) marks[phase] ??= now();
    if (document.querySelector('.hero-artboard').dataset.paint === to) marks.paint ??= now();
    if (body.dataset.world === to && !phase && !document.querySelector('.site-nav[aria-busy="true"]')) marks.done ??= now();
  });
  observer.observe(body, { attributes: true, subtree: true,
    attributeFilter: ['data-destination', 'data-crossing', 'data-world', 'data-paint', 'aria-busy'] });
  let last = initial, badFrames = 0;
  (portal ? document.querySelector('.world-portal') : nav(first)).click();
  while (now() < 15000) {
    await new Promise(resolve => requestAnimationFrame(resolve));
    const stamp = performance.now();
    gaps.push(stamp - last);
    last = stamp;
    if (reselect && marks.release && !marks.reselect) {
      marks.reselect = now();
      nav('nature').click();
      nav(to).click();
    }
    if (document.querySelectorAll('.hero-art').length !== 1 || document.querySelector('.hero-art') !== art ||
        document.querySelectorAll('.hero-rotor').length !== 1 || !rotor.isConnected) badFrames++;
    if (marks.done && now() > marks.done + 50) break;
  }
  observer.disconnect();
  const endBox = rotor.getBoundingClientRect();
  const drift = Math.max(...['x','y','width','height'].map(key => Math.abs(endBox[key] - startBox[key])));
  const seen = new Set(), repeated = new Set();
  let bytes = 0;
  const entries = [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
  for (const item of entries) {
    if (!item.transferSize || new URL(item.name).pathname.startsWith('/favicon.')) continue;
    bytes += item.encodedBodySize;
    if (seen.has(item.name)) repeated.add(new URL(item.name).pathname);
    seen.add(item.name);
  }
  gaps.sort((a,b) => a-b);
  return { ...marks, badFrames, drift, bytes, repeated: [...repeated], frames: gaps.length,
    p95: +gaps[Math.floor(gaps.length * .95)].toFixed(1), max: +gaps.at(-1).toFixed(1),
    over50: gaps.filter(ms => ms > 50).length, path: location.pathname };
}

/** 传输字节统计已完成的响应体。另记中止的图片及其已收到的数据，缓存命中不算下载。 */
export async function measure(browser, baseURL, from, to, options = {}) {
  assert.equal(new URL(baseURL).hostname, '127.0.0.1');
  const { dpr = 1, slow = false, wait = 55, pressure = false } = options;
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, deviceScaleFactor: dpr });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    const images = new Map(), aborted = [];
    cdp.on('Network.requestWillBeSent', e => {
      if (e.type === 'Image') images.set(e.requestId, { path: new URL(e.request.url).pathname, received: 0 });
    });
    cdp.on('Network.dataReceived', e => {
      const image = images.get(e.requestId);
      if (image) image.received += e.dataLength;
    });
    cdp.on('Network.loadingFailed', e => {
      const image = images.get(e.requestId);
      if (image) aborted.push(image);
    });
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false,
      latency: slow ? 180 : 80, downloadThroughput: slow ? 225000 : 1250000,
      uploadThroughput: 500000, connectionType: 'wifi' });
    if (slow) await page.addInitScript(() => Object.defineProperty(navigator.connection, 'effectiveType', { value: '3g' }));
    await page.goto(paths[from]);
    if (wait) await page.waitForTimeout(wait);
    // Playwright 可能将多个标签都报告为可见。在这里单独测内存压力，不能当作切回后台的读数。
    if (pressure) await cdp.send('Memory.simulatePressureNotification', { level: 'critical' });
    const result = await page.evaluate(sample, { to, ...options });
    assert.ok(result.done && result.gather != null && result.paint && result.path === paths[to], JSON.stringify(result));
    assert.ok(!result.badFrames && result.drift <= 1, JSON.stringify(result));
    return { from, to, dpr, wait, ...options, ...result, aborted };
  } finally { await context.close(); }
}

/** 六向冷启动与重选、慢网、高清、停留、内存压力和主画完整节奏。 */
export const cases = [
  ...Object.keys(paths).flatMap(from => Object.keys(paths).filter(to => from !== to).map(to => [from, to])),
  ['nature', 'technology', { wait: 0, dpr: 2 }],
  ['nature', 'technology', { wait: 1200 }],
  ['technology', 'magic', { pressure: true, wait: 1200 }],
  ['nature', 'magic', { reselect: true, wait: 1200 }],
  ['magic', 'nature', { portal: true, wait: 1200 }],
  ['nature', 'technology', { slow: true, wait: 0 }],
];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const browser = await launch();
  try {
    const server = await serve(resolve(import.meta.dirname, '../../dist'), { cachePages: true });
    try {
      const baseURL = 'http://127.0.0.1:' + server.address().port;
      const results = [];
      for (const args of cases) results.push(await measure(browser, baseURL, ...args));
      console.log(JSON.stringify({ chrome: browser.version(), results }, null, 2));
    } finally { server.close(); server.closeAllConnections(); }
  } finally { await browser.close(); }
}
