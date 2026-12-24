/** 运行 node scripts/branding.mjs，使用本站原画和 favicon.svg 重新生成两份静态资源。 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const assets = join(import.meta.dirname, '..', 'src/assets/artwork');
const output = join(import.meta.dirname, '..', 'public');
const worlds = [
  { name: 'nature', x: 238, y: 384, radius: 164, tone: '#173529', alpha: .21 },
  { name: 'technology', x: 600, y: 315, radius: 177, tone: '#0c2840', alpha: .21 },
  { name: 'magic', x: 962, y: 246, radius: 164, tone: '#38191f', alpha: .17 },
];

/** 三组底光之间留出深色过渡，颜色随对应画作一起定位。 */
function backdrop() {
  const lights = worlds.map(({ name, tone, x, y, radius }) => `
    <radialGradient id="${name}">
      <stop stop-color="${tone}"/>
      <stop offset=".58" stop-color="${tone}" stop-opacity=".62"/>
      <stop offset="1" stop-color="${tone}" stop-opacity="0"/>
    </radialGradient>
    <circle cx="${x}" cy="${y}" r="${radius * 2.12}" fill="url(#${name})"/>`);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <rect width="1200" height="630" fill="#070b10"/>${lights.join('')}</svg>`);
}

/** 以 1344 画布内半径 520 的实绘主环定位。只缩放主画，不裁切或改色。 */
async function painting({ name, x, y, radius }) {
  const size = Math.round(1344 * radius / 520);
  const input = await sharp(join(assets, name + '-normalized.webp')).resize(size).png().toBuffer();
  return { input, left: Math.round(x - size / 2), top: Math.round(y - size / 2) };
}

/** 原纹理的绘制区域偏右。先铺三幅淡化的底纹，再叠主环，避免相邻笔触盖住主画。 */
async function texture({ name, x, y, alpha }) {
  const input = await sharp(join(assets, name + '-texture.png')).resize(816).ensureAlpha()
    .linear([1, 1, 1, alpha], [0, 0, 0, 0]).png().toBuffer();
  return { input, left: x - 547, top: y - 283 };
}

/** ICO 目录中的每个尺寸各用一张独立的透明 PNG，避免浏览器从单一大图反复采样。 */
async function favicon() {
  const sizes = [16, 32, 48, 64];
  const images = await Promise.all(sizes.map(size =>
    sharp(join(output, 'favicon.svg'), { density: 288 }).resize(size).png().toBuffer()));
  const header = Buffer.alloc(6 + sizes.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  for (const [index, image] of images.entries()) {
    const pos = 6 + index * 16;
    header[pos] = header[pos + 1] = sizes[index];
    header.writeUInt16LE(1, pos + 4);
    header.writeUInt16LE(32, pos + 6);
    header.writeUInt32LE(image.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += image.length;
  }
  return Buffer.concat([header, ...images]);
}

const layers = await Promise.all([...worlds.map(texture), ...worlds.map(painting)]);
await mkdir(join(output, 'share'), { recursive: true });
await sharp(backdrop()).composite(layers)
  .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
  .toFile(join(output, 'share', 'universe.jpg'));
await writeFile(join(output, 'favicon.ico'), await favicon());
