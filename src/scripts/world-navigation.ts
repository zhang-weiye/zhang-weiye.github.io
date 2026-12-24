/** 三入口的路由与动画编排。只替换场景，始终保留同一块画板和同一张主画。 */
import { swapFunctions, type TransitionBeforePreparationEvent, type TransitionBeforeSwapEvent } from 'astro:transitions/client';
import type { World } from '../lib/site';
import { moveWorld, type Direction, type Painting } from './world-motion';
import type { WorldTempo } from './world-timing';
import { prepareDestination, warmWorlds } from './world-paint';
// 自定义场景切换只替换 hero-scene。三个入口均需预先注册首页交互。
import './profile-state';
import './profile-contacts';
import { preparePortrait, startPortrait } from './profile-portrait';
import './profile-touch';
import './profile-records';
import { prepareEntry } from './entry-activation';
import { ignitePortal, resetPortal, restOnArrival } from './world-portal';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
type Scene = ReturnType<typeof moveWorld>;
let closing: Scene | undefined;
let opening: Scene | undefined;
let pending: { signal: AbortSignal; direction: Direction; tempo: WorldTempo; paint?: Painting } | undefined;
let committing = false;
let queuedWorld: string | undefined;
warmWorlds(reduced);

/** 在网络等待期间先显示选中反馈，原页面仍可阅读。 */
function markDestination(link?: HTMLAnchorElement) {
  resetPortal();
  document.querySelector('[data-destination]')?.removeAttribute('data-destination');
  if (link) link.dataset.destination = link.dataset.navWorld;
  document.querySelector('.site-nav')?.setAttribute('aria-busy', String(!!link));
}

/** 页面离开、加载失败或减少动效偏好改变时恢复完整的静止布局。 */
function clearMotion() {
  pending = undefined;
  committing = false;
  queuedWorld = undefined;
  closing?.dispose();
  closing = undefined;
  opening?.dispose();
  opening = undefined;
  markDestination();
}

/** 取消尚未出发的行程时从当前进度展开，避免半收拢的文字瞬移回起点。 */
function undoGather() {
  if (!closing) return;
  const scene = closing;
  closing = undefined;
  opening = scene;
  scene.rewind().then(() => {
    if (opening !== scene) return;
    scene.dispose();
    opening = undefined;
  });
}

// Astro 已提交的页面在下一帧才交换 DOM。此时不能再中断交换，否则旧请求会
// 走默认整页替换。只记录最后一次普通点击，交换结束后由新导航处理。
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || !(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('.site-nav a[data-nav-world], .world-portal');
  if (!link || link.target || link.hasAttribute('download')) return;
  if (!committing) {
    // 静止时重选当前网址只回页首，保留已展开的简介和常驻主画。分页、撤销和改选仍走路由。
    if (!opening && !closing && !pending && link.hasAttribute('aria-current') && link.href === location.href) {
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
    return;
  }
  event.preventDefault();
  queuedWorld = link.dataset.navWorld ?? link.dataset.portalWorld;
}, true);

document.addEventListener('astro:before-preparation', event => {
  const route = event as TransitionBeforePreparationEvent;
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('.site-nav a[data-nav-world]'));
  const current = links.findIndex(link => link.hasAttribute('aria-current'));
  const target = links.findIndex(link => link.pathname === route.to.pathname && link.origin === route.to.origin);
  if (target < 0) {
    clearMotion();
    prepareEntry(route, reduced);
    return;
  }
  if (route.sourceElement?.matches('.site-nav a:focus-visible, .world-portal:focus-visible')) {
    document.addEventListener('astro:after-swap', () => {
      document.querySelector<HTMLAnchorElement>('.site-nav [aria-current]')?.focus({ preventScroll: true });
    }, { once: true, signal: route.signal });
  }
  if (current === target && (pending || opening || closing)) {
    pending = undefined;
    markDestination();
    undoGather();
    const landing = opening?.finished;
    route.loader = async () => { await landing; };
    return;
  }
  const art = document.querySelector<HTMLImageElement>('.stage-hero .hero-art');
  if (current < 0 || current === target || reduced.matches || !Element.prototype.animate || !art) {
    clearMotion();
    return;
  }

  const direction = (target - current + links.length) % links.length === 1 ? 1 : -1;
  const { loader, signal } = route;
  // 路由交换会替换原链接，出发前记录这次操作的来源。历史导航也走快速节奏。
  const tempo: WorldTempo = route.sourceElement?.matches('.world-portal') ? 'portal' : 'navigation';
  pending = { direction, signal, tempo };
  if (tempo === 'navigation') opening?.expedite();
  markDestination(links[target]);
  const feedback = ignitePortal(route.sourceElement);
  const ownsTrip = () => pending?.signal === signal && !signal.aborted;
  const restoreIfCurrent = () => {
    if (pending?.signal === signal) clearMotion();
  };
  signal.addEventListener('abort', () => queueMicrotask(restoreIfCurrent), { once: true });

  route.loader = async () => {
    const world = links[target].dataset.navWorld as World;
    const ready = prepareDestination(world);
    const portrait = world === 'nature' ? startPortrait() : undefined;
    const currentReady = art.decode().catch(() => {});
    try {
      await loader();
      if (!ownsTrip()) return;
      if (route.defaultPrevented || !route.newDocument.querySelector('.stage-hero .hero-scene')) {
        restoreIfCurrent();
        return;
      }
      // 并行等待页面和图像。慢网络只推迟收拢，不让黑幕替代加载，也不因超过固定秒数跳过转动。
      const [paint] = await Promise.all([ready, currentReady, feedback, preparePortrait(route.newDocument, portrait)]);
      if (opening) await opening.finished;
      if (!ownsTrip()) return;
      if (!paint || !art.naturalWidth) {
        restoreIfCurrent();
        return;
      }
      if (feedback) restOnArrival(route.newDocument);
      pending!.paint = paint;
      if (!closing) {
        closing = moveWorld(direction, tempo);
        const gather = closing;
        void gather.finished.then(() => {
          // 半途改选了仍在加载的页面。原场景回到可读状态，准备好后再出发。
          if (closing === gather && !pending?.paint) undoGather();
        });
      }
      await closing.finished;
      if (ownsTrip()) committing = true;
    } catch (error) {
      restoreIfCurrent();
      throw error;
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
  const queued = queuedWorld;
  clearMotion();
  if (!next?.paint) return;
  const scene = opening = moveWorld(next.direction, next.tempo, next.paint);
  if (next.signal.aborted || reduced.matches) clearMotion();
  scene.finished.then(() => {
    if (opening !== scene) return;
    scene.dispose();
    opening = undefined;
  });
  if (queued && queued !== next.paint.world) {
    queueMicrotask(() => document.querySelector<HTMLAnchorElement>(`.site-nav a[data-nav-world="${queued}"]`)?.click());
  }
});

reduced.addEventListener('change', clearMotion);
window.addEventListener('pagehide', clearMotion);
