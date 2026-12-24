/** 在同一临时站点反复切换来源，检查真实构建、同名附件和旧缓存，不读取作者资料。 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { contentSources } from '../src/lib/content-sources.ts';
import { project } from './project.mjs';

const settings = (home, work, blog) => `---\nhome: ${home}\nwork: ${work}\nblog: ${blog}\n---\n`;

test('三栏可以任意组合，临时预览不修改选择，缺项、拼错与路径均拒绝', () => {
  const variants = ['demo', 'real'];
  for (const home of variants) for (const work of variants) for (const blog of variants) {
    const selected = contentSources(settings(home, work, blog));
    assert.deepEqual([selected.home, selected.work, selected.blog],
      [home, work, blog].map(value => value === 'demo' ? 'examples' : 'content'));
  }
  const input = settings('demo', 'real', 'demo');
  assert.deepEqual(contentSources(input, 'real'), { home: 'content', work: 'content', blog: 'content' });
  assert.throws(() => contentSources(input, 'test'), /SITE_CONTENT/);
  for (const broken of [input.replace('work: real', ''), input.replace('real', '../content'),
    input.replace('home:', 'homepage:'), input.replace('home:', 'home: demo\nhome:')]) {
    assert.throws(() => contentSources(broken), /sources\.md/);
  }
});

test('演示 → 空白 → 单个正式项目 → 混合 → 演示。详情、配图、区块和下载均跟随本栏', t => {
  const cwd = project(t);
  const dist = join(cwd, 'dist');
  const write = (path, data) => {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), data);
  };
  const html = path => readFileSync(join(dist, path, 'index.html'), 'utf8');
  const has = path => existsSync(join(dist, path));
  const attachment = () => readFileSync(join(dist, 'downloads/research/probe/guide.pdf'), 'utf8');
  const config = 'content/settings/sources.md';
  const build = override => {
    const env = { ...process.env, SITE_BASE: '/test', ASTRO_TELEMETRY_DISABLED: '1' };
    delete env.SITE_CONTENT;
    if (override) env.SITE_CONTENT = override;
    execFileSync(process.execPath, ['scripts/build.mjs'], { cwd, env, stdio: 'pipe' });
  };
  function work(base, title) {
    write(base + '/research/probe/index.md',
      `---\ntitle: ${title}\ndescription: Outline\ndraft: false\n---\n[Guide](./files/guide.pdf)`);
    write(base + '/research/probe/files/guide.pdf', title);
  }
  write(config, settings('demo', 'demo', 'demo'));
  write('content/about/index.md', '---\ntitle: About me\nsample: false\n---\n');
  write('examples/about/index.md', '---\ntitle: DemoName\nsample: true\nportrait: ./figures/demo-avatar.png\n---\nBiography');
  write('examples/about/figures/demo-avatar.png', Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
  write('examples/about/sections/demo/index.md', '---\ntitle: DemoTopic\nplacement: page\ndraft: false\n---\nTopic');
  write('examples/blog/probe/index.md', '---\ntitle: DemoBlog\ndate: "2026-01-01"\ndraft: false\n---\nPost');
  write('examples/blocks/work/probe/index.md', '---\ntitle: DemoIntro\ndraft: false\n---\nOverview');
  write('examples/blocks/blog/probe/index.md', '---\ntitle: DemoNote\ndraft: false\n---\nOverview');
  work('examples', 'DemoProject');
  build();
  const demo = [html(''), html('work'), html('blog')];
  assert.match(demo[0], /DemoName/);
  assert.match(demo[1], /DemoIntro/);
  assert.match(demo[2], /DemoNote/);
  assert.ok(has('about/demo/index.html') && has('blog/probe/index.html'));
  assert.equal(attachment(), 'DemoProject');
  build('real');
  const blank = [html(''), html('blog')];
  assert.match(blank[0], /About me/);
  assert.doesNotMatch(blank[0], /vine-margin|profile-portrait|sample-label/);
  assert.match(html('work'), /Projects and papers will appear here/);
  assert.match(blank[1], /Notes and essays will appear here/);
  assert.doesNotMatch([...blank, html('work')].join(''), /Demo(Name|Project|Intro|Blog|Note|Topic)/);
  assert.ok(!has('about') && !has('downloads') && !has('work/probe') && !has('blog/probe'));
  assert.ok(!readdirSync(join(dist, '_astro')).some(file => file.includes('demo-avatar')));
  assert.equal(readFileSync(join(cwd, config), 'utf8'), settings('demo', 'demo', 'demo'));

  work('content', 'OnlyRealProject');
  build('real');
  assert.deepEqual([html(''), html('blog')], blank);
  assert.match(html('work'), /OnlyRealProject/);
  assert.match(html('work/probe'), /\/test\/downloads\/research\/probe\/guide.pdf/);
  assert.equal(attachment(), 'OnlyRealProject');

  write(config, settings('demo', 'real', 'demo'));
  write('content/blocks/work/probe/index.md', '---\ntitle: RealIntro\ndraft: false\n---\nLead');
  build();
  assert.deepEqual([html(''), html('blog')], [demo[0], demo[2]]);
  assert.match(html('work'), /RealIntro/);
  assert.doesNotMatch(html('work'), /DemoProject|DemoIntro/);
  assert.equal(attachment(), 'OnlyRealProject');
  build('demo');
  assert.deepEqual([html(''), html('work'), html('blog')], demo);
  assert.equal(attachment(), 'DemoProject');
});
