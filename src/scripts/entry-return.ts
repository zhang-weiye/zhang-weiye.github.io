/** 列表滚动由浏览器与 Astro 负责。旋转屏幕后若原入口已不可见，再按入口修正一次。 */
const selector = '.entry-title > a, a.bio-page';
const key = 'three-worlds:list-return';
const fallbackNeeded = () => typeof window.navigation?.entries !== 'function';
type Position = { list: string; detail: string; y: number; expanded: boolean; keyboard: boolean; returning?: boolean };

function readFallback(): Position | undefined {
  try {
    const value = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (value) return JSON.parse(value);
  } catch { /* 隐私模式下保留普通链接。 */ }
}

function writeFallback(point: Position) {
  try { sessionStorage.setItem(key, JSON.stringify(point)); }
  catch { /* 存储不可用时不影响导航。 */ }
}

function from(path: string) {
  if (!document.referrer) return false;
  const url = new URL(document.referrer);
  return url.origin === location.origin && url.pathname === path;
}

/** 仅记录已选中的站内入口。保存路径而非元素引用，避免往返缓存回收后找不到原卡片。 */
export function rememberEntry(link: Element | undefined) {
  if (!(link instanceof HTMLAnchorElement) || !link.matches(selector) || link.origin !== location.origin) return;
  const keyboard = link.matches(':focus-visible');
  history.replaceState({ ...history.state, openedDetail: link.pathname, entryKeyboard: keyboard }, '');
  if (fallbackNeeded()) {
    writeFallback({ list: location.pathname, detail: link.pathname, keyboard, y: scrollY,
      expanded: !!document.querySelector('#profile-bio[open]') });
  }
}

/** 无 Navigation API 时不猜测 history.go 的步数，仅为明确点击的站内返回链接携带一次位置。 */
export function carryListPosition(link: HTMLAnchorElement) {
  const point = readFallback();
  if (point && !point.returning && point.list === link.pathname && point.detail === location.pathname &&
      link.origin === location.origin && from(point.list)) {
    writeFallback({ ...point, returning: true });
  }
}

/** pageshow 同时覆盖浏览器恢复旧文档与重新载入。普通直达、刷新和新标签页不接收旧位置。 */
export function watchEntryReturns() {
  window.addEventListener('pageshow', event => {
    const fallback = fallbackNeeded() && readFallback();
    const point = fallback && fallback.returning && fallback.list === location.pathname &&
      from(fallback.detail) && Number.isFinite(fallback.y) ? fallback : undefined;
    const state = history.state;
    if (!state?.openedDetail && !point) return;
    if (state?.openedDetail) {
      const { openedDetail, entryKeyboard, ...rest } = state;
      history.replaceState(rest, '');
    }
    const visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (!point && !event.persisted && visit?.type !== 'back_forward') return;
    const detail = point?.detail ?? state?.openedDetail;
    const link = Array.from(document.querySelectorAll<HTMLAnchorElement>(selector)).find(a => a.pathname === detail);
    if (!link) return;
    if (point) {
      const bio = document.querySelector<HTMLDetailsElement>('#profile-bio');
      if (bio && point.expanded) bio.open = true;
      scrollTo({ top: point.y, behavior: 'instant' });
    }
    // 浏览器可能在 pageshow 之后才恢复滚动。正常情况下保持用户原先的精确像素位置。
    requestAnimationFrame(() => {
      if (!link.isConnected || (document.activeElement !== document.body && document.activeElement !== link)) return;
      // 整页重载时焦点可能退回 body。让键盘读者下次 Tab 从原卡片继续，不抢占已移动的焦点。
      if ((point?.keyboard ?? state?.entryKeyboard) && document.activeElement !== link) link.focus({ preventScroll: true });
      const box = link.getBoundingClientRect();
      const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
      if (box.bottom <= header || box.top >= innerHeight) link.scrollIntoView({ block: 'center', behavior: 'instant' });
    });
  });
}
