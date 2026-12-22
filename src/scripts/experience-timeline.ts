/**
 * 根据阅读位置高亮单个叶节。仅在内容尺寸变化时重算各段的中心，
 * 页面末端的滚动距离不够时，将剩余区间按各段真实高度映射到最后一项。
 */
let dispose: (() => void) | undefined;

function attachTimeline() {
  dispose?.();
  const list = document.querySelector<HTMLElement>('.experience-stem');
  if (!list?.children.length) return;
  const rows = Array.from(list.querySelectorAll<HTMLElement>('.profile-record'));
  const controller = new AbortController();
  const { signal } = controller;
  let centers: number[] = [];
  let start = 0, finish = 0, frame = 0, enterAt = 0, exitAt = 0;
  let active: HTMLElement | undefined;

  function light(row?: HTMLElement) {
    if (active === row) return;
    if (active) delete active.dataset.lit;
    if (row) row.dataset.lit = 'true';
    active = row;
  }

  function readPosition() {
    frame = 0;
    if (scrollY < enterAt || scrollY > exitAt) return light();
    const progress = Math.max(0, Math.min(1, (scrollY - start) / Math.max(1, finish - start)));
    const target = centers[0] + progress * (centers[centers.length - 1] - centers[0]);
    let lo = 0, hi = centers.length - 1;
    while (lo < hi) {
      const middle = Math.floor((lo + hi) / 2);
      if (target < (centers[middle] + centers[middle + 1]) / 2) hi = middle;
      else lo = middle + 1;
    }
    light(rows[lo]);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(readPosition);
  }

  function measure() {
    const y = scrollY;
    centers = rows.map(element => {
      const box = element.getBoundingClientRect();
      return box.top + y + box.height / 2;
    });
    enterAt = centers[0] - innerHeight;
    exitAt = centers[centers.length - 1] - (document.querySelector('.site-header')?.clientHeight ?? 0);
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    finish = Math.min(maxScroll, centers[centers.length - 1] - innerHeight * .56);
    start = Math.max(0, Math.min(finish - 1, centers[0] - innerHeight * .72));
    schedule();
  }

  list.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
    const row = event.target.closest<HTMLElement>('.profile-record');
    if (row) light(row);
  }, { signal });
  list.addEventListener('pointerleave', schedule, { signal });
  window.addEventListener('scroll', schedule, { signal, passive: true });
  window.addEventListener('resize', measure, { signal });
  const observer = new ResizeObserver(measure);
  observer.observe(list);
  observer.observe(document.body);
  measure();
  dispose = () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    dispose = undefined;
  };
}

document.addEventListener('astro:page-load', attachTimeline);
document.addEventListener('astro:before-swap', () => dispose?.());
