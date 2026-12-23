import type { TransitionBeforeSwapEvent } from 'astro:transitions/client';

/** 按浏览器历史项记忆每段展开状态。主动进入首页会创建新历史项，不继承之前的展开。 */
const selector = '.profile details[id]';

function restoreProfile(target: Document) {
  const expanded = history.state?.profileExpanded;
  if (!Array.isArray(expanded)) return;
  for (const block of target.querySelectorAll<HTMLDetailsElement>(selector)) {
    block.open = expanded.includes(block.id);
  }
}

// 提前恢复正确的正文高度，以免浏览器把滚动位置截断到折叠页的末端。
document.addEventListener('astro:before-swap', event => {
  const route = event as TransitionBeforeSwapEvent;
  if (route.navigationType === 'traverse') restoreProfile(route.newDocument);
});

document.addEventListener('toggle', event => {
  if (!(event.target instanceof HTMLDetailsElement) || !event.target.matches(selector)) return;
  // 收起长介绍后，只把已经移到固定导航背后的按钮带回可见区。
  if (!event.target.open && event.target.id === 'profile-bio') {
    const summary = event.target.querySelector('summary');
    const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 0;
    if (summary && summary.getBoundingClientRect().top < headerBottom) {
      summary.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  const expanded = Array.from(document.querySelectorAll<HTMLDetailsElement>(selector))
    .filter(block => block.open).map(block => block.id);
  if (JSON.stringify(expanded) === JSON.stringify(history.state?.profileExpanded)) return;
  history.replaceState({ ...history.state, profileExpanded: expanded }, '');
}, true);
restoreProfile(document);
