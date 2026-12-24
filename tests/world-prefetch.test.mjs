/** 页面预取只填充浏览器缓存。测试使用内存响应，不发出真实网络请求。 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPageWarmer } from '../src/scripts/world-prefetch.ts';

const base = 'https://example.test/site/';
const target = base + 'work/';
const css = base + '_astro/work.css';
const markup = '<head><link rel="stylesheet"></head><body>Not needed</body>';

function setup(t) {
  const requests = [];
  let allowed = true;
  const globals = {
    location: new URL(base),
    document: { querySelectorAll: () => [{ href: base + '_astro/installed.css' }] },
    DOMParser: class {
      parseFromString(content) {
        assert.equal(content, markup.split('</head>')[0]);
        const links = ['../_astro/installed.css', '../_astro/work.css', css, 'https://other.test/theme.css'];
        return { head: { querySelectorAll: () => links.map(value => ({ getAttribute: () => value })) } };
      }
    },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (url === target) return new Response(markup, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      return new Response('main {}', { headers: { 'Content-Type': 'text/css' } });
    },
  };
  for (const [name, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
    t.after(() => old ? Object.defineProperty(globalThis, name, old) : Reflect.deleteProperty(globalThis, name));
  }
  return { ...createPageWarmer(() => allowed), requests, deny() { allowed = false; } };
}

test('同一入口共享预取，保留子路径，跳过当前页、站外和已有样式，到期从浏览器缓存重新检查', async t => {
  const { prepare, requests } = setup(t);
  let now = 10;
  t.mock.method(Date, 'now', () => now);
  await prepare(base);
  await prepare('https://other.test/');
  await Promise.all([prepare(target), prepare(target)]);
  await prepare(target);
  assert.deepEqual(requests.map(r => r.url), [target, css]);
  for (const { options } of requests) {
    assert.equal(options.priority, 'low');
    assert.equal(options.mode, 'same-origin');
  }
  now += 60_001;
  await prepare(target);
  assert.deepEqual(requests.map(r => r.url), [target, css, target, css]);
});

test('后台中断预取、弱网变化和网络错误均不妨碍正常重试', async t => {
  const { prepare, cancel, deny, requests } = setup(t);
  const first = prepare(target);
  cancel();
  await first;
  assert.equal(requests[0].options.signal.aborted, true);
  assert.equal(requests.length, 1);
  const real = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  await prepare(target);
  globalThis.fetch = async (url, opts) => url === css ? new Response('', { status: 404 }) : real(url, opts);
  await prepare(target);
  globalThis.fetch = real;
  const retry = prepare(target);
  deny();
  await retry;
  await prepare(target);
  assert.deepEqual(requests.map(r => r.url), [target, target, target]);
});
