import { getImage } from 'astro:assets';
import { getEntry } from 'astro:content';
import type { ImageMetadata } from 'astro';
import { homePage } from './site';

/** 首页标记与返回时的并行加载共用一套缩略图规则。小图不放大。 */
export function thumbnailOptions(photo: ImageMetadata) {
  return {
    src: photo,
    width: Math.min(432, photo.width),
    widths: [...new Set([240, 432, 576].map(w => Math.min(w, photo.width)))],
    sizes: '(max-width: 700px) 138px, (max-width: 1200px) 156px, 196px',
    format: 'webp' as const,
    quality: 89,
  };
}

/** 只给可切回 Home 的场景提供选图地址。隐藏简介或没有照片时不生成提示。 */
export async function portraitHint() {
  if (!homePage.blocks.includes('intro')) return;
  const intro = await getEntry('about', 'index');
  if (!intro?.data.portrait) return;
  const options = thumbnailOptions(intro.data.portrait);
  const image = await getImage(options);
  return { srcset: image.srcSet.attribute, sizes: options.sizes, framed: !!intro.data.portraitFrame };
}
