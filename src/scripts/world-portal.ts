/** 主画只负责输入反馈。路由、预取、改选、收拢和转动仍由原有流程负责。 */
let ignition: Animation | undefined;

/** 主画位于阅读区后方。窄屏反向 Tab 时使可能被正文遮住的焦点回到可见位置。 */
document.addEventListener('focusin', ({ target }) => {
  if (!(target instanceof Element) || !target.matches('.world-portal:focus-visible')) return;
  const copy = document.querySelector('.page-content');
  if (!copy) return;
  const text = copy.getBoundingClientRect();
  const circle = target.getBoundingClientRect();
  if (text.right > circle.left && text.top < circle.bottom) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
});

/** 与目标资源并行准备。点导航栏时不触发，也不延长原转场。 */
export function ignitePortal(source: Element | undefined) {
  if (!source?.matches('.world-portal')) return;
  const pulse = source.querySelector('.portal-pulse');
  if (!pulse) return;
  source.setAttribute('data-igniting', '');
  ignition = pulse.animate([
    { opacity: .18, transform: 'scale(.62)' },
    { opacity: 1, transform: 'scale(.94)', offset: .38 },
    { opacity: 0, transform: 'scale(1.24)' },
  ], { duration: 205, easing: 'ease-out' });
  return ignition.finished.catch(() => {});
}

/** 改选、撤销和离开页面时立即撤掉确认态。 */
export function resetPortal() {
  ignition?.cancel();
  ignition = undefined;
  document.querySelector('[data-igniting]')?.removeAttribute('data-igniting');
}

/** 指针仍在上次点击处时，新圆先停稳。只监听首次移动，点击和键盘始终可用。 */
export function restOnArrival(incoming: Document) {
  const portal = incoming.querySelector<HTMLElement>('.world-portal');
  if (!portal) return;
  portal.dataset.resting = '';
  portal.addEventListener('pointermove', () => { delete portal.dataset.resting; }, { once: true });
}
