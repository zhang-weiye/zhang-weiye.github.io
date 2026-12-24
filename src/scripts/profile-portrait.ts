import foliageUrl from '../assets/portrait/sunlit-foliage.webp?url';
import frameUrl from '../assets/portrait/canopy-ring.svg?url&no-inline';

/**
 * 目标文档尚未挂载，借当前窗口按原有 sizes 和 srcset 选取并解码缩略图。
 * 同时准备对应的边饰。单张图片失败仍可进入首页，原图留到读者打开弹窗。
 */
export async function preparePortrait(incoming: Document) {
  const link = incoming.querySelector('.profile-portrait');
  const source = link?.querySelector<HTMLImageElement>('.portrait-window img');
  if (!link || !source) return;
  const thumbnail = document.importNode(source, false);
  const accent = new Image();
  accent.src = link.hasAttribute('data-framed') ? frameUrl : foliageUrl;
  await Promise.allSettled([thumbnail.decode(), accent.decode()]);
}

/**
 * 三个入口共用一次事件委托，换入首页的缩略图也能打开完整照片。
 * 原图只在首次打开时请求。无脚本、修饰键点击或缺少原生弹窗支持时保留普通图片链接。
 */
document.addEventListener('click', event => {
  if (!(event.target instanceof Element) || event.defaultPrevented) return;
  if (event.target.matches('dialog.portrait-viewer') && event.target instanceof HTMLDialogElement) {
    event.target.close();
    return;
  }
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest<HTMLAnchorElement>('a.profile-portrait');
  if (!link) return;
  const viewer = document.querySelector<HTMLDialogElement>('dialog.portrait-viewer');
  if (!viewer?.showModal || viewer.open) return;
  event.preventDefault();
  if (!viewer.querySelector('img')) {
    const picture = new Image();
    picture.alt = link.querySelector('img')?.alt ?? '';
    picture.src = link.href;
    viewer.append(picture);
  }
  viewer.showModal();
});
