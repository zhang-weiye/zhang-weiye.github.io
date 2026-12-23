import type { World } from '../lib/site';
import type { WorldArt } from '../lib/world-art';
import type { Painting } from './world-motion';

const board = document.querySelector<HTMLElement>('.hero-artboard')!;
const sources: WorldArt = JSON.parse(board.dataset.worldArt!);
const cache = new Map<World, HTMLImageElement[]>();
const decoding = new Map<World, Promise<Painting | undefined>>();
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
  }
  if (priority === 'high') images.forEach(image => { image.fetchPriority = 'high'; });
  return images;
}

/** 页面闲置后浏览器可能释放已解码的像素。出发前重新确认，不依赖上次的成功状态。 */
export async function preparePaint(world: World, priority: 'high' | 'low' = 'high'): Promise<Painting | undefined> {
  const images = imagesFor(world, priority);
  if (priority === 'high') {
    // 字体可与主画并发加载。系统回退字体不应阻塞导航。
    for (const font of fonts[world]) void document.fonts.load(font).catch(() => {});
  }
  // 同一时刻的预热、聚焦与点击共享解码。完成后释放任务，下次出发时仍可复核像素。
  const pending = decoding.get(world);
  if (pending) return pending;
  const task = Promise.allSettled(images.map(image => image.decode())).then(() => {
    if (images.some(image => !image.naturalWidth)) cache.delete(world);
    if (images[0].naturalWidth) return { world, image: images[0] };
  });
  decoding.set(world, task);
  try {
    return await task;
  } finally {
    decoding.delete(world);
  }
}

/** 先保障首屏。优先准备主环下一站，下次空闲即补反向。悬停、聚焦和点击不等待空闲。 */
export function warmWorlds(reduced: MediaQueryList) {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
  const allowed = () => !document.hidden && !reduced.matches && !connection?.saveData &&
    !['slow-2g', '2g'].includes(connection?.effectiveType ?? '');
  function hint(event: Event) {
    if (!allowed() || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('.site-nav a[data-nav-world], .world-portal');
    if (event instanceof PointerEvent && event.relatedTarget instanceof Node && link?.contains(event.relatedTarget)) return;
    const world = (link?.dataset.navWorld ?? link?.dataset.portalWorld) as World | undefined;
    if (world && world !== document.body.dataset.world) void preparePaint(world);
  }
  document.addEventListener('pointerover', hint);
  document.addEventListener('focusin', hint);

  let generation = 0;
  function whenIdle(callback: () => void) {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(callback);
    else window.setTimeout(callback, 0);
  }

  // 空闲回调可能晚于新的导航。重新读取当前主环，不与用户已经选中的目标抢带宽。
  const available = () => allowed() && !document.body.dataset.crossing && !document.querySelector('.site-nav[aria-busy="true"]');
  async function warm(ticket: number) {
    if (ticket !== generation || !available()) return;
    const current = document.body.dataset.world;
    const next = document.querySelector<HTMLElement>('.world-portal')?.dataset.portalWorld as World | undefined;
    if (!next || next === current) return;
    if (!cache.has(next)) await preparePaint(next, 'low');
    else await decoding.get(next);

    const other = (Object.keys(sources) as World[]).find(world => world !== current && world !== next);
    if (!other || cache.has(other) || ticket !== generation) return;
    whenIdle(() => {
      if (ticket !== generation || !available() || document.body.dataset.world !== current || cache.has(other)) return;
      void preparePaint(other, 'low');
    });
  }

  function schedule() {
    const ticket = ++generation;
    if (allowed()) whenIdle(() => warm(ticket));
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
  else window.addEventListener('load', schedule, { once: true });
  document.addEventListener('visibilitychange', schedule);
}
