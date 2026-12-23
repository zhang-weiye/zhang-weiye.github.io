/** 首页的成果与经历共用一条阅读基准线。鼠标位置不参与选行。 */
let dispose: (() => void) | undefined;

type RecordPoint = { row: HTMLElement; center: number; marker?: string };

/** 在按文档顺序排列的记录中二分查找，分界点为相邻两行中心的中点。 */
function nearest(points: RecordPoint[], target: number) {
  let lo = 0, hi = points.length - 1;
  while (lo < hi) {
    const middle = Math.floor((lo + hi) / 2);
    if (target < (points[middle].center + points[middle + 1].center) / 2) hi = middle;
    else lo = middle + 1;
  }
  return points[lo];
}

/** 绑定当前首页。排版变化才测量坐标，滚动时每帧至多更新一次。 */
function attachRecords() {
  dispose?.();
  const profile = document.querySelector<HTMLElement>('.profile');
  if (!profile) return;
  const rows = Array.from(profile.querySelectorAll<HTMLElement>('.profile-records > .profile-record'));
  if (!rows.length) return;
  const controller = new AbortController();
  const { signal } = controller;
  const points: RecordPoint[] = rows.map(row => ({ row, center: 0 }));
  let active: RecordPoint | undefined;
  let frame = 0, dirty = true;
  let start = 0, exit = 0, baseline = 0, tail = 0, tailLength = 1, remaining = 0;

  function measure(y: number) {
    const height = innerHeight;
    const finish = Math.max(0, document.documentElement.scrollHeight - height);
    let list: HTMLElement | null = null;
    let markerOrigin: number | undefined;
    for (const point of points) {
      const row = point.row;
      if (list !== row.parentElement) {
        list = row.parentElement;
        // 只有简表用共享的叶形光标。时间轴的叶片随各自行着色。
        markerOrigin = list?.closest('[data-display="list"]') ? list.getBoundingClientRect().top : undefined;
      }
      const box = row.getBoundingClientRect();
      const middle = box.top + box.height / 2;
      point.center = y + middle;
      if (markerOrigin !== undefined) point.marker = (middle - markerOrigin) + 'px';
    }
    baseline = height * .58;
    const last = points[points.length - 1].center;
    start = Math.min(finish, Math.max(0, points[0].center - height * .76));
    exit = last - (document.querySelector('.site-header')?.clientHeight ?? 0);
    // 临近页末，把滚不到基准线的几行分配给剩余的滚动距离。
    remaining = Math.max(0, last - finish - baseline);
    tail = Math.max(start, finish - height * .65);
    tailLength = Math.max(1, finish - tail);
  }

  function update() {
    frame = 0;
    const y = scrollY;
    const reflow = dirty;
    if (reflow) {
      dirty = false;
      measure(y);
    }
    let next: RecordPoint | undefined;
    if (y >= start && y <= exit) {
      const progress = Math.max(0, Math.min(1, (y - tail) / tailLength));
      next = nearest(points, y + baseline + remaining * progress);
    }
    if (next === active && !reflow) return;
    if (next?.marker) next.row.parentElement?.style.setProperty('--record-y', next.marker);
    if (next === active) return;
    if (active) delete active.row.dataset.lit;
    if (next) next.row.dataset.lit = 'true';
    active = next;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function invalidate() {
    dirty = true;
    schedule();
  }

  window.addEventListener('scroll', schedule, { signal, passive: true });
  window.addEventListener('resize', invalidate, { signal });
  const observer = new ResizeObserver(invalidate);
  observer.observe(profile);
  observer.observe(document.body);
  dispose = () => {
    controller.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    if (active) delete active.row.dataset.lit;
    dispose = undefined;
  };
}

document.addEventListener('astro:page-load', attachRecords);
document.addEventListener('astro:before-swap', () => dispose?.());
