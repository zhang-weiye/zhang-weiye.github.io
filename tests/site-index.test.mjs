/** 在隔离站点连续切换来源，核对实际发布的 XML 和抓取规则，不读取作者资料。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { stringify } from 'yaml';
import { project } from './project.mjs';

const origin = 'https://journal.example';
const base = origin + '/preview/';
const profile = ['', 'about/', 'about/notes/'];
const work = ['work/', 'work/robot/'];
const blog = ['blog/', 'blog/page/2/', 'blog/first/', 'blog/second/', 'blog/third/'];
const settings = { origin, title: 'Lab & Library', description: 'L < R & “自由”', index: true };

/** 寻址和条目顺序从最终文件核对，避免与生产用的页面筛选代码互相验证。 */
function fixture(t) {
  const cwd = project(t);
  const read = file => readFileSync(join(cwd, file), 'utf8');
  function write(file, data, body = '') {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), '---\n' + stringify(data) + '---\n' + body);
  }
  for (const folder of ['content', 'examples']) {
    const demo = folder === 'examples';
    const title = demo ? 'Demo only' : 'Author';
    write(folder + '/about/index.md', { title, sample: demo }, 'Biography');
    write(folder + '/about/sections/notes/index.md', { title, placement: 'page', draft: false }, 'Notes');
    write(folder + '/research/robot/index.md', { title, description: 'News', draft: false, share: { index: true } });
  }
  write('examples/blog/demo/index.md', { title: 'Demo only', date: '2026-12-31', draft: false, share: { index: true } });
  const config = 'content/settings/blog.md';
  writeFileSync(join(cwd, config), read(config).replace(/^pageSize: .+$/m, 'pageSize: 2'));
  function post(slug, date, fields = {}) {
    write('content/blog/' + slug + '/index.md', { title: slug, date, draft: false, ...fields }, 'Blog post');
  }
  post('first', '2026-01-01');
  post('third', '2026-03-01', {
    title: '声 & 光 <Notes> "3" 🌿', description: "A > B & reader's choice",
    share: { index: true, title: 'Promo title', description: 'Promo description' },
  });
  post('second', '2026-02-01');
  post('unlisted', '2026-04-01', { share: { index: false } });
  post('private', '2026-05-01', { draft: true });
  return (sources, overrides = {}) => {
    write('content/settings/sources.md', sources);
    write('content/settings/share.md', { ...settings, ...overrides });
    const env = { ...process.env, SITE_BASE: '/preview', ASTRO_TELEMETRY_DISABLED: '1' };
    delete env.SITE_CONTENT;
    delete env.LOCAL_DRAFT_PREVIEW;
    execFileSync(process.execPath, ['scripts/build.mjs'], { cwd, env, stdio: ['ignore', 'pipe', 'inherit'] });
    const sitemap = read('dist/sitemap.xml');
    const rss = read('dist/rss.xml');
    const robots = read('dist/robots.txt');
    assert.match(sitemap, /^<\?xml [^>]*>\s*<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">[\s\S]*<\/urlset>\s*$/);
    assert.match(rss, /^<\?xml [^>]*>\s*<rss version="2.0"[^>]*>\s*<channel>[\s\S]*<\/channel>\s*<\/rss>\s*$/);
    assert.ok(rss.includes('<title>Lab &amp; Library</title>'));
    assert.ok(rss.includes('<description>L &lt; R &amp; “自由”</description>'));
    assert.ok(rss.includes('<link>' + base + 'blog/</link>'));
    assert.ok(rss.includes('href="' + base + 'rss.xml"'));
    assert.match(robots, /^User-agent: \*$/m);
    assert.match(robots, /^Allow: \/$/m);
    assert.doesNotMatch(robots, /^Disallow:\s*\//mi);
    assert.ok(robots.split('\n').includes('Sitemap: ' + base + 'sitemap.xml'));
    assert.doesNotMatch(sitemap + rss, /Demo only|\/demo\/|\/private\/|\/unlisted\/|404\.html|localhost/);
    return {
      rss,
      has: path => existsSync(join(cwd, 'dist', path, 'index.html')),
      check(paths, slugs) {
        const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
        assert.deepEqual(locations.sort(), paths.map(path => base + path).sort());
        for (const path of paths) assert.ok(this.has(path), '站点地图目标必须存在：' + path);
        const items = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(match => match[1]);
        assert.equal(items.length, slugs.length);
        for (const [i, slug] of slugs.entries()) {
          const url = base + 'blog/' + slug + '/';
          assert.ok(items[i].includes('<link>' + url + '</link>'));
          assert.ok(items[i].includes('<guid isPermaLink="true">' + url + '</guid>'));
        }
      },
    };
  };
}

test('站点地图和 RSS 跟随正式内容、分页与收录设置，全演示仍输出有效空集合', { timeout: 120000 }, t => {
  const build = fixture(t);
  const real = { home: 'real', work: 'real', blog: 'real' };
  const demo = build({ home: 'demo', work: 'demo', blog: 'demo' });
  assert.ok(demo.has('blog/demo'));
  demo.check([], []);

  const site = build(real);
  site.check([...profile, ...work, ...blog], ['third', 'second', 'first']);
  assert.ok(site.has('blog/unlisted') && !site.has('blog/private'));
  assert.match(site.rss, /<title>声 &amp; 光 &lt;Notes&gt; &quot;3&quot; 🌿<\/title>/);
  assert.match(site.rss, /<description>A &gt; B &amp; reader&apos;s choice<\/description>/);
  assert.match(site.rss, /<pubDate>Sun, 01 Mar 2026 00:00:00 GMT<\/pubDate>/);
  assert.doesNotMatch(site.rss, /Promo title|Promo description|\/work\//);

  // 已发布的内容仍可访问，栏目和全站的禁止收录都不能由单篇的 index: true 覆盖。
  const mixed = build({ ...real, home: 'demo' }, { work: { index: false } });
  mixed.check(blog, ['third', 'second', 'first']);
  assert.ok(mixed.has('work/robot'));
  const closed = build(real, { index: false, blog: { index: true } });
  closed.check([], []);
  assert.ok(closed.has('blog/third'));
});
