import type { World } from '../lib/site';
import type { WorldArt } from '../lib/world-art';
import type { Painting } from './world-motion';

const board = document.querySelector<HTMLElement>('.hero-artboard')!;
const sources: WorldArt = JSON.parse(board.dataset.worldArt!);
const cache = new Map<World, HTMLImageElement[]>();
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
  await Promise.allSettled(images.map(image => image.decode()));
  if (images.some(image => !image.naturalWidth) && cache.get(world) === images) cache.delete(world);
  if (images[0].naturalWidth) return { world, image: images[0] };
}

/** 先保障首屏。省流或慢速网络只在实际导航时下载，其他连接按意图或空闲时间准备下个主题。 */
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
  const warm = async () => {
    for (const world of Object.keys(sources) as World[]) {
      if (!allowed() || document.body.dataset.crossing) break;
      if (world !== document.body.dataset.world && !cache.has(world)) await preparePaint(world, 'low');
    }
  };
  function schedule() {
    if (!allowed()) return;
    if (typeof requestIdleCallback === 'function') requestIdleCallback(warm);
    else window.setTimeout(warm, 400);
  }
  if (document.readyState === 'complete') schedule();
  else window.addEventListener('load', schedule, { once: true });
  document.addEventListener('visibilitychange', schedule);
}
