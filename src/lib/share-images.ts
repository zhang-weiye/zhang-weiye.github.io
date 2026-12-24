/** 分享图只在开发服务或静态构建中生成。浏览器直接读取横图，无须加载裁切脚本。 */
import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import sharp from 'sharp';
import { parse } from 'yaml';
import { sitePath } from './paths';
import type { ShareOverride } from './share-settings';

type Artwork = { id: string; bytes: Buffer };
type Picture = { imagePath: string; imageAlt: string; imageNote: string };
type Portrait = { folder: string; alt?: string; demo: boolean };

/** 先按 EXIF 方向摆正，再让焦点尽量靠近画幅中心。边缘不补色、不拉伸。 */
async function landscape(file: string, x: number, y: number): Promise<Artwork> {
  const input = sharp(await readFile(file), { limitInputPixels: 64000000 });
  const meta = await input.metadata();
  if (!['jpeg', 'png', 'webp'].includes(meta.format)) throw new Error('Unsupported format');
  const { width, height } = meta.autoOrient;
  const scale = Math.min(width / 1200, height / 630);
  const w = Math.max(1, Math.round(1200 * scale));
  const h = Math.max(1, Math.round(630 * scale));
  const start = (size: number, crop: number, focus: number) =>
    Math.max(0, Math.min(size - crop, Math.round(size * focus / 100 - crop / 2)));
  const bytes = await input.autoOrient().extract({
    left: start(width, w, x), top: start(height, h, y), width: w, height: h,
  }).resize(1200, 630, { fit: 'fill' }).flatten({ background: '#101a1e' })
    .jpeg({ quality: 87, mozjpeg: true }).toBuffer();
  return { id: createHash('sha256').update(bytes).digest('hex').slice(0, 24), bytes };
}

// 开发时按文件版本复用横图，限制缓存大小。替换同名原图后刷新即可查看新版。
const recent = new Map<string, Promise<Artwork>>();
async function render(folder: string, relative: string, x: number, y: number) {
  const root = await realpath(process.cwd());
  const file = resolve(root, folder, relative);
  if (!file.startsWith(resolve(root, folder, 'figures') + sep) ||
      (await realpath(file)).normalize() !== file.normalize()) throw new Error('Invalid image path');
  const info = await stat(file);
  if (!info.isFile()) throw new Error('Expected a file');
  const key = JSON.stringify([file, info.size, info.mtimeMs, info.ctimeMs, x, y]);
  if (!recent.has(key)) {
    if (recent.size >= 32) recent.delete(recent.keys().next().value!);
    recent.set(key, landscape(file, x, y));
  }
  return recent.get(key)!;
}

/** 每份清单只登记这次确实选中的图。切换内容来源或撤下条目后，旧图不会复用到输出目录。 */
export function shareImages(portrait: Portrait | undefined, fallbackAlt: string) {
  const cards = new Map<string, Buffer>();
  const requests = new Map<string, Promise<Picture>>();
  const fallback = (imageNote: string): Picture => ({
    imagePath: sitePath('share/universe.jpg'), imageAlt: fallbackAlt, imageNote,
  });
  async function resolvePicture(options: ShareOverride, folder: string, allowDemo: boolean): Promise<Picture> {
    const { image, imageAlt, focusX = 50, focusY = 50 } = options;
    if (!image || image === 'default') {
      return { ...fallback('三界主画 · 默认封面'), imageAlt: imageAlt ?? fallbackAlt };
    }
    try {
      let source = image;
      let alt = imageAlt;
      if (image === 'portrait') {
        if (!portrait) return fallback('当前 Home 没有照片，已使用三界主画');
        if (!allowDemo && portrait.demo) return fallback('正式页面不引用演示照片，已使用三界主画');
        folder = portrait.folder;
        // Astro 将 portrait 转换为元数据。只从已选中的简介取回原始相对路径。
        const raw = await readFile(resolve(folder, 'index.md'), 'utf8');
        const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---/.exec(raw);
        source = parse(header![1], { maxAliasCount: 0 }).portrait;
        if (!/^\.\/figures\/[^/\\?#]+\.(?:png|webp|jpe?g)$/i.test(source)) throw new Error('Invalid portrait');
        alt ??= portrait.alt;
      }
      const { id, bytes } = await render(folder, source, focusX, focusY);
      cards.set(id, bytes);
      const label = image === 'portrait' ? '当前 Home 照片' : folder + '/' + image.slice(2);
      return {
        imagePath: sitePath('share/cards/' + id + '.jpg'), imageAlt: alt ?? '',
        imageNote: label + ' · 焦点 ' + focusX + '% / ' + focusY + '%' + (alt ? '' : ' · 建议补充 imageAlt'),
      };
    } catch {
      return fallback('分享图缺失或无法读取，已使用三界主画');
    }
  }
  function picture(options: ShareOverride, folder: string, allowDemo: boolean) {
    const { image, imageAlt, focusX, focusY } = options;
    const key = JSON.stringify([folder, image, imageAlt, focusX, focusY, allowDemo]);
    if (!requests.has(key)) requests.set(key, resolvePicture(options, folder, allowDemo));
    return requests.get(key)!;
  }
  return { cards, picture };
}
