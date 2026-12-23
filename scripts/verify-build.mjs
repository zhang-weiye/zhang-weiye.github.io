/**
 * npm run build 的收尾步骤。随字体附带许可，并检查静态产物中的本地资源。
 * 在部署之前报告缺失文件，支持在站点根目录或 SITE_BASE 子目录运行。
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, process.argv[2] ?? 'dist');
const prefix = (process.env.SITE_BASE ?? '').trim().replace(/^\/+|\/+$/g, '');
const base = new URL(prefix ? `/${prefix}/` : '/', 'https://site.invalid');
const errors = new Set();
const licenses = 'licenses/fonts';
mkdirSync(join(dist, licenses), { recursive: true });
for (const name of readdirSync(join(root, licenses))) {
  if (/^OFL-.*\.txt$/.test(name)) copyFileSync(join(root, licenses, name), join(dist, licenses, name));
}

/**
 * 解析相对地址并要求本地链接指向已生成的文件或带 index.html 的目录。
 * @param {string} ref 页面或样式表中的引用
 * @param {string} source 引用方在 dist 中的相对路径
 */
function checkReference(ref, source) {
  if (!ref || ref.startsWith('#') || ref.startsWith('data:')) return;
  try {
    const url = new URL(ref.replaceAll('&amp;', '&'), new URL(source, base));
    if (url.origin !== base.origin) return;
    if (!url.pathname.startsWith(base.pathname)) throw new Error('不在部署路径内');
    const path = resolve(dist, decodeURIComponent(url.pathname.slice(base.pathname.length)));
    if (path !== dist && !path.startsWith(dist + sep)) throw new Error('超出站点目录');
    if (!existsSync(path) || (statSync(path).isDirectory() && !existsSync(join(path, 'index.html')))) {
      throw new Error('目标文件不存在');
    }
  } catch (error) {
    errors.add(`${source} → ${ref}（${error.message}）`);
  }
}

for (const path of ['index.html', 'work/index.html', 'blog/index.html']) {
  if (!existsSync(join(dist, path))) errors.add(`缺少主入口 ${path}`);
}
let pages = 0;
for (const file of readdirSync(dist, { recursive: true })) {
  const rel = file.split(sep).join('/');
  if (!/\.(html|css)$/.test(rel)) continue;
  const data = readFileSync(join(dist, rel), 'utf8');
  if (rel.endsWith('.html')) {
    pages++;
    for (const [, ref] of data.matchAll(/<(?:a|link|script|img|source|video|audio)\b[^>]*?\s(?:href|src)=["']([^"']+)["']/gi)) {
      checkReference(ref, rel);
    }
  } else {
    // 内联 SVG 自身可以引用 url(#渐变)。先完整读取带引号的 CSS 地址，
    // 避免把 data: 里的局部渐变误报为丢失文件。
    const cssUrl = /url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)"']+))\s*\)/gi;
    for (const [, double, single, plain] of data.matchAll(cssUrl)) {
      checkReference((double ?? single ?? plain).trim(), rel);
    }
  }
}
if (errors.size) throw new Error([...errors].join('\n'));
console.log(`已检查 ${pages} 个页面及其站内链接、样式表和资源。`);
