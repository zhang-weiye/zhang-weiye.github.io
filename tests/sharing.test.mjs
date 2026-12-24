/** 用独立的彩色测试图检查真实卡片、跨来源隔离及撤稿，不读取作者照片。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { stringify } from 'yaml';
import { readSettings } from '../src/lib/settings.ts';
import { project } from './project.mjs';

const front = data => '---\n' + stringify(data) + '---\n';
const global = { origin: 'https://example.org', title: 'Shared title', description: 'Site description' };

test('分享配置拒绝错误域名、跨目录、非图片、未知字段和越界焦点', () => {
  const read = options => readSettings('share', front({ ...global, ...options }));
  for (const origin of ['http://example.org', 'https://localhost', 'https://name@example.org',
    'https://example.org/base', 'https://example.org?query', 'https://example.org#here']) {
    assert.throws(() => read({ origin }), /origin/);
  }
  for (const image of ['../secret.jpg', './figures/../secret.jpg', './figures/foo.svg', './figures/%2e.jpg', 'https://example.org/a.jpg']) {
    assert.throws(() => read({ work: { image } }), /work.image/);
  }
  for (const blog of [{ focusX: -1 }, { focusY: 101 }, { index: 'false' }, { foo: 'bar' }]) {
    assert.throws(() => read({ blog }), /blog/);
  }
  assert.equal(read({ home: { image: './figures/窗 前.webp' } }).home.image, './figures/窗 前.webp');
});

test('页面卡片覆盖、横向裁切、缺图回退、来源切换及撤下旧封面', { timeout: 120000 }, async t => {
  const cwd = project(t);
  const dist = join(cwd, 'dist');
  const write = (path, content) => {
    mkdirSync(join(cwd, dirname(path)), { recursive: true });
    writeFileSync(join(cwd, path), content);
  };
  const render = async color => sharp({ create: { width: 120, height: 160, channels: 3, background: color } })
    .withMetadata({ orientation: 6 }).png().toBuffer();
  const first = await render('green');
  write('content/settings/figures/shared.png', first);
  write('content/settings/share.md', front({
    ...global, image: './figures/shared.png', imageAlt: 'Global cover', fallbackAlt: 'Three circles',
    home: { image: 'portrait' }, work: { title: 'Selected projects', image: 'portrait' }, blog: { focusY: 0 },
  }));
  write('examples/about/figures/portrait.png', await render('blue'));
  write('examples/about/index.md', front({ title: 'Demo', sample: false, portrait: './figures/portrait.png', portraitAlt: 'Demo portrait' }));
  write('content/about/index.md', front({ title: 'Home', sample: false }));
  write('content/research/data/index.md', front({ title: 'Data', description: 'Project', draft: false }));
  const article = { title: 'Article', date: '2026-12-24', description: 'Original summary', draft: false };
  const file = 'content/blog/note/index.md';
  const cover = 'content/blog/note/figures/card.png';
  const post = { ...article, share: { title: 'One & two', description: 'Custom text', image: './figures/card.png', imageAlt: 'Detail cover' } };
  write(file, front(post) + 'Body');
  write(cover, await render('red'));
  write('content/blog/missing/index.md', front({ ...article, share: { image: './figures/missing.jpg', imageAlt: 'Wrong caption' } }));
  write('content/blog/invalid/index.md', front({ ...article, share: { image: './figures/corrupt.png' } }));
  write('content/blog/invalid/figures/corrupt.png', 'not a picture');
  const build = home => {
    write('content/settings/sources.md', front({ home, work: 'real', blog: 'real' }));
    const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1', SITE_BASE: '/preview' };
    delete env.SITE_CONTENT;
    execFileSync(process.execPath, ['scripts/build.mjs'], { cwd, env, stdio: 'pipe' });
  };
  const head = path => readFileSync(join(dist, path, 'index.html'), 'utf8').split('</head>')[0];
  const image = path => head(path).match(/property="og:image" content="https:\/\/example.org\/preview\/([^"]+)"/)[1];
  const cards = () => readdirSync(join(dist, 'share/cards'));
  const fallback = 'share/universe.jpg';
  build('demo');
  assert.equal(existsSync(join(dist, 'share-preview')), false);
  assert.match(head(''), /content="noindex"/);
  assert.match(head(''), /content="Demo portrait"/);
  assert.match(head('work'), /content="Selected projects"/);
  assert.equal(image('work'), fallback);
  assert.doesNotMatch(head('work/data'), /Demo portrait|noindex/);
  assert.match(head('blog'), /content="Global cover"/);
  assert.match(head('blog/note'), /property="og:title" content="One &amp; two"/);
  assert.match(head('blog/note'), /property="og:description" content="Custom text"/);
  assert.match(head('blog/note'), /name="twitter:image:alt" content="Detail cover"/);
  assert.match(head('blog/note'), /property="og:type" content="article"/);
  assert.match(head('blog/note'), /rel="canonical" href="https:\/\/example.org\/preview\/blog\/note\/"/);
  assert.match(head('blog/note'), /<title>Article · /);
  assert.match(head('blog/note'), /name="description" content="Original summary"/);
  assert.match(head('blog/missing'), /property="og:image:alt" content="Three circles"/);
  assert.equal(image('blog/missing'), fallback);
  assert.equal(image('blog/invalid'), fallback);
  assert.equal(cards().length, 3);
  assert.doesNotMatch(readFileSync(join(dist, '404.html'), 'utf8'), /rel="canonical"|property="og:/);
  const homeImage = image(''), entryImage = image('blog/note');
  for (const path of [homeImage, image('blog'), entryImage, fallback]) {
    const meta = await sharp(join(dist, path)).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height, meta.exif], ['jpeg', 1200, 630, undefined]);
  }
  assert.deepEqual(readFileSync(join(cwd, 'content/settings/figures/shared.png')), first);
  write(cover, await render('orange'));
  build('real');
  assert.equal(image(''), fallback);
  assert.match(head(''), /content="noindex"/);
  assert.notEqual(image('blog/note'), entryImage);
  assert.ok(!existsSync(join(dist, entryImage)) && !existsSync(join(dist, homeImage)));
  assert.equal(cards().length, 2);
  write(file, front({ ...post, draft: true }));
  build('real');
  assert.ok(!existsSync(join(dist, 'blog/note')));
  assert.equal(cards().length, 1);
});
