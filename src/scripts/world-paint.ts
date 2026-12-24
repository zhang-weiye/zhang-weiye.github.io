import type { World } from '../lib/site';
import { createPageWarmer } from './world-prefetch.ts';
import { selectWorldArt } from './world-resolution.ts';
import type { Painting } from './world-motion';

const board = document.querySelector<HTMLElement>('.hero-artboard')!;
const cache = new Map<World, HTMLImageElement[]>();
const decoding = new Map<World, Promise<Painting | undefined>>();
const speculative = new WeakMap<HTMLImageElement[], number>();
const sources = selectWorldArt(board, () => {
  cache.clear();
  decoding.clear();
});
// 恢复标签页时只复核下一站主画。若恰好点击，两个入口共用这次解码。
const resuming = new WeakMap<HTMLImageElement, Promise<void>>();
const fonts = { nature: ['400 1em Philosopher'], technology: ['400 1em Tomorrow', '500 1em Tomorrow'], magic: ['400 1em Marcellus'] };

/** 每个主题只保留一组离屏图片，低优先级预热和点击时的解码复用同一请求。 */
function imagesFor(world: World, priority: 'high' | 'low') {
  let images = cache.get(world);
  if (!images) {
    images = sources[world].map(url => {
      const image = new Image();
      image.fetchPriority = priority;
      image.src = url;
      return image;
    });
    cache.set(world, images);
    if (priority === 'low') speculative.set(images, performance.now());
  }
  if (priority === 'high') {
    speculative.delete(images);
    for (const image of images) if (image.fetchPriority !== 'high') image.fetchPriority = 'high';
  }
  return images;
}

/**
 * 首屏刚开始预热时若读者实际选择另一栏，把带宽让给这次点击。
 * 仅放弃起步的低优先级请求。已完成、曾被明确指向或可能已接收较多数据的图片继续复用。
 */
export function prepareDestination(world: World) {
  const now = performance.now();
  for (const [key, images] of cache) {
    if (key === world || key === document.body.dataset.world || !decoding.has(key)) continue;
    const started = speculative.get(images);
    if (started === undefined || now - started > 100 || images.every(image => image.complete)) continue;
    cache.delete(key);
    decoding.delete(key);
    for (const image of images) if (!image.complete) image.removeAttribute('src');
  }
  return preparePaint(world);
}

/** 页面闲置后浏览器可能释放已解码的像素。出发前重新确认，不依赖上次的成功状态。 */
export async function preparePaint(world: World, priority: 'high' | 'low' = 'high'): Promise<Painting | undefined> {
  const images = imagesFor(world, priority);
  if (priority === 'high') {
    // 字体可与主画并发加载。系统回退字体不应阻塞导航。
    for (const font of fonts[world]) {
      if (!document.fonts.check(font)) void document.fonts.load(font).catch(() => {});
    }
  }
  // 同一时刻的预热、聚焦与点击共享解码。完成后释放任务，下次出发时仍可复核像素。
  const pending = decoding.get(world);
  if (pending) return pending;
  const task = Promise.allSettled(images.map(image => resuming.get(image) ?? image.decode())).then(() => {
    // 切换分辨率后，旧请求不得退掉新档位的图片或解码任务。
    if (cache.get(world) !== images) return;
    if (images.some(image => !image.naturalWidth)) cache.delete(world);
    if (images[0].naturalWidth) return { world, image: images[0] };
  });
  decoding.set(world, task);
  try {
    return await task;
  } finally {
    if (decoding.get(world) === task) decoding.delete(world);
  }
}

/** 先保障首屏。优先准备主环下一站，下次空闲即补反向。悬停、聚焦和点击不等待空闲。 */
export function warmWorlds(reduced: MediaQueryList) {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  const allowed = () => !document.hidden && navigator.onLine !== false && !reduced.matches && !connection?.saveData &&
    !['slow-2g', '2g', '3g'].includes(connection?.effectiveType ?? '');
  const available = () => allowed() && !document.body.dataset.crossing && !document.querySelector('.site-nav[aria-busy="true"]');
  const pages = createPageWarmer(available);
  // 快速往返扫过同一入口时复用刚才的预热。真实导航始终走 preparePaint 复核。
  const hintedAt = new Map<World, number>();
  function hint(event: Event) {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('.site-nav a[data-nav-world], .world-portal');
    if (!link || !available()) return;
    if (event instanceof PointerEvent && event.relatedTarget instanceof Node && link.contains(event.relatedTarget)) return;
    const world = (link.dataset.navWorld ?? link.dataset.portalWorld) as World | undefined;
    if (!world || world === document.body.dataset.world) return;
    void pages.prepare(link.href);
    const now = performance.now();
    const previous = hintedAt.get(world);
    if (previous !== undefined && now - previous < 1500 && cache.has(world)) return;
    hintedAt.set(world, now);
    void preparePaint(world);
  }
  document.addEventListener('pointerover', hint);
  document.addEventListener('focusin', hint);

  let generation = 0;
  function whenIdle(callback: () => void) {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(callback);
    else window.setTimeout(callback, 0);
  }

  // 频繁来回切标签页也只复核一张主画，真实点击始终走完整准备流程。
  let lastRecovery = -Infinity;
  async function warm(ticket: number, resumed: boolean) {
    if (ticket !== generation || !available()) return;
    const current = document.body.dataset.world;
    const link = document.querySelector<HTMLAnchorElement>('.world-portal');
    const next = link?.dataset.portalWorld as World | undefined;
    if (!link || !next || next === current) return;
    const main = cache.get(next)?.[0];
    if (!main) await preparePaint(next, 'low');
    else if (resumed && !decoding.has(next) && Date.now() - lastRecovery >= 30_000) {
      lastRecovery = Date.now();
      const check = main.decode().catch(() => {});
      resuming.set(main, check);
      await check;
      resuming.delete(main);
    } else await decoding.get(next);

    // 主画就绪后才准备下一站页面，反向页面留到出现明确意图再取。
    if (ticket !== generation || !available()) return;
    void pages.prepare(link.href);
    const other = (Object.keys(sources) as World[]).find(world => world !== current && world !== next);
    if (!other || cache.has(other)) return;
    whenIdle(() => {
      if (ticket !== generation || !available() || document.body.dataset.world !== current || cache.has(other)) return;
      void preparePaint(other, 'low');
    });
  }

  function schedule(resumed = false) {
    hintedAt.clear();
    const ticket = ++generation;
    if (allowed()) whenIdle(() => warm(ticket, resumed));
    else pages.cancel();
  }

  // 客户端换页不会再触发 window.load。只在转场期间观察一次归位，避免靠定时器猜测节奏。
  const landing = new MutationObserver(() => {
    if (document.body.dataset.crossing) return;
    landing.disconnect();
    schedule();
  });
  document.addEventListener('astro:page-load', () => {
    landing.disconnect();
    if (allowed() && document.body.dataset.crossing) {
      landing.observe(document.body, { attributes: true, attributeFilter: ['data-crossing'] });
    }
  });
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', () => schedule(), { once: true });
  document.addEventListener('visibilitychange', () => schedule(!document.hidden));
  window.addEventListener('pageshow', event => {
    if (event.persisted) schedule(true);
  });
}
