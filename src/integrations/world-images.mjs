/** 仅给显式标记的半透明场景底纹使用另一档 WebP 透明度编码。其他图片交回 Astro。 */
import { baseService } from 'astro/assets';
import sharp from 'astro/assets/services/sharp';

export default {
  ...sharp,
  // 改变透明度质量也必须改变输出文件名，避免复用旧构建缓存。
  propertiesToHash: [...baseService.propertiesToHash, 'textureAlpha'],
  async getURL(options, config, logger) {
    const url = await sharp.getURL(options, config, logger);
    return options.textureAlpha ? url + '&textureAlpha=' + options.textureAlpha : url;
  },
  async parseURL(url, config) {
    const transform = await sharp.parseURL(url, config);
    const alpha = Number(url.searchParams.get('textureAlpha'));
    if (transform && Number.isInteger(alpha) && alpha > 0 && alpha <= 100) transform.textureAlpha = alpha;
    return transform;
  },
  transform(input, options, config, logger) {
    if (options.format !== 'webp' || !options.textureAlpha) return sharp.transform(input, options, config, logger);
    const { service } = config;
    const webp = { ...service.config.webp, alphaQuality: options.textureAlpha };
    const texture = { ...service, config: { ...service.config, webp } };
    return sharp.transform(input, options, { ...config, service: texture }, logger);
  },
};
