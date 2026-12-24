import foliageUrl from '../assets/portrait/sunlit-foliage.webp?url';
import frameUrl from '../assets/portrait/canopy-ring.svg?url&no-inline';

type Hint = { srcset: string; sizes: string; framed: boolean };

/** 仅在实际选中 Home 时启动。由浏览器按当前像素密度选择一张缩略图。 */
export function startPortrait() {
  const data = document.querySelector<HTMLElement>('.hero-scene')?.dataset.homeThumbnail;
  if (!data) return;
  const hint: Hint = JSON.parse(data);
  if (!hint.srcset) return;
  const image = new Image();
  image.sizes = hint.sizes;
  image.srcset = hint.srcset;
  return { hint, ready: decodePortrait(image, hint.framed) };
}

async function decodePortrait(thumbnail: HTMLImageElement, framed: boolean) {
  const accent = new Image();
  accent.src = framed ? frameUrl : foliageUrl;
  await Promise.allSettled([thumbnail.decode(), accent.decode()]);
}

/** 以新文档为准。部署期间图片或相框改变时重新选图，不让旧提示代替新内容。 */
export async function preparePortrait(incoming: Document, early?: ReturnType<typeof startPortrait>) {
  const link = incoming.querySelector('.profile-portrait');
  const source = link?.querySelector<HTMLImageElement>('.portrait-window img');
  if (!link || !source) return;
  const framed = link.hasAttribute('data-framed');
  if (early && early.hint.srcset === source.srcset && early.hint.sizes === source.sizes &&
      early.hint.framed === framed) return early.ready;
  return decodePortrait(document.importNode(source, false), framed);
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
