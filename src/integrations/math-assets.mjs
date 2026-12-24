/** 开发和发布共用同一份本地 KaTeX 样式表。浏览器只请求公式实际用到的字体。 */
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 通过锁定的依赖定位资源。仅保留 WOFF2，开发服务不能根据请求路径任意读文件。 */
function mathFiles() {
  const require = createRequire(import.meta.url);
  const source = require.resolve('katex/dist/katex.min.css');
  const css = readFileSync(source, 'utf8').replace(/,\s*url\([^)]+\.(?:woff|ttf)\)\s*format\([^)]+\)/g, '');
  const files = new Map([
    ['katex.css', { type: 'text/css; charset=utf-8', data: Buffer.from(css) }],
    ['LICENSE.txt', { type: 'text/plain; charset=utf-8', data: readFileSync(require.resolve('katex/LICENSE')) }],
  ]);
  for (const [, name] of css.matchAll(/url\(([^)]+)\)/g)) {
    if (!/^fonts\/KaTeX_[\w-]+\.woff2$/.test(name)) throw new Error('请检查 KaTeX 字体路径：' + name);
    files.set(name, { type: 'font/woff2', data: readFileSync(join(dirname(source), name)) });
  }
  return files;
}

/** 根据实际生成的页面判断是否发布资源，缓存命中、未发布草稿等情况不依赖本次解析次数。 */
function usesMath(assets, href) {
  for (const files of assets.values()) {
    for (const file of files) {
      if (!file.pathname.endsWith('.html')) continue;
      const html = readFileSync(file, 'utf8');
      for (const [, url] of html.matchAll(/<link\b[^>]*?\shref=["']([^"']+)["']/gi)) {
        if (url === href) return true;
      }
    }
  }
  return false;
}

/**
 * 静态资源一律相对于 Astro 传入的构建目录写入，兼容预发布检查的临时目录。
 * @returns {import('astro').AstroIntegration}
 */
export function mathAssets() {
  let prefix;
  return {
    name: 'three-worlds-math-assets',
    hooks: {
      'astro:config:done'({ config }) {
        prefix = config.base.replace(/\/$/, '') + '/assets/tex/';
      },
      'astro:server:setup'({ server }) {
        let files;
        server.middlewares.use((req, res, next) => {
          // Vite 已从 req.url 去掉部署前缀，originalUrl 保留读者请求的完整路径。
          const url = req.originalUrl ?? req.url;
          if (!url?.startsWith(prefix) || !['GET', 'HEAD'].includes(req.method)) return next();
          const name = url.slice(prefix.length).split('?')[0];
          const entry = (files ??= mathFiles()).get(name);
          if (!entry) return next();
          res.setHeader('Content-Type', entry.type);
          res.setHeader('Content-Length', entry.data.length);
          res.end(req.method === 'HEAD' ? undefined : entry.data);
        });
      },
      'astro:build:done'({ dir, assets }) {
        if (!usesMath(assets, prefix + 'katex.css')) return;
        const parent = join(fileURLToPath(dir), 'assets');
        const tex = join(parent, 'tex');
        mkdirSync(parent, { recursive: true });
        if (!lstatSync(parent).isDirectory() || lstatSync(tex, { throwIfNoEntry: false })) {
          throw new Error('公式资源需要独立的 assets/tex/ 目录，请检查 public/assets/ 下的同名文件或符号链接。');
        }
        mkdirSync(join(tex, 'fonts'), { recursive: true });
        for (const [name, { data }] of mathFiles()) writeFileSync(join(tex, name), data);
      },
    },
  };
}
