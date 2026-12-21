/**
 * 管理三入口间的导航、资源预解码和重复点击。保留常驻画板，详情页用普通链接。
 * pending 表示最新选择，closing 和 opening 各自只拥有一段未结束的动效。
 */
import { swapFunctions, type TransitionBeforePreparationEvent, type TransitionBeforeSwapEvent } from 'astro:transitions/client';
import { moveWorld, type Direction, type Painting } from './world-motion';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
type Scene = ReturnType<typeof moveWorld>;
let closing: Scene | undefined;
let opening: Scene | undefined;
let pending: { signal: AbortSignal; direction: Direction; paint?: Painting } | undefined;

/** 页面离开、加载失败或减少动效偏好改变时恢复完整的静止布局。 */
function clearMotion() {
  pending = undefined;
  closing?.dispose();
  closing = undefined;
  opening?.dispose();
  opening = undefined;
  document.querySelector('[data-destination]')?.removeAttribute('data-destination');
}

/** 预解码目标图层并保留主画引用，资源不完整时由路由回退到普通切换。 */
async function preparePaint(page: Document): Promise<Painting | undefined> {
  const world = page.body.dataset.world;
  const source = page.querySelector<HTMLImageElement>('.hero-art');
  if (!world || !source) return;
  const sources = [source, ...page.querySelectorAll<HTMLImageElement>('.hero-texture, .hero-ornament')];
  const images = sources.map(source => {
    const image = new Image();
    image.src = source.src;
    return image;
  });
  await Promise.allSettled(images.map(item => item.decode()));
  if (images.every(item => item.naturalWidth > 0)) return { world, image: images[0] };
}

document.addEventListener('astro:before-preparation', event => {
  const route = event as TransitionBeforePreparationEvent;
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.site-nav a[data-nav-world]'));
  const current = links.findIndex(link => link.hasAttribute('aria-current'));
  const target = links.findIndex(link => link.pathname === route.to.pathname && link.origin === route.to.origin);

  if (target < 0) {
    clearMotion();
    route.preventDefault();
    return;
  }
  if (route.sourceElement?.matches('.site-nav a:focus-visible')) {
    document.addEventListener('astro:after-swap', () => {
      document.querySelector<HTMLAnchorElement>('.site-nav [aria-current]')?.focus({ preventScroll: true });
    }, { once: true, signal: route.signal });
  }
  // A second click on the selected world may cancel a queued trip. Do not
  // interrupt the current turn or replace its board with a fresh copy of itself.
  if (current === target && (opening || closing)) {
    pending = undefined;
    closing?.dispose();
    closing = undefined;
    document.querySelector('[data-destination]')?.removeAttribute('data-destination');
    const landing = opening?.finished;
    route.loader = async () => { await landing; };
    return;
  }
  if (current < 0 || current === target || reduced.matches || !Element.prototype.animate ||
      !document.querySelector<HTMLImageElement>('.stage-hero .hero-art')?.naturalWidth) {
    clearMotion();
    return;
  }

  const direction = (target - current + links.length) % links.length === 1 ? 1 : -1;
  const { loader, signal } = route;
  pending = { direction, signal };
  document.querySelector('[data-destination]')?.removeAttribute('data-destination');
  links[target].dataset.destination = links[target].dataset.navWorld;

  // Retarget a running gather. A new selection in flight waits for the same
  // disk to dock before starting its next trip, never snapping it to the right.
  const gather = async () => {
    if (opening) await opening.finished;
    if (pending?.signal !== signal || signal.aborted) return;
    closing ??= moveWorld(direction);
    await closing.finished;
  };
  const fold = gather();
  const restoreIfCurrent = () => {
    if (pending?.signal === signal) clearMotion();
  };
  signal.addEventListener('abort', () => queueMicrotask(restoreIfCurrent), { once: true });

  route.loader = async () => {
    const watchdog = window.setTimeout(restoreIfCurrent, 2500);
    try {
      await loader();
      if (signal.aborted || pending?.signal !== signal) return;
      if (route.defaultPrevented || !route.newDocument.querySelector('.stage-hero .hero-scene')) {
        restoreIfCurrent();
        return;
      }
      const limit = new Promise<undefined>(resolve => window.setTimeout(resolve, 1200));
      const [, paint] = await Promise.all([fold, Promise.race([preparePaint(route.newDocument), limit])]);
      if (pending?.signal !== signal) return;
      if (paint) pending.paint = paint;
      else restoreIfCurrent();
    } finally {
      clearTimeout(watchdog);
    }
  };
});

document.addEventListener('astro:before-swap', event => {
  const route = event as TransitionBeforeSwapEvent;
  const { viewTransition, newDocument } = route;
  const reselected = newDocument === document;
  if (!reselected && (!pending?.paint || pending.signal !== route.signal)) return;
  viewTransition.ready.catch(() => {});
  viewTransition.skipTransition();

  // Swap only the scenery while the wheel is parked. The old and new documents
  // must never trade, clone, hide or reparent the live artboard or its ancestors.
  route.swap = () => {
    document.querySelectorAll('.astro-route-announcer').forEach(node => node.remove());
    if (reselected) return;
    swapFunctions.deselectScripts(newDocument);
    swapFunctions.swapRootAttributes(newDocument);
    swapFunctions.swapHeadElements(newDocument);
    document.querySelector('.site-header')!.replaceWith(newDocument.querySelector('.site-header')!);
    document.querySelector('.stage-hero')!.className = newDocument.querySelector('.stage-hero')!.className;
    document.querySelector('.hero-scene')!.replaceWith(newDocument.querySelector('.hero-scene')!);
    document.body.dataset.world = newDocument.body.dataset.world;
  };
});

document.addEventListener('astro:after-swap', () => {
  const next = pending;
  clearMotion();
  if (!next?.paint) return;
  const scene = opening = moveWorld(next.direction, next.paint);
  if (next.signal.aborted || reduced.matches) clearMotion();
  scene.finished.then(() => {
    if (opening !== scene) return;
    scene.dispose();
    opening = undefined;
  });
});

reduced.addEventListener('change', clearMotion);
window.addEventListener('pagehide', clearMotion);
