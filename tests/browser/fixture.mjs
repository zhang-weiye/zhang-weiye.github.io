/** 用真实构建和固定测试资料创建一次性站点。全程不读取作者的内容、草稿、照片和浏览器状态。 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { once } from 'node:events';
import { project } from '../project.mjs';

const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.csv': 'text/csv; charset=utf-8',
};

/** 只允许读取本次测试产物。给静态资源设置缓存，以复现翻页时的资源复用。 */
export async function serve(folder, { cachePages = false } = {}) {
  const server = createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const file = resolve(folder, '.' + path, path.endsWith('/') ? 'index.html' : '');
      if (!file.startsWith(folder + sep)) throw new Error('超出预览目录');
      const bytes = await readFile(file);
      const ext = extname(file);
      response.writeHead(200, {
        'Content-Type': types[ext] ?? 'application/octet-stream',
        'Content-Length': bytes.length,
        'Cache-Control': ext === '.html' && !cachePages ? 'no-cache' : 'public, max-age=600',
      });
      response.end(bytes);
    } catch {
      response.writeHead(404).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

/** 临时站点统一使用根路径。部署前缀由其他构建测试单独覆盖。 */
export async function fixture() {
  let cleanup;
  const cwd = project({ after(fn) { cleanup = fn; } });
  const source = join(import.meta.dirname, '../fixtures');
  const write = (path, value) => {
    const file = join(cwd, 'content', path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, value);
  };
  try {
    write('about/index.md', '---\ntitle: Reading Lab\nsample: false\nportrait: ./figures/portrait.png\nportraitAlt: Four coloured edges\nrole: Research fellow · Language Lab\ncontacts:\n  email: writer@example.org\n  github: example\n  kaggle: example\n  scholar: example\n---\nI study retrieval and ranking.\n\n---\n\nMore about this experiment.');
    write('about/figures/portrait.png', readFileSync(join(source, 'browser/portrait.png')));
    write('about/sections/interests/index.md', '---\ntitle: Interests\nplacement: page\ndraft: false\n---\nFilm and football.');
    for (const section of ['blog', 'research']) {
      const list = section === 'blog' ? 'blog' : 'work';
      const settings = 'settings/' + list + '.md';
      write(settings, readFileSync(join(cwd, 'content', settings), 'utf8').replace('pageSize: 12', 'pageSize: 6'));
      const path = section + '/near-duplicates';
      const sample = join(source, 'reading/near-duplicates');
      cpSync(sample, join(cwd, 'content', path), { recursive: true });
      write(path + '/index.md', readFileSync(join(sample, 'index.md'), 'utf8').replace('draft: true', 'draft: false'));
      write(section + '/short/index.md', '---\ntitle: Short note\ndate: "2026-10-01"\ndescription: A short note.\ndraft: false\n---\nA short article with no interactive blocks.');
      const links = section === 'blog' ? '' : [
        'links:', '  - url: https://github.com/example/project', '  - url: https://huggingface.co/example/project',
        '  - url: https://arxiv.org/abs/1234.12345', '  - url: https://www.kaggle.com/datasets/example/project', '',
      ].join('\n');
      write(section + '/controls/index.md', '---\ntitle: Retrieval under uncertainty with a small collection of multilingual documents\ndate: "2026-09-01"\ndescription: How do search results change when two answers share the same words?\ndraft: false\n' + links + '---\nDetails.');
      // 足够长的第二页才能区分定位到列表顶端、原卡片和前一个分页。
      for (let n = 1; n <= 8; n++) {
        write(section + '/example-' + n + '/index.md', '---\ntitle: Experiment ' + n + '\ndate: "2026-08-01"\ndraft: false\ndescription: Measuring the effect of document order on search and retrieval.\n---\nNotes.');
      }
      const tail = section + '/tail';
      cpSync(sample, join(cwd, 'content', tail), { recursive: true });
      write(tail + '/index.md', readFileSync(join(sample, 'index.md'), 'utf8')
        .replace(/^title: .+$/m, 'title: Tail article').replace(/^date: .+$/m, 'date: "2026-01-01"').replace('draft: true', 'draft: false'));
    }
    execFileSync(process.execPath, ['scripts/build.mjs'], {
      cwd, env: { ...process.env, LOCAL_DRAFT_PREVIEW: '', SITE_BASE: '', SITE_CONTENT: 'real', ASTRO_TELEMETRY_DISABLED: '1' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    const server = await serve(join(cwd, 'dist'));
    return {
      baseURL: 'http://127.0.0.1:' + server.address().port,
      async close() {
        const closed = once(server, 'close');
        server.close();
        server.closeAllConnections();
        await closed;
        cleanup();
      },
    };
  } catch (error) {
    cleanup();
    throw error;
  }
}
