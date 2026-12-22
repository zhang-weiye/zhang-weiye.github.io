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
  const contacts = 'contacts:\n  email: author@example.org\n  github: demo-author\n  kaggle: demo_author\n  scholar: demo_ID';
  write('about/index.md', `---\ntitle: Profile\nrole: Research fellow\nsample: true\n${contacts}\n---\nAbout the author\n\nSecond paragraph\n\n---\n\nExtended biography\n\n[CV](./files/cv.pdf)`);
  write('about/files/cv.pdf', 'CV');
  write('about/sections/late/index.md', '---\ntitle: Later\norder: 20\n---\nSecond module\n\n[材料](./files/slides.pptx)');
  write('about/sections/late/files/slides.pptx', 'slides');
  write('about/sections/early/index.md', '---\ntitle: Earlier\norder: 1\n---\nFirst module');
  write('about/sections/highlights/index.md', '---\ntitle: Selected work\nplacement: card\norder: 8\n---\nSupplementary **report**\n\n[Report](./files/report.pdf)');
  write('about/sections/highlights/files/report.pdf', 'report');
  write('about/sections/achievements/index.md', '---\ntitle: Highlights\nformat: records\nplacement: card\nemblem: bloom\norder: 5\n---\n- **2026** | Tool release | Short award | Complete award citation');
  const jobs = [
    '- **2026** | Research fellow | Short position | Complete work history',
    '- **2022** | Assistant | Program notes',
  ];
  write('about/sections/experience/index.md', `---\ntitle: History\nformat: records\nplacement: card\nemblem: butterfly\norder: 7\n---\n${jobs.join('\n')}`);
  write('about/sections/private/index.md', '---\ntitle: Secret\nplacement: card\ndraft: true\n---\nHidden card');
  const automatic = ['auto-a', 'auto-b', 'auto-c'];
  for (const slug of automatic) {
    write(`research/${slug}/index.md`, `---\ntitle: ${slug}\nkind: Project\ndescription: Brief\n---\nProject`);
  }
  write('research/paper/index.md', '---\ntitle: A paper\nemblem: lens\nkind: Example\ndescription: Brief\nlinks:\n  - label: Source\n    url: "https://example.org/project"\n  - label: Code\n    url: "https://github.com/demo-author/project"\n---\nPaper content\n\n[论文](<./files/论文 2026.pdf#page=2>)');
  write('research/device/index.md', '---\ntitle: A device\nemblem: satellite\ndescription: Brief\n---\nDevice');
  write('research/robot/index.md', '---\ntitle: Robot\nemblem: prism\nkind: Project\ndescription: Brief\n---\nRobot');
  write('research/paper/files/论文 2026.pdf', 'published paper');
  write('blog/older/index.md', '---\ntitle: Earlier post\nemblem: hourglass\ndate: "2025-01-01"\n---\nOld text\n\n[材料](./files/slides.pptx)');
  write('blog/older/files/slides.pptx', 'slides');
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
  // 示例联系方式原地展示，无外链。简介末段保留 Markdown 附件，只有简介可展开。
  assert.match(home, /class="profile-intro"/);
  assert.match(home, /class="profile-cv" href="\/preview\/about\/"/);
  assert.match(home, /class="sample-label"/);
  for (const channel of ['email', 'github', 'kaggle', 'scholar']) {
    assert.ok(home.match(/<button\b[^>]*>/g)?.some(tag => tag.includes(`data-channel="${channel}"`)));
  }
  assert.doesNotMatch(home, /href="(?:mailto:author@example\.org|https:\/\/github\.com\/demo-author)"/);
  assert.match(home, /About the author[\s\S]*Second paragraph[\s\S]*<details\b[^>]*id="profile-bio"[^>]*>[\s\S]*Extended biography[\s\S]*<\/details>/);
  assert.equal((home.match(/<details\b/g) ?? []).length, 1);
  assert.doesNotMatch(home, /Hidden card|achievement-totals|achievement-band|class="home-card/);

  // 资料条目按文件内的顺序展示。第四列只用于完整履历，省略时使用第三列。
  assert.match(home, /Short award[\s\S]*Short position[\s\S]*Program notes/);
  assert.doesNotMatch(home, /Complete award citation|Complete work history/);
  assert.equal((home.match(/class="tree-branch"/g) ?? []).length, jobs.length);
  const cv = read('about');
  // 只对这份明确标记为 sample 的测试资料检查搜索引擎提示，避免波及其他栏目。
  const noindex = /<meta\b[^>]*name="robots"[^>]*content="noindex"[^>]*>/;
  assert.match(home, noindex);
  assert.match(cv, noindex);
  assert.doesNotMatch(research + blog + read('research/paper') + read('blog/newer'), noindex);
  assert.match(cv, /Research fellow/);
  assert.match(cv, /author@example\.org/);
  assert.match(cv, /Complete award citation[\s\S]*Complete work history[\s\S]*Program notes/);
  assert.doesNotMatch(cv, /Extended biography|First module|Second module|Hidden card/);
  for (const [route, title, body] of [
    ['about', 'Profile', 'Complete work history'],
    ['about/achievements', 'Highlights', 'Complete award citation'],
    ['about/experience', 'History', 'Program notes'],
    ['about/highlights', 'Selected work', 'Supplementary <strong>report</strong>'],
  ]) {
    const detail = read(route);
    assert.ok(detail.includes(`<h1 class="reading-title">${title}</h1>`));
    assert.ok(detail.includes(body), route);
    assert.match(detail, /data-world="nature"/);
    assert.match(detail, /class="reading-back" href="\/preview\/"/);
    assert.match(detail, /Back to Home/);
    assert.equal((detail.match(/<h1\b/g) ?? []).length, 1);
    assert.doesNotMatch(detail, /class="(?:world-portal|entry-title|home-card|card-inlay|reading-art)\b/);
  }
  assert.doesNotMatch(read('about/experience'), /Complete award citation/);
  assert.doesNotMatch(read('about/achievements'), /Complete work history/);
  for (const detail of [home, cv, read('about/highlights')]) {
    assert.match(detail, /href="\/preview\/downloads\/about\/sections\/highlights\/report\.pdf"/);
  }
  for (const slug of ['private', 'early', 'late', 'hidden-item']) {
    assert.ok(!existsSync(join(cwd, 'dist/about', slug)));
  }
  // 资料链接独立于标题，每个详情入口只占一个焦点。
  for (const [page, section, slugs] of [
    [research, 'research', [...automatic, 'device', 'paper', 'robot']],
    [blog, 'blog', ['newer', 'older']],
  ]) {
    const lists = page.match(/<ul class="entry-list (?:research-grid|blog-list)">/g) ?? [];
    assert.equal(lists.length, 1);
    assert.equal((page.match(/<li class="(?:research-card|blog-entry)"/g) ?? []).length, slugs.length);
    const headings = [...page.matchAll(/<h2 class="entry-title">([\s\S]*?)<\/h2>/g)];
    assert.equal(headings.length, slugs.length);
    assert.equal((page.match(/class="card-inlay"/g) ?? []).length, slugs.length);
    for (const [i, [, heading]] of headings.entries()) {
      assert.equal((heading.match(/<a\b/g) ?? []).length, 1);
      assert.ok(heading.includes(`href="/preview/${section}/${slugs[i]}/"`));
      assert.match(heading, /<svg class="entry-arrow" aria-hidden="true" focusable="false"/);
      assert.doesNotMatch(heading, /tabindex=|entry-link/);
    }
  }
  for (const page of [research, read('research/paper')]) {
    const resources = [...page.matchAll(/<a class="entry-link" href="([^"]+)"[^>]*>[\s\S]*?<span>([^<]+)<\/span>\s*<\/a>/g)];
    assert.deepEqual(resources.map(([, url, label]) => [url, label]), [
      ['https://example.org/project', 'Source'],
      ['https://github.com/demo-author/project', 'Code'],
    ]);
    assert.doesNotMatch(page, /class="entry-kind"|>Example<\/span>/);
  }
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
  // 相同插画反复使用时，SVG 内部引用必须落在当前页面的唯一标识上。
  for (const page of [home, research]) {
    const ids = [...page.matchAll(/\bid="((?:art-|time-leaf-)[\w-]+)"/g)].map(match => match[1]);
    const targets = [...page.matchAll(/(?:href="|url\()#((?:art-|time-leaf-)[\w-]+)/g)];
    assert.ok(targets.length > 0);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, target] of targets) assert.ok(ids.includes(target), target);
  }
  // 自动分配只依赖目录名。旧名称应与改用新名称后渲染同一套设备。
  const researchArt = html => [...html.matchAll(/class="research-card" data-emblem="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(researchArt(research), ['chip', 'arm', 'laptop', 'chip', 'laptop', 'arm']);
  for (const part of ['laptop-lid', 'chip-die', 'arm-wrist']) {
    assert.equal(research.split(`class="${part}"`).length - 1, 2);
  }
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
  assert.match(read('blog/older'), /href="\/preview\/downloads\/blog\/older\/slides\.pptx"/);
  assert.ok(!existsSync(join(downloads, 'blog/newer/unused.zip')));
  assert.ok(!existsSync(join(downloads, 'blog/secret/private.pdf')));
  assert.doesNotMatch(home + blog + research, /hidden-item/);
  for (const kind of ['blog', 'research']) assert.ok(!existsSync(join(cwd, 'dist', kind, 'hidden-item')));
  write('about/sections/experience/index.md', '---\ntitle: History\nformat: records\nplacement: card\nemblem: butterfly\n---\n- 2027 | Next role | Updated activities');
  write('about/index.md', `---\ntitle: New profile\nsample: false\n${contacts}\n---\nShort bio\n\n[CV](./files/cv.pdf)`);
  write('blog/newer/index.md', '---\ntitle: New title\ndate: "2026-12-21"\n---\nUpdated text');
  write('research/auto-a/index.md', '---\ntitle: Updated project\nkind: Project\ndescription: Brief\n---\nUpdated text');
  write('research/paper/index.md', '---\ntitle: Revised paper\nemblem: laptop\nkind: Paper\ndescription: Brief\n---\nNew research');
  write('research/device/index.md', '---\ntitle: A device\nemblem: chip\ndescription: Brief\n---\nDevice');
  write('research/robot/index.md', '---\ntitle: Robot\nemblem: arm\nkind: Project\ndescription: Brief\n---\nRobot');
  build();
  const updated = read('');
  assert.doesNotMatch(updated + read('about'), noindex);
  assert.match(updated, /Short bio/);
  assert.match(updated, /Updated activities/);
  assert.doesNotMatch(updated, /Extended biography|profile-bio|class="sample-label"|data-preview=|Short position/);
  for (const href of ['mailto:author@example.org', 'https://github.com/demo-author', 'https://www.kaggle.com/demo_author', 'https://scholar.google.com/citations?user=demo_ID']) {
    assert.ok(updated.includes(`href="${href}"`), href);
  }
  assert.match(read('about'), /<h1 class="reading-title">New profile<\/h1>/);
  assert.match(read('about/experience'), /Updated activities/);
  assert.doesNotMatch(read('about'), /Complete work history/);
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
