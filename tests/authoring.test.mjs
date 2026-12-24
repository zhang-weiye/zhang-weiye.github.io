/** 用作者真正复制的模板与手册内容验收，从草稿、公开、翻页直到出错回退。 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { project } from './project.mjs';

const manual = readFileSync(new URL('../docs/writing.md', import.meta.url), 'utf8');
const examples = [...manual.matchAll(/^```markdown\n(---\n[\s\S]*?)\n```/gm)].map(match => match[1]);
const dot = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

test('直接上传真实模板、手册双链接项目和博客，改栏目、附件、分页、回链及失败回退', t => {
  const cwd = project(t);
  const source = name => join(cwd, 'content', name);
  const output = name => join(cwd, 'dist', name);
  const read = path => readFileSync(path, 'utf8');
  const page = name => read(output(join(name, 'index.html')));
  function write(name, data) {
    mkdirSync(dirname(source(name)), { recursive: true });
    writeFileSync(source(name), data);
  }
  function edit(name, from, to) {
    const text = read(source(name));
    assert.ok(text.includes(from), name + ' 缺少预期字段 ' + from);
    write(name, text.replace(from, to));
  }
  function build(failure) {
    const result = spawnSync(process.execPath, ['scripts/build.mjs'], {
      cwd, encoding: 'utf8', env: { ...process.env, SITE_CONTENT: 'real', SITE_BASE: '/preview', ASTRO_TELEMETRY_DISABLED: '1' },
    });
    const log = result.stdout + result.stderr;
    if (failure) {
      assert.notEqual(result.status, 0);
      assert.match(log, failure);
    } else assert.equal(result.status, 0, log);
  }
  const targets = {
    'research/new-work': 'research', 'blog/new-blog': 'blog',
    'about/sections/teaching': 'experience', 'about/sections/honors': 'records',
    'about/sections/writing': 'section', 'about/sections/leisure': 'interests',
    'about/sections/more': 'page', 'blocks/work/lead': 'block', 'blocks/blog/lead': 'block',
  };
  for (const [target, kind] of Object.entries({ about: 'introduction', ...targets })) {
    cpSync(join(cwd, 'templates', kind), source(target), { recursive: true });
  }
  build();
  assert.ok(page('work').includes('Projects and papers will appear here.'));
  assert.ok(page('blog').includes('Notes and essays will appear here.'));
  assert.ok(!page('').includes('class="profile-chapter"'));
  assert.ok(!page('').includes('class="profile-portrait"'));
  assert.ok(!page('').includes('class="portrait-viewer"'));
  // 使用不同的像素内容，避免打包器将头像与正文插图去重为相同文件名。
  write('about/figures/author.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=', 'base64'));
  edit('about/index.md', 'sample: true', 'portrait: ./figures/author.png\nportraitFrame: { width: 67, background: "#cecbbe" }\nsample: true');
  for (const path of ['work/new-work', 'blog/new-blog', 'about/leisure', 'about/more', 'about/teaching']) {
    assert.equal(existsSync(output(path)), false);
  }

  for (const target of Object.keys(targets)) edit(target + '/index.md', 'draft: true', 'draft: false');
  const [work, blog] = examples;
  assert.ok(work && blog, '保留手册中的完整项目和博客示例。');
  for (const [target, text, pdf] of [['research/my-project', work, 'report.pdf'], ['blog/first-note', blog, 'notes.pdf']]) {
    write(target + '/index.md', text.replace('draft: true', 'draft: false'));
    write(target + '/figures/overview.png', dot);
    write(target + '/files/' + pdf, target);
  }
  for (const section of ['work', 'blog']) {
    const name = 'settings/' + section + '.md';
    edit(name, 'pageSize: 12', 'pageSize: 1');
    const folder = 'blocks/' + section + '/lead';
    write(folder + '/index.md', '---\ntitle: Lead note\ndraft: false\n---\n![test](./figures/overview.png)\n\n[PDF](./files/report.pdf)');
    write(folder + '/figures/overview.png', dot);
    write(folder + '/files/report.pdf', section);
  }
  edit('settings/work.md', 'label: Work', 'label: Projects');
  edit('settings/home.md', 'intro, sections', 'sections, intro');
  edit('settings/home.md', 'More about me', 'Read on');
  edit('settings/home.md', 'showContacts: true', 'showContacts: false');
  edit('settings/blog.md', 'before, entries, after', 'entries, before');
  edit('settings/site.md', 'Back to {page}', 'Return to {page}');
  write('blocks/blog/omitted/index.md', '---\ntitle: Omitted\nplacement: after\ndraft: false\n---\n[File](./files/report.pdf)');
  write('blocks/blog/omitted/files/report.pdf', 'Not visible');
  build();

  const home = page('');
  const portrait = home.match(/<a class="profile-portrait"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? '';
  assert.match(portrait, /aria-haspopup="dialog"/);
  assert.match(portrait, /data-astro-prefetch="false"/);
  assert.doesNotMatch(portrait, /data-upright/);
  assert.match(home, /data-world-compact=/);
  assert.match(home, /<source [^>]*media="[^"]*max-resolution/);
  assert.match(home, /data-nav-world="technology"[^>]*data-astro-prefetch="false"/);
  assert.match(portrait, /data-framed/);
  assert.match(portrait, /data-inset/);
  assert.match(portrait, /--portrait-width:\s*67%/);
  const original = portrait.match(/href="(\/preview\/_astro\/author[^"]*\.png)"/)?.[1];
  assert.ok(original && existsSync(output(original.slice('/preview/'.length))));
  assert.match(home, /<dialog class="portrait-viewer"[^>]*>[\s\S]*?method="dialog"/);
  assert.ok(!home.includes('src="' + original + '"'), '未打开大图时不请求原照');
  assert.match(portrait, /alt="你的姓名"/);
  assert.match(portrait, /width="1"/);
  assert.match(portrait, /height="1"/);
  assert.match(home, /src="\/preview\/_astro\/author[^"]*\.webp"/);
  assert.ok(!page('about').includes('class="profile-portrait"'));
  assert.ok(home.includes('Next world: Projects') && home.includes('Read on'));
  assert.ok(home.indexOf('class="profile-chapter"') < home.indexOf('class="profile-intro"'));
  assert.ok(home.includes('class="tree-branch"') && !home.includes('class="contact-area"'));
  assert.ok(page('about/leisure').includes('class="interest-list"') && !page('about').includes('class="interest-list"'));
  assert.ok(!page('about/more').includes('reading-byline'));
  assert.ok(page('about/more').includes('独立子页') && page('about/teaching').includes('具体职责'));
  assert.ok(page('work').includes('<span>Projects</span>') && page('work').includes('Projects pages'));
  assert.ok(page('work').indexOf('Lead note') < page('work').indexOf('entry-list'));
  assert.ok(page('blog').indexOf('Lead note') > page('blog').indexOf('entry-list'));
  assert.ok(!page('blog').includes('Omitted') && !existsSync(output('downloads/blocks/blog/omitted')));
  for (const [section, slug] of [['work', 'my-project'], ['blog', 'new-blog']]) {
    const link = '/preview/' + section + '/page/2/';
    assert.ok(page(section).includes('href="' + link + '"'));
    const second = page(section + '/page/2');
    assert.ok(!second.includes('Lead note') && second.includes('href="/preview/' + section + '/' + slug + '/"'));
    assert.ok(second.includes('href="/preview/' + section + '/"'));
    assert.equal(page(section + '/' + slug).split('href="' + link + '"').length, 3);
    assert.equal(read(output('downloads/blocks/' + section + '/lead/report.pdf')), section);
  }
  const detail = page('work/my-project');
  assert.ok(detail.includes('Return to Projects') && detail.includes('我实现了索引'));
  for (const html of [detail, page('work/page/2')]) {
    for (const word of ['Prototype', 'GitHub', 'Dataset', 'Projects resources']) assert.ok(html.includes(word), word);
  }
  assert.ok(!page('work/page/2').includes('我实现了索引'));
  assert.equal(read(output('downloads/research/my-project/report.pdf')), 'research/my-project');
  assert.equal(read(output('downloads/blog/first-note/notes.pdf')), 'blog/first-note');
  for (const path of ['blog/first-note', 'work/my-project']) assert.match(page(path), /<img[^>]+overview/);
  edit('research/my-project/index.md', 'draft: false', 'dratf: true');
  build(/dratf/);
  assert.equal(page('work/my-project'), detail);
  edit('research/my-project/index.md', 'dratf: true', 'draft: true');
  write('blog/first-note/index.md', blog + '\n\n[Bad](/preview/nonexistent-page/)');
  build(/nonexistent-page/);
  assert.equal(page('work/my-project'), detail, '静态资源检查失败也必须保留上次成功构建。');
});
