/** 仅首页启用。成果与经历共用一处阅读位置，指针所在行优先于自动跟随。 */
let dispose: (() => void) | undefined;

type RecordPoint = { row: HTMLElement; center: number; localY: number };

/** 找离阅读基准最近的一行。只在排版变化后才重算行坐标。 */
function nearest(points: RecordPoint[], target: number) {
  let lo = 0, hi = points.length - 1;
  while (lo < hi) {
    const middle = Math.floor((lo + hi) / 2);
    if (target < (points[middle].center + points[middle + 1].center) / 2) hi = middle;
    else lo = middle + 1;
  }
  return points[lo];
}

function attachRecords() {
  dispose?.();
  const profile = document.querySelector<HTMLElement>('.profile');
  if (!profile) return;
  const rows = Array.from(profile.querySelectorAll<HTMLElement>('.profile-records > .profile-record'));
  if (!rows.length) return;
  const controller = new AbortController();
  const { signal } = controller;
  const points = new Map<HTMLElement, RecordPoint>();
  let order: RecordPoint[] = [];
  let active: HTMLElement | undefined;
  let pointer: { x: number; y: number } | undefined;
  let pointingAtRow = false;
  let frame = 0, start = 0, finish = 0, exit = 0;

  function light(point?: RecordPoint) {
    const row = point?.row;
    if (row === active) return;
    if (active) delete active.dataset.lit;
    if (point && row) {
      row.parentElement?.style.setProperty('--record-y', point.localY + 'px');
      row.dataset.lit = 'true';
    }
    active = row;
  }

  function update() {
    frame = 0;
    // 滚轮移动文档时鼠标可保持静止，此时不能沿用上次 pointermove 的行号。
    const under = pointer && document.elementFromPoint(pointer.x, pointer.y)?.closest<HTMLElement>('.profile-record');
    pointingAtRow = !!under && points.has(under);
    if (under && pointingAtRow) return light(points.get(under));
    if (scrollY < start || scrollY > exit) return light();
    // 最后几行可能永远滚不到视口中心。靠近页末时，把余下的距离分给它们。
    const target = scrollY + innerHeight * .58;
    const last = order[order.length - 1].center;
    const remaining = Math.max(0, last - finish - innerHeight * .58);
    const tail = Math.max(start, finish - innerHeight * .65);
    const progress = Math.max(0, Math.min(1, (scrollY - tail) / Math.max(1, finish - tail)));
    light(nearest(order, target + remaining * progress));
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function measure() {
    const y = scrollY;
    order = rows.map(row => {
      const box = row.getBoundingClientRect();
      const point = { row, center: y + box.top + box.height / 2, localY: row.offsetTop + row.offsetHeight / 2 };
      points.set(row, point);
      return point;
    });
    finish = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    start = Math.min(finish, Math.max(0, order[0].center - innerHeight * .76));
    exit = order[order.length - 1].center - (document.querySelector('.site-header')?.clientHeight ?? 0);
    if (active) active.parentElement?.style.setProperty('--record-y', points.get(active)!.localY + 'px');
    schedule();
  }

  function clearPointer() {
    pointer = undefined;
    schedule();
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    pointer = { x: event.clientX, y: event.clientY };
    const row = event.target instanceof Element && event.target.closest<HTMLElement>('.profile-record');
    if (row && points.has(row)) {
      pointingAtRow = true;
      light(points.get(row));
    } else if (pointingAtRow) {
      pointingAtRow = false;
      schedule();
    }
  }, { signal, passive: true });
  document.documentElement.addEventListener('pointerleave', clearPointer, { signal });
  window.addEventListener('blur', clearPointer, { signal });
  window.addEventListener('scroll', schedule, { signal, passive: true });
  window.addEventListener('resize', measure, { signal });
  const observer = new ResizeObserver(measure);
  observer.observe(profile);
  observer.observe(document.body);
  measure();
  dispose = () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    dispose = undefined;
  };
}

document.addEventListener('astro:page-load', attachRecords);
document.addEventListener('astro:before-swap', () => dispose?.());
