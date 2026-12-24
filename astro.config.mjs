import { readFileSync } from 'node:fs';
import { contentSources } from './src/lib/content-sources.ts';
import { defineConfig } from 'astro/config';
import { contentCheck } from './src/integrations/content-check.mjs';
import { articleMarkdown } from './src/integrations/article-markdown.mjs';
import { mathAssets } from './src/integrations/math-assets.mjs';
import { attachments } from './src/integrations/attachments.mjs';

// Astro 首次查新会写入受监听的 .astro/settings.json，可能在预览已就绪后重启服务。
// 仅为本项目进程设置默认值，保留使用者显式配置。依赖更新与本机试读分开。
process.env.ASTRO_DISABLE_UPDATE_CHECK ??= 'true';

const projectPath = (process.env.SITE_BASE ?? '/').trim().replace(/^\/+|\/+$/g, '');

// 同名条目可并存。缓存随栏目来源隔离，切换时不复用另一套图片、正文或附件清单。
const selection = readFileSync(new URL('./content/settings/sources.md', import.meta.url), 'utf8');
const sources = contentSources(selection, process.env.SITE_CONTENT);
const variant = [sources.home, sources.work, sources.blog].join('-');

export default defineConfig({
  cacheDir: './node_modules/.astro/' + variant,
  vite: { define: { __CONTENT_SOURCES__: JSON.stringify(sources) } },
  base: projectPath ? `/${projectPath}` : '/',
  output: 'static',
  image: { service: { entrypoint: './src/integrations/world-images.mjs' } },
  integrations: [contentCheck(sources), attachments(), mathAssets(), {
    name: 'share-routes',
    hooks: {
      'astro:config:setup'({ command, config, injectRoute }) {
        const dev = command === 'dev';
        injectRoute({
          pattern: '/share/cards/[id].jpg',
          entrypoint: dev ? './src/endpoints/share-card.ts' : './src/endpoints/static-cards.ts',
          prerender: !dev,
        });
        const local = !config.server.host || ['localhost', '127.0.0.1', '::1'].includes(config.server.host);
        if (dev && local) injectRoute({ pattern: '/share-preview/', entrypoint: './src/preview/SharePreview.astro', prerender: false });
      },
    },
  }],
  trailingSlash: 'always',
  markdown: {
    processor: articleMarkdown(),
    shikiConfig: { theme: 'github-dark' },
  },
});
