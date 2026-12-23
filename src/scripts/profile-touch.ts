/** 没有悬停的设备上，非记录标题第一次进入视野时舒展一次。记录标题跟随当前行。页面离开立即清理。 */
const touchMotion = matchMedia('(hover: none) and (prefers-reduced-motion: no-preference)');
let observer: IntersectionObserver | undefined;
const active = new Map<HTMLElement, number>();

function clearGrowth() {
  observer?.disconnect();
  observer = undefined;
  for (const [element, timer] of active) {
    clearTimeout(timer);
    delete element.dataset.growing;
  }
  active.clear();
}

function watchGrowth() {
  clearGrowth();
  if (!touchMotion.matches || !('IntersectionObserver' in window)) return;
  const headings = document.querySelectorAll<HTMLElement>('.profile-signature, .profile-chapter:not([data-display]) > .chapter-heading');
  if (!headings.length) return;
  observer = new IntersectionObserver((entries, current) => {
    let delay = document.body.dataset.crossing ? 620 : 120;
    for (const entry of entries) {
      if (entry.intersectionRatio < .65 || !(entry.target instanceof HTMLElement)) continue;
      const target = entry.target;
      current.unobserve(target);
      const start = () => {
        if (!target.isConnected) { active.delete(target); return; }
        target.dataset.growing = '';
        active.set(target, window.setTimeout(() => {
          delete target.dataset.growing;
          active.delete(target);
        }, 1850));
      };
      active.set(target, window.setTimeout(start, delay));
      delay += 480;
    }
  }, { threshold: .65, rootMargin: '-72px 0px 0px' });
  headings.forEach(heading => observer?.observe(heading));
}

document.addEventListener('astro:page-load', watchGrowth);
document.addEventListener('astro:before-swap', clearGrowth);
touchMotion.addEventListener('change', watchGrowth);
