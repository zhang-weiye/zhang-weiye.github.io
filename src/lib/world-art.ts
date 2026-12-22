/** 只在 Astro 渲染入口时生成图片地址。六份原件保留原始像素大小和透明通道。 */
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import nature from '../assets/artwork/nature-normalized.webp';
import natureTexture from '../assets/artwork/nature-texture.png';
import technology from '../assets/artwork/technology-normalized.webp';
import technologyTexture from '../assets/artwork/technology-texture.png';
import magic from '../assets/artwork/magic-normalized.webp';
import magicTexture from '../assets/artwork/magic-texture.png';
import { site, type World } from './site';
import { sitePath } from './paths';

const originals = {
  nature: [nature, natureTexture],
  technology: [technology, technologyTexture],
  magic: [magic, magicTexture],
} as const satisfies Record<World, readonly [ImageMetadata, ImageMetadata]>;

/** 与导航预取共享的地址表。每组依次为主画、底纹和左饰。 */
export type WorldArt = Record<World, readonly [painting: string, texture: string, ornament: string]>;

/**
 * 每次渲染都向 Astro 登记所需衍生图，由构建器去重并补齐部署前缀。
 * 保留原图尺寸以沿用主环标定。底纹同时用于光影遮罩，两个图层必须用同一地址。
 */
export async function getWorldArt(): Promise<WorldArt> {
  const entries = await Promise.all(site.navigation.map(async ({ world }) => {
    const [painting, texture] = originals[world];
    const [art, pigment] = await Promise.all([
      getImage({ src: painting, format: 'webp', quality: 93 }),
      getImage({ src: texture, format: 'webp', quality: 84 }),
    ]);
    const ornament = sitePath(`assets/${world}-left-ornament.svg`);
    return [world, [art.src, pigment.src, ornament]] as const;
  }));
  return Object.fromEntries(entries) as WorldArt;
}
