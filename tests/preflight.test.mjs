/** 每个场景只比较临时 Git 仓库及其未提交文件，不使用作者的远端、私人草稿或现有历史。 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { review } from '../scripts/preflight/review.mjs';
import { renderHtml } from '../scripts/preflight/html.mjs';
import { project } from './project.mjs';

const intro = '---\ntitle: About me\nsample: false\n---\n';
const post = (title, body = '正文', draft = false) =>
  `---\ntitle: "${title}"\ndate: "2026-02-01"\ndraft: ${draft}\n---\n${body}\n`;
const names = entries => entries.map(item => item.title).sort();

/** 只添加指定的两个资料库。origin/main 在临时仓库内创建，不设置远端。 */
function fixture(t, root) {
  if (!root) {
    root = mkdtempSync(join(tmpdir(), 'three-worlds-preflight-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    cpSync(new URL('./fixtures/settings/', import.meta.url), join(root, 'content/settings'), { recursive: true });
  }
  const path = file => join(root, file);
  const write = (file, content) => {
    mkdirSync(dirname(path(file)), { recursive: true });
    writeFileSync(path(file), content);
  };
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim();
  const commit = () => {
    git('add', '--', 'content', ...(existsSync(path('examples')) ? ['examples'] : []));
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.org', '-c', 'commit.gpgsign=false',
      '-c', 'core.hooksPath=disabled', 'commit', '-qm', 'baseline');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  };
  git('init', '-q');
  write('content/about/index.md', intro);
  return { root, path, write, git, commit, check: options => review(root, { siteBase: '/', ...options }) };
}

test('旧站搬入示例库后原网址与素材保持不变，切换一栏才会撤下对应内容', t => {
  const { write, path, commit, check } = fixture(t);
  write('content/blog/book/index.md', post('Book', '[原件](./files/book.pdf)'));
  write('content/blog/book/files/book.pdf', 'old');
  write('content/research/model/index.md', '---\ntitle: Model\ndescription: Notes\ndraft: false\n---\n');
  rmSync(path('content/settings/sources.md'));
  commit();
  for (const dir of ['about', 'research', 'blog']) cpSync(path('content/' + dir), path('examples/' + dir), { recursive: true });
  rmSync(path('content/blog/book'), { recursive: true });
  write('content/settings/sources.md', '---\nhome: demo\nwork: demo\nblog: demo\n---\n');
  const same = check();
  assert.equal(same.unchanged, 3);
  assert.deepEqual([...same.added, ...same.removed, ...same.updated, ...same.retired], []);
  write('content/settings/sources.md', '---\nhome: demo\nwork: demo\nblog: real\n---\n');
  const next = check();
  assert.deepEqual(names(next.removed), ['Book']);
  assert.deepEqual(next.retired, ['/blog/book/', '/downloads/blog/book/book.pdf']);
  assert.equal(next.unchanged, 2);
});

test('同一清单区分新增、换图、换附件、撤下、仍为草稿与旧网址，读取后 Git 状态不变', t => {
  const { path, write, git, commit, check } = fixture(t);
  write('content/blog/retire/index.md', post('Retire'));
  write('content/blog/pic/index.md', post('Picture', '![图](./figures/plot.png)'));
  write('content/blog/pic/figures/plot.png', '1');
  write('content/blog/book/index.md', post('Book', '[书](<./files/论文 1.pdf>)'));
  write('content/blog/book/files/论文 1.pdf', 'PDF1');
  write('content/blog/old/index.md', post('Renamed'));
  write('content/blog/draft/index.md', post('Draft', 'not in report', true));
  commit();
  write('content/blog/new/index.md', post('New', '[旧文](/blog/old/)'));
  renameSync(path('content/blog/old'), path('content/blog/revised'));
  write('content/blog/retire/index.md', post('Retire', '旧文', true));
  write('content/blog/pic/figures/plot.png', '2');
  write('content/blog/book/files/论文 1.pdf', 'PDF2');
  write('drafts/blog/private/index.md', '本机独有内容，文件头尚未填写');
  const before = git('status', '--porcelain');
  const report = check();
  assert.equal(git('status', '--porcelain'), before);
  assert.deepEqual(names(report.added), ['New', 'Renamed']);
  assert.deepEqual(names(report.updated), ['Book', 'Picture']);
  assert.deepEqual(names(report.removed), ['Renamed', 'Retire']);
  assert.deepEqual(names(report.drafts), ['Draft', 'Retire']);
  assert.deepEqual(report.retired, ['/blog/old/', '/blog/retire/']);
  assert.match(report.errors.join('\n'), /new\/index\.md 第 6 行.*旧|new\/index\.md 第 6 行.*old/);
  assert.match(report.removed.find(item => item.title === 'Renamed').note, /revised/);
  assert.doesNotMatch(JSON.stringify(report), /private|独有内容|not in report/);
});

test('一次指出多项漏图、附件、模板及未跟踪问题，修正后清除错误', t => {
  const { write, commit, git, check } = fixture(t);
  write('content/settings/share.md', '---\norigin: https://author.example.edu\ntitle: Site\ndescription: Notes\n---\n');
  commit();
  const file = 'content/blog/entry/index.md';
  const body = '![插图](./figures/new.png)\n\n[表格](./files/data.csv)\n\n`![示例](./figures/test.png)`';
  write(file, post('文章标题', body));
  const bad = check();
  assert.equal(bad.errors.length, 2);
  assert.match(bad.errors[0], /entry\/index.md 第 6 行.*new\.png/);
  assert.match(bad.errors[1], /entry\/index.md 第 8 行.*data\.csv/);
  assert.match(bad.warnings.join('\n'), /entry\/index.md.*title/);
  write(file, post('Experiments', body));
  write('content/blog/entry/figures/new.png', 'a');
  write('content/blog/entry/files/data.csv', 'b');
  assert.match(check().warnings.join('\n'), /new.png.*Git/);
  git('add', 'content/blog/entry');
  assert.deepEqual(check().errors, []);
  assert.deepEqual(check().warnings, []);
  write(file, post('Experiments', '[撤回附件](./files/invalid.exe)'));
  assert.match(check().errors.join('\n'), /附件路径或格式无效/);
  write(file, post('Experiments').replace('draft:', 'dratf:'));
  assert.throws(() => check(), /entry\/index.md.*dratf/);
});

test('禁用图文会撤下下载，隐藏列表不撤下详情，分页和个人页网址按实际范围核对', t => {
  const { write, commit, check } = fixture(t);
  write('content/blog/one/index.md', post('One'));
  write('content/blog/two/index.md', post('Two'));
  write('content/blocks/blog/lead/index.md', '---\ntitle: Lead\ndraft: false\n---\n[Data](./files/lead.csv)');
  write('content/blocks/blog/lead/files/lead.csv', 'data');
  write('content/about/sections/hobby/index.md', '---\ntitle: Hobby\nplacement: page\ndraft: false\n---\nTravel');
  const config = blocks => '---\nlabel: Blog\nblocks: [' + blocks + ']\npageSize: 1\nempty: Empty\n---\n';
  write('content/settings/blog.md', config('entries, before'));
  commit();
  write('content/settings/blog.md', config('after'));
  write('content/about/sections/hobby/index.md', '---\ntitle: Hobby\nplacement: page\ndraft: true\n---\nTravel');
  const report = check();
  assert.deepEqual(report.retired, ['/about/', '/about/hobby/', '/blog/page/2/', '/downloads/blocks/blog/lead/lead.csv']);
  assert.deepEqual(names(report.removed), ['Hobby', 'Lead']);
  assert.match(report.settings.join(''), /blog\.md.*blocks/);
});

test('离线命令不猜测丢失的基线，明确首次发布时可用，错误清单可查看且不打进网站', t => {
  const { root, path, write, commit } = fixture(t, project(t));
  const run = (...args) => spawnSync(process.execPath, ['scripts/preflight.mjs', ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, SITE_CONTENT: 'real' },
  });
  assert.equal(run().status, 1);
  assert.match(run('--base', '--help').stderr, /基线|argument/);
  assert.equal(run('--initial').status, 0);
  commit();
  write('content/blog/unsafe/index.md', post('<script>bad()</script>', '[缺失](./files/absent.txt)'));
  const { status, stdout } = run('--base', 'HEAD', '--json');
  assert.equal(status, 1);
  const report = JSON.parse(stdout);
  assert.match(report.base, /^HEAD · /);
  assert.equal(report.errors.length, 1);
  assert.match(report.warnings.join(''), /SITE_CONTENT/);
  assert.equal(run('--html').status, 1);
  const html = readFileSync(path('.astro/preflight.html'), 'utf8');
  assert.equal(html, renderHtml({ ...report, base: report.base.replace('HEAD', 'origin/main') }));
  assert.match(html, /&lt;script&gt;bad\(\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script|<a\s|<img\s/i);
  assert.ok(!existsSync(path('dist')));
});

test('首次发布也拦截被跟踪的本机草稿，不回显文件名或内容，独立目录不依赖 Git', t => {
  const { write, git, path, check } = fixture(t);
  write('drafts/blog/never-list-this/index.md', 'secret-text');
  write('.site-trash.local/content/blog/never-list-this/index.md', 'secret-text');
  git('add', '-f', 'drafts/blog', '.site-trash.local');
  const report = check({ initial: true });
  assert.match(report.errors.join(''), /drafts.*Git/);
  assert.match(report.errors.join(''), /回收站.*Git/);
  assert.doesNotMatch(JSON.stringify(report), /never-list-this|secret-text/);
  renameSync(path('.git'), path('temporary-history'));
  const offline = check({ initial: true });
  assert.equal(offline.errors.length, 0);
  assert.equal(offline.added.length, 1);
});

test('同名本地分支不能替代远端跟踪快照，files 与 figures 可作为文章短名', t => {
  const { write, git, commit, check } = fixture(t);
  for (const slug of ['files', 'figures']) write('content/blog/' + slug + '/index.md', post(slug));
  commit();
  const first = git('rev-parse', 'HEAD');
  write('content/blog/another/index.md', post('New'));
  commit();
  git('branch', 'origin/main', first);
  const report = check();
  assert.equal(report.unchanged, 4);
  assert.deepEqual(report.added, []);
  assert.deepEqual(names(check({ base: first }).added), ['New']);
});

test('检查站内旧链接、首页锚点与公开素材，兼容 index.html 和有效的外部引用', t => {
  const { write, commit, check } = fixture(t);
  write('content/about/sections/bio/index.md', '---\ntitle: Bio\ndraft: false\n---\nBio');
  commit();
  write('content/about/sections/bio/index.md', '---\ntitle: Bio\ndraft: true\n---\nBio');
  write('public/assets/valid.png', 'asset');
  write('content/blog/post/index.md', post('Links', [
    '[主页](/#bio)', '[项目](/research/model/)', '[履历](/about)', '![丢失](/assets/gone.png)',
    '[绝对](https://example.org/blog/obsolete/)', '[有效](/blog/post/index.html)',
    '![配图](/assets/valid.png)', '[外部](https://example.edu/blog/obsolete/)',
  ].join('\n\n')));
  const report = check();
  assert.equal(report.errors.length, 5);
  for (const item of ['#bio', '/research/model/', '/about', '/assets/gone.png', '/blog/obsolete/']) {
    assert.ok(report.errors.some(e => e.includes(item)), item);
  }
});

test('换域名后按当前分享设置检查本项目，区分同域相邻站点、部署前缀和站内相对路径', t => {
  const { write, commit, check } = fixture(t);
  assert.match(check({ initial: true }).warnings.join(''), /share\.md.*占位域名/);
  commit();
  write('content/settings/share.md', '---\norigin: https://Author.example.edu/\ntitle: Author\ndescription: Notes\n---\n');
  write('public/assets/valid.png', 'asset');
  write('content/blog/post/index.md', post('Links', [
    '[旧域名](https://example.org/preview/blog/retired/)', '[其他项目](https://author.example.edu/preview2/blog/other/)',
    '[站点首页](https://author.example.edu/preview)', '[站内](/preview/blog/post/index.html)',
    '[相对](../../work/)', '![配图](https://author.example.edu/preview/assets/valid.png)',
    '[缺少文章](https://author.example.edu/preview/blog/obsolete/)', '[缺少项目](//author.example.edu/preview/work/absent/)',
    '[错误根路径](/work/)',
  ].join('\n\n')));
  const report = check({ siteBase: ' /preview/ ' });
  assert.doesNotMatch(report.warnings.join(''), /占位域名/);
  assert.equal(report.errors.length, 3, report.errors.join('\n'));
  for (const item of ['/preview/blog/obsolete/', '/preview/work/absent/', '不在当前部署路径 /preview/ 内']) {
    assert.ok(report.errors.some(e => e.includes(item)), item);
  }
});

test('不同栏目都可以识别演示简介及履历中的标识，移除演示库后不再保留标识', t => {
  const { write, path, check } = fixture(t);
  write('examples/about/index.md', '---\ntitle: Sample Author\nsample: true\ncontacts:\n  github: fixture-account\n---\n');
  write('examples/about/sections/education/index.md', '---\ntitle: Study\nformat: records\ndraft: false\n---\n- 2025 | Testfield University | Student');
  write('content/about/index.md', intro.replace('sample: false', 'sample: false\ncontacts:\n  github: fixture-account'));
  write('content/blog/post/index.md', post('Work by Sample Author', 'More details about Testfield.'));
  const reviewCopy = () => check({ initial: true }).warnings.filter(w => /示例资料|示例联系方式/.test(w));
  const flagged = reviewCopy();
  assert.equal(flagged.length, 3, flagged.join('\n'));
  assert.doesNotMatch(flagged.join('\n'), /fixture-account|Testfield|Sample Author/);
  rmSync(path('examples/about'), { recursive: true });
  assert.deepEqual(reviewCopy(), []);
});

test('图片与附件写法混用时给出行号和可复制的修正语法', t => {
  const { write, check } = fixture(t);
  write('content/blog/post/index.md', post('Methods', '[图](./figures/a.png)\n\n![数据](./files/b.csv)'));
  write('content/blog/post/figures/a.png', 'image');
  write('content/blog/post/files/b.csv', 'data');
  const result = check({ initial: true });
  assert.equal(result.errors.length, 2);
  assert.ok(result.errors[0].includes('第 6 行') && result.errors[0].includes('![说明](./figures/a.png)'));
  assert.ok(result.errors[1].includes('第 8 行') && result.errors[1].includes('[下载](./files/b.csv)'));
});

test('发布清单识别同名换图，缺少独立分享图只提示回退，不将其误报为正文错误', t => {
  const { write, path, commit, check } = fixture(t);
  const setting = 'content/settings/figures/cover.jpg';
  const entry = 'content/blog/note/figures/cover.jpg';
  write('content/settings/share.md', '---\norigin: https://example.org\ntitle: Brand\ndescription: Tagline\nimage: ./figures/cover.jpg\n---\n');
  write('content/blog/note/index.md', post('Note').replace('draft: false', 'draft: false\nshare:\n  image: ./figures/cover.jpg'));
  for (const image of [setting, entry]) write(image, 'old');
  commit();
  for (const image of [setting, entry]) write(image, 'replacement');
  const updated = check();
  assert.match(updated.settings.join(''), /cover.jpg.*分享图已变化/);
  assert.deepEqual(names(updated.updated), ['Note']);
  for (const image of [setting, entry]) rmSync(path(image));
  const missing = check();
  assert.deepEqual(missing.errors, []);
  assert.equal(missing.warnings.filter(item => item.includes('三界主画')).length, 2);
});
