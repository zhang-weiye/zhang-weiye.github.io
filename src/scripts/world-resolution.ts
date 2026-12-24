import type { World } from '../lib/site';
import type { WorldArt } from '../lib/world-art';

/**
 * 首屏和无脚本访问由 picture 选图。接管后只改常驻 img 的 src，避免 source
 * 覆盖转轴的中央换画。预热和点击共用返回的地址表，换档时释放旧解码缓存。
 */
export function selectWorldArt(board: HTMLElement, onChange: () => void): WorldArt {
  const full: WorldArt = JSON.parse(board.dataset.worldArt!);
  if (!board.dataset.worldCompact) return full;
  const compact: Record<World, string> = JSON.parse(board.dataset.worldCompact);
  const media = matchMedia(board.querySelector('source')!.media);
  const selected = { ...full };
  let small = false;

  // 改变窗口大小不打断正在准备或转动的主画。只在跨档且有行程时临时观察归位。
  const settled = new MutationObserver(select);
  function select() {
    const nav = document.querySelector('.site-nav');
    if (document.body.dataset.crossing || nav?.getAttribute('aria-busy') === 'true') {
      settled.observe(document.body, { attributeFilter: ['data-crossing'] });
      if (nav) settled.observe(nav, { attributeFilter: ['aria-busy'] });
      return;
    }
    settled.disconnect();
    if (small !== media.matches) {
      small = media.matches;
      for (const key of Object.keys(full) as World[]) {
        const [art, texture, rail] = full[key];
        selected[key] = [small ? compact[key] : art, texture, rail];
      }
      onChange();
    }
    const url = selected[board.dataset.paint as World][0];
    const art = board.querySelector('img')!;
    if (art.getAttribute('src') !== url) art.src = url;
    board.querySelector('source')?.remove();
  }
  select();
  media.addEventListener('change', select);
  // 减少动效和完整替换页面时，新的画板仍含首屏用的 source。
  document.addEventListener('astro:after-swap', () => {
    const current = document.querySelector<HTMLElement>('.hero-artboard');
    if (current && current !== board) {
      board = current;
      select();
    }
  });
  return selected;
}
