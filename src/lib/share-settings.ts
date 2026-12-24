/** 设置与单篇只接受本地素材，路径相对于声明图片的那一份 Markdown。 */
import { z } from 'astro/zod';

const text = z.string().trim().min(1);
const focus = z.number().int().min(0).max(100).optional();
export const shareFile = /^[^./\\?#%\p{Cc}][^/\\?#%\p{Cc}]*\.(?:jpe?g|png|webp)$/iu;
const image = text.refine(value => value === 'default' || value === 'portrait' ||
  (value.startsWith('./figures/') && shareFile.test(value.slice(10))),
  '图片请填 default、portrait 或当前目录下的 ./figures/cover.jpg。');
export const shareOverride = z.strictObject({
  title: text.optional(), description: text.optional(), image: image.optional(),
  imageAlt: text.optional(), focusX: focus, focusY: focus, index: z.boolean().optional(),
});
export type ShareOverride = z.output<typeof shareOverride>;

const origin = text.refine(value => {
  if (!/^https:\/\/[^/\\?#@\s]+\/?$/i.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return !!url.hostname && !url.username && !url.password && !url.port &&
    !/^(?:localhost|.*\.localhost|127\..*|0\.0\.0\.0|\[::1\])$/i.test(url.hostname);
}, '请只填 HTTPS 域名，例如 https://zhang-weiye.github.io，子路径由 SITE_BASE 指定。')
  .transform(value => new URL(value).origin);

export const shareSchema = shareOverride.extend({
  origin, title: text, description: text, index: z.boolean().default(true),
  fallbackAlt: text.default('An emerald eye, a blue reactor and a fiery magic circle.'),
  home: shareOverride.optional(), work: shareOverride.optional(), blog: shareOverride.optional(),
});
