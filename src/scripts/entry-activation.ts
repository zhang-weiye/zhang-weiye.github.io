import type { TransitionBeforePreparationEvent } from 'astro:transitions/client';

/**
 * 详情用浏览器原生加载。仅当用户选中卡片主链接时，借用本次路由的准备阶段
 * 短暂停留。Astro 负责普通点击、键盘与改选，不自行分发点击或提前请求详情。
 */
export function prepareEntry(route: TransitionBeforePreparationEvent, reduced: MediaQueryList) {
  const link = route.sourceElement;
  const card = link?.matches('.entry-title > a')
    ? link.closest<HTMLElement>('.research-card, .blog-entry')
    : null;
  if (!card || reduced.matches || document.hidden || route.signal.aborted) {
    route.preventDefault();
    return;
  }

  route.loader = () => new Promise<void>(resolve => {
    // 在 loader 内取消客户端交换，完成后由 Astro 检查 signal 并按原地址整页导航。
    route.preventDefault();
    card.dataset.entryOpening = '';
    const timer = window.setTimeout(finish, 185);

    const cleanup = () => {
      clearTimeout(timer);
      delete card.dataset.entryOpening;
      route.signal.removeEventListener('abort', finish);
      reduced.removeEventListener('change', finish);
      window.removeEventListener('pagehide', cleanup);
      window.removeEventListener('popstate', cleanup);
    };
    function finish() {
      cleanup();
      resolve();
    }

    route.signal.addEventListener('abort', finish);
    reduced.addEventListener('change', finish);
    // 已离开历史项时撤销定时任务。不能再唤醒旧 loader，否则从往返缓存
    // 恢复列表时，浏览器可能再次跳向刚才点过的详情。
    window.addEventListener('pagehide', cleanup);
    window.addEventListener('popstate', cleanup);
  });
}
