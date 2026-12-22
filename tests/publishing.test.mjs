/**
 * 在临时站点验证作者日常操作，包括改标题、上图、草稿、排序和详情链接。
 * 复用本地依赖，不修改真实 content 或 dist，也不把测试条目带到线上。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readdirSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');

/** 只拷贝构建所需源码。固定的测试内容与任何用户资料相互隔离。 */
function project(t) {
  const dir = mkdtempSync(join(tmpdir(), 'three-worlds-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const file of ['astro.config.mjs', 'package.json', 'tsconfig.json', 'src', 'public', 'licenses', 'scripts', 'templates']) {
    cpSync(join(root, file), join(dir, file), { recursive: true });
  }
  // Astro 的内置组件要在此站点根目录内编译。其余依赖只读复用，缓存彼此隔离。
  const modules = join(root, 'node_modules');
  mkdirSync(join(dir, 'node_modules'));
  for (const name of readdirSync(modules)) {
    if (name.startsWith('.')) continue;
    const src = join(modules, name), dest = join(dir, 'node_modules', name);
    if (name === 'astro') cpSync(src, dest, { recursive: true });
    else symlinkSync(src, dest, 'junction');
  }
  return dir;
}

test('Markdown 在子路径生成首页小节、研究项目、博客、图片、附件与独立详情，忽略草稿', (t) => {
  const cwd = project(t);
  const write = (path, text) => {
    const file = join(cwd, 'content', path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const read = (route) => readFileSync(join(cwd, 'dist', route, 'index.html'), 'utf8');
  const options = { cwd, env: { ...process.env, SITE_BASE: '/preview', ASTRO_TELEMETRY_DISABLED: '1' } };
  const build = () => {
    execFileSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build'], options);
    execFileSync(process.execPath, ['scripts/verify-build.mjs'], options);
  };
  write('about/index.md', '---\ntitle: Profile\n---\nAbout the author\n\n[CV](./files/cv.pdf)');
  write('about/files/cv.pdf', 'CV');
  write('about/sections/late/index.md', '---\ntitle: Later\norder: 20\n---\nSecond module\n\n[材料](./files/slides.pptx)');
  write('about/sections/late/files/slides.pptx', 'slides');
  write('about/sections/early/index.md', '---\ntitle: Earlier\norder: 1\n---\nFirst module');
  write('about/sections/highlights/index.md', '---\ntitle: Highlights\nplacement: card\nemblem: bloom\norder: 5\n---\nPinned work');
  write('about/sections/history/index.md', '---\ntitle: History\nplacement: card\nemblem: butterfly\norder: 7\n---\nPinned roles');
  write('about/sections/private/index.md', '---\ntitle: Secret\nplacement: card\ndraft: true\n---\nHidden card');
  for (const slug of ['auto-a', 'auto-b', 'auto-c']) {
    write(`research/${slug}/index.md`, `---\ntitle: ${slug}\nkind: Project\ndescription: Brief\n---\nProject`);
  }
  write('research/paper/index.md', '---\ntitle: A paper\nemblem: lens\nkind: Paper\ndescription: Brief\n---\nPaper content\n\n[论文](<./files/论文 2026.pdf#page=2>)');
  write('research/robot/index.md', '---\ntitle: Robot\nemblem: prism\nkind: Project\ndescription: Brief\n---\nRobot');
  write('research/paper/files/论文 2026.pdf', 'published paper');
  write('blog/older/index.md', '---\ntitle: Earlier post\nemblem: hourglass\ndate: "2025-01-01"\n---\nOld text');
  write('blog/newer/index.md', '---\ntitle: 新文章\ndate: "2026-12-21"\n---\n![Diagram](./figures/chart.png)\n\n[数据](./files/data.csv)\n\n<!-- [注释](./files/unused.zip) -->');
  write('blog/newer/files/data.csv', 'data');
  write('blog/newer/files/unused.zip', 'unpublished');
  write('blog/secret/index.md', '---\ntitle: Draft\ndate: "2026-01-01"\ndraft: true\n---\n[草稿](./files/private.pdf)');
  write('blog/secret/files/private.pdf', 'private');
  write('blog/newer/figures/chart.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
  for (const kind of ['blog', 'research', 'section']) {
    execFileSync(process.execPath, ['scripts/new-entry.mjs', kind, 'hidden-item'], options);
  }
  build();
  const home = read(''), blog = read('blog'), research = read('research');
  // 三个入口必须共享同一份带部署前缀的预取清单，且首屏的图源与预取一致。
  const manifest = (html) => JSON.parse(html.match(/data-world-art="([^"]+)"/)[1].replaceAll('&quot;', '"'));
  const sources = manifest(home);
  assert.deepEqual(manifest(research), sources);
  assert.deepEqual(manifest(blog), sources);
  // 主环按导航顺序循环，保留可供辅助技术和无脚本浏览器使用的真实链接。
  for (const [page, href, label] of [
    [home, '/preview/research/', 'Research'],
    [research, '/preview/blog/', 'Blog'],
    [blog, '/preview/', 'Home'],
  ]) {
    const portals = page.match(/<a\b[^>]*class="world-portal"[^>]*>/g) ?? [];
    assert.equal(portals.length, 1);
    assert.ok(portals[0].includes(`href="${href}"`));
    assert.ok(portals[0].includes(`aria-label="Next world: ${label}"`));
    assert.doesNotMatch(page, /portal-caption/);
    assert.match(page, /class="hero-texture-glow"/);
    assert.match(page, /class="hero-ambience"/);
    assert.match(page, /<h1 class="hero-title"><span>[^<]+<\/span><\/h1>/);
  }
  assert.doesNotMatch(read('research/paper') + read('blog/newer'), /class="world-portal"/);
  assert.match(read('research/paper'), /class="reading-back" href="\/preview\/research\/"/);
  assert.match(read('blog/newer'), /class="reading-back" href="\/preview\/blog\/"/);
  const pinned = [...home.matchAll(/class="home-card intro-copy" data-emblem="([^"]+)"/g)];
  assert.deepEqual(pinned.map(match => match[1]), ['branch', 'bloom', 'butterfly']);
  assert.ok(home.includes('Pinned work') && home.indexOf('Pinned work') < home.indexOf('Pinned roles'));
  assert.ok(home.indexOf('Pinned roles') < home.indexOf('First module'));
  assert.doesNotMatch(home, /Hidden card/);
  for (const [world, page] of [['nature', home], ['technology', research], ['magic', blog]]) {
    assert.equal(sources[world].length, 3);
    for (const url of sources[world]) {
      assert.ok(url.startsWith('/preview/'));
      assert.ok(page.includes(`src="${url}"`));
      assert.ok(existsSync(join(cwd, 'dist', url.slice('/preview/'.length))));
    }
    const [painting, texture] = sources[world];
    assert.ok(painting.endsWith('.webp') && texture.endsWith('.webp'));
    assert.equal((page.match(/class="hero-art"/g) ?? []).length, 1);
    assert.equal((page.match(/class="world-mark"/g) ?? []).length, 3);
    assert.equal((page.match(/class="site-nav-indicator"/g) ?? []).length, 1);
  }
  // 首页的介绍与多个小节会重复同一幅插画，局部引用须分别落到唯一的定义。
  const leaves = [...home.matchAll(/id="(art-[a-z0-9-]+-leaf)"/g)].map(match => match[1]);
  assert.equal(new Set(leaves).size, 3);
  assert.equal(leaves.length, 3);
  for (const leaf of leaves) assert.ok(home.includes(`href="#${leaf}"`));
  // 无日期的条目按目录名排列。前三项覆盖全部自动选择，末两项验证旧名称的映射。
  const researchArt = html => [...html.matchAll(/class="research-card" data-emblem="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(researchArt(research), ['satellite', 'arm', 'stack', 'satellite', 'arm']);
  assert.equal((research.match(/class="sat-dish"/g) ?? []).length, 2);
  assert.equal((research.match(/class="arm-wrist"/g) ?? []).length, 2);
  const partIds = [...research.matchAll(/id="(art-[^"]+)"/g)].map(match => match[1]);
  assert.ok(partIds.length > 0);
  assert.equal(new Set(partIds).size, partIds.length);
  for (const [, target] of research.matchAll(/(?:href="|url\()#(art-[\w-]+)/g)) assert.ok(partIds.includes(target));
  assert.match(blog, /class="relic-glass"/);
  assert.ok(home.includes('First module') && home.indexOf('First module') < home.indexOf('Second module'));
  assert.ok(blog.includes('新文章') && blog.indexOf('新文章') < blog.indexOf('Earlier post'));
  assert.match(blog, /href="\/preview\/blog\/newer\/"/);
  assert.match(research, /href="\/preview\/research\/paper\/"/);
  assert.match(blog, /class="blog-entry" data-emblem="hourglass"/);
  const autoEmblem = html => html.match(/class="blog-entry" data-emblem="(quill|hourglass|book)"/)?.[1];
  assert.ok(autoEmblem(blog));
  assert.match(read('research/paper'), /Paper content/);
  assert.match(read('blog/newer'), /<img\b[^>]*src="\/preview\/_astro\//);
  const downloads = join(cwd, 'dist/downloads');
  assert.match(home, /href="\/preview\/downloads\/about\/cv\.pdf"/);
  assert.match(home, /href="\/preview\/downloads\/about\/sections\/late\/slides\.pptx"/);
  assert.ok(read('research/paper').includes('/preview/downloads/research/paper/' + encodeURIComponent('论文 2026.pdf') + '#page=2'));
  assert.equal(readFileSync(join(downloads, 'research/paper/论文 2026.pdf'), 'utf8'), 'published paper');
  assert.ok(existsSync(join(downloads, 'blog/newer/data.csv')));
  assert.ok(!existsSync(join(downloads, 'blog/newer/unused.zip')));
  assert.ok(!existsSync(join(downloads, 'blog/secret/private.pdf')));
  assert.doesNotMatch(home + blog + research, /hidden-item/);
  for (const kind of ['blog', 'research']) assert.ok(!existsSync(join(cwd, 'dist', kind, 'hidden-item')));
  write('blog/newer/index.md', '---\ntitle: New title\ndate: "2026-12-21"\n---\nUpdated text');
  write('research/auto-a/index.md', '---\ntitle: Updated project\nkind: Project\ndescription: Brief\n---\nUpdated text');
  write('research/paper/index.md', '---\ntitle: Revised paper\nemblem: satellite\nkind: Paper\ndescription: Brief\n---\nNew research');
  write('research/robot/index.md', '---\ntitle: Robot\nemblem: arm\nkind: Project\ndescription: Brief\n---\nRobot');
  build();
  assert.equal(autoEmblem(read('blog')), autoEmblem(blog));
  // 改标题不改变自动配图，新名称与同一装置的旧名称渲染结果一致。
  assert.deepEqual(researchArt(read('research')), researchArt(research));
  assert.match(read('blog'), /New title/);
  assert.match(read('blog/newer'), /Updated text/);
  assert.match(read('research'), /Revised paper/);
  assert.match(read('research/paper'), /New research/);
  assert.ok(!existsSync(join(downloads, 'research/paper/论文 2026.pdf')));
  assert.ok(existsSync(join(downloads, 'about/cv.pdf')));
});
