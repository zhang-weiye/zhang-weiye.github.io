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
 * 960 像素主画中的实绘直径约 742 像素。按静止和转场两者较大值留量，
 * 例如 900px 高的桌面按 (900 - 80) × .9 得到 738px，1× 可用轻量档。
 * 同时考虑设备像素比。无法判定时使用 1344 像素主画。
 */
export const compactMedia = [
  '(max-resolution: 1dppx) and (max-height: 900px)',
  '(max-resolution: 1dppx) and (max-width: 1080px)',
  '(max-resolution: 1.25dppx) and (max-width: 860px)',
  '(max-resolution: 1.5dppx) and (max-width: 660px)',
  '(max-resolution: 2dppx) and (max-width: 490px)',
  '(max-resolution: 3dppx) and (max-width: 330px)',
].join(', ');

/**
 * 每次渲染都向 Astro 登记所需衍生图，由构建器去重并补齐部署前缀。
 * 主画只等比缩放，沿用同一主环标定。底纹和光影遮罩共用同一地址。
 */
export async function getWorldArt() {
  const entries = await Promise.all(site.navigation.map(async ({ world }) => {
    const [painting, texture] = originals[world];
    const [art, compact, pigment] = await Promise.all([
      getImage({ src: painting, format: 'webp', quality: 93 }),
      getImage({ src: painting, width: 960, format: 'webp', quality: 93 }),
      getImage({ src: texture, format: 'webp', quality: 84, textureAlpha: 70 }),
    ]);
    const ornament = sitePath(`assets/${world}-left-ornament.svg`);
    return { world, layers: [art.src, pigment.src, ornament] as const, small: compact.src };
  }));
  return {
    full: Object.fromEntries(entries.map(e => [e.world, e.layers])) as WorldArt,
    compact: Object.fromEntries(entries.map(e => [e.world, e.small])) as Record<World, string>,
  };
}
