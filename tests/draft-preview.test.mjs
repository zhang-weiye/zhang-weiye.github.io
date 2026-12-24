/** 临时站点中的草稿、已发布内容和同名附件分别走真实预览与构建，不读取作者的草稿区。 */
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { validateContent } from '../src/integrations/content-check.mjs';
import { localDraftPreview } from '../src/integrations/draft-mode.mjs';
import { project } from './project.mjs';
import sharp from 'sharp';

const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
const env = { ...process.env, SITE_BASE: '', SITE_CONTENT: 'real', ASTRO_TELEMETRY_DISABLED: '1' };
delete env.LOCAL_DRAFT_PREVIEW;

function fixture(t) {
  const cwd = project(t);
  function write(path, body) {
    mkdirSync(dirname(join(cwd, path)), { recursive: true });
    writeFileSync(join(cwd, path), body);
  }
  function post(path, key, draft) {
    write(path + '/index.md', `---
title: ${key}Title
description: ${key}Summary
date: "2026-01-01"
draft: ${draft}
share:
  image: ./figures/${key}.png
  imageAlt: ${key}Cover
---
${key}Body

![Picture](./figures/${key}.png)

[Notes](./files/notes.txt)
`);
    write(path + '/figures/' + key + '.png', photo);
    write(path + '/files/notes.txt', key + 'Attachment');
  }
  write('content/about/index.md', '---\ntitle: About me\n---\n');
  post('drafts/blog/notebook', 'OnlyLocal', true);
  post('content/blog/hidden', 'TrackedDraft', true);
  write('drafts/research/device/index.md', '---\ntitle: DraftDevice\ndescription: WorkNotes\ndraft: true\n---\n');
  write('drafts/about/sections/travel/index.md', '---\ntitle: LocalTravel\nplacement: page\ndraft: true\n---\n');
  write('drafts/blocks/blog/lead/index.md', '---\ntitle: LocalLead\ndraft: true\n---\n');
  write('.site-trash.local/drafts/blog/removed/figures/removed.png', photo);
  return { cwd, write, post };
}

test('只有回环地址上的专用开发服务能开启草稿，构建、检查和静态预览始终关闭', t => {
  const original = process.env.LOCAL_DRAFT_PREVIEW;
  t.after(() => {
    if (original === undefined) delete process.env.LOCAL_DRAFT_PREVIEW;
    else process.env.LOCAL_DRAFT_PREVIEW = original;
  });
  delete process.env.LOCAL_DRAFT_PREVIEW;
  assert.equal(localDraftPreview('dev', '127.0.0.1'), false);
  process.env.LOCAL_DRAFT_PREVIEW = '1';
  assert.equal(localDraftPreview('dev', '127.0.0.1'), true);
  for (const host of [true, '0.0.0.0', '::']) assert.throws(() => localDraftPreview('dev', host), /本机/);
  for (const command of ['build', 'sync', 'preview']) assert.equal(localDraftPreview(command, '127.0.0.1'), false);
});

test('普通验证不读取本地草稿，专用预览拒绝误改状态和与当前来源冲突的网址', t => {
  const { cwd, post } = fixture(t);
  const normal = () => validateContent(cwd);
  const preview = () => validateContent(cwd, undefined, true);
  assert.deepEqual(normal()['content/blog'], ['hidden/index.md']);
  assert.doesNotThrow(preview);
  post('drafts/blog/notebook', 'OnlyLocal', false);
  assert.doesNotThrow(normal);
  assert.throws(preview, /notebook.*draft: true/);
  post('drafts/blog/notebook', 'OnlyLocal', true);
  post('content/blog/notebook', 'Visible', false);
  assert.throws(preview, /notebook.*同一网址/);
});

test('公开文章不能跨目录借用草稿图片', t => {
  const { cwd, write } = fixture(t);
  write('content/blog/visible/index.md', '---\ntitle: Public\ndate: "2026-01-01"\ndraft: false\n---\n![private](../hidden/figures/TrackedDraft.png)');
  assert.throws(() => validateContent(cwd), /visible.*不能引用其他条目/);
});

test('冷构建和已发布文章撤下后，正文、摘要、详情、附件、原图和预览样式均不进入产物', t => {
  const { cwd, post, write } = fixture(t);
  const dist = join(cwd, 'dist');
  const build = () => execFileSync(process.execPath, ['scripts/build.mjs'], {
    cwd, env: { ...env, LOCAL_DRAFT_PREVIEW: '1' }, stdio: 'pipe',
  });
  function checkHidden() {
    assert.ok(!existsSync(join(dist, 'share/cards')), '撤下最后一篇后不得残留任何自选分享图');
    for (const route of ['blog/notebook', 'blog/hidden', 'work/device', 'about/travel', 'downloads']) {
      assert.ok(!existsSync(join(dist, route)), route);
    }
    for (const file of readdirSync(dist, { recursive: true, withFileTypes: true })) {
      if (!file.isFile()) continue;
      const bytes = readFileSync(join(file.parentPath, file.name));
      assert.doesNotMatch(file.name, /OnlyLocal|TrackedDraft/);
      assert.ok(!bytes.equals(photo), file.name);
      if (/\.(html?|css|js|json|xml|txt)$/.test(file.name)) {
        assert.ok(!/OnlyLocal|TrackedDraft|LocalLead|DraftDevice|LocalTravel|draft-preview|draft-label|\[Local\]/.test(bytes.toString()), file.name);
      }
    }
  }
  // 写作中的语法错误只影响专用预览，不能阻止其他稿件发布。
  write('drafts/blog/unfinished/index.md', '---\nunfinished');
  build();
  checkHidden();
  post('content/blog/hidden', 'TrackedDraft', false);
  build();
  assert.match(readFileSync(join(dist, 'blog/hidden/index.html'), 'utf8'), /TrackedDraftBody/);
  assert.ok(readdirSync(join(dist, '_astro')).some(name => name.includes('TrackedDraft')));
  assert.equal(readFileSync(join(dist, 'downloads/blog/hidden/notes.txt'), 'utf8'), 'TrackedDraftAttachment');
  post('content/blog/hidden', 'TrackedDraft', true);
  build();
  checkHidden();
});

/** 让 Astro 选择空闲端口。测试退出时先关闭子进程，随后才清理临时站点。 */
async function withServer(cwd, drafts, check) {
  const args = drafts ? ['scripts/preview-drafts.mjs', '--port', '4873']
    : ['scripts/site.mjs', 'preview', '--real', '--port', '4873'];
  const child = spawn(process.execPath, args, { cwd, env: { ...env, NO_COLOR: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  const exited = once(child, 'exit');
  let logs = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { logs += chunk; });
  try {
    for (let i = 0; i < 300 && child.exitCode === null; i++) {
      const address = logs.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
      if (address) {
        const get = path => fetch(new URL(path, address), { signal: AbortSignal.timeout(20000) });
        const res = await get('blog/').catch(() => null);
        if (res?.ok) return await check(get, await res.text());
      }
      await delay(150);
    }
    assert.fail(logs.slice(-1500));
  } finally {
    child.kill();
    await exited;
  }
}

test('专用预览显示两种草稿、配图和下载，关闭后普通预览不沿用旧内容', { timeout: 120000 }, async t => {
  const { cwd } = fixture(t);
  const sample = join(cwd, 'drafts/blog/near-duplicates');
  cpSync(join(import.meta.dirname, 'fixtures/reading/near-duplicates'), sample, { recursive: true });
  const settings = join(cwd, 'content/settings/sources.md');
  const before = readFileSync(settings, 'utf8');
  await withServer(cwd, true, async (get, list) => {
    assert.doesNotMatch(list, /property="og:|rel="canonical"/);
    for (const path of ['sitemap.xml', 'rss.xml']) {
      assert.doesNotMatch(await (await get(path)).text(), /<loc>|<item>|OnlyLocal|TrackedDraft/);
    }
    for (const slug of ['notebook', 'hidden']) {
      const preview = await get('share-preview/?page=/blog/' + slug + '/');
      assert.match(preview.headers.get('x-robots-tag'), /noindex/);
      const card = await preview.text();
      assert.match(card, /本地草稿预览不参与收录/);
      assert.match(card, /<img src="\/share\/cards\/[a-f0-9]+\.jpg"/);
    }
    for (const marker of ['Local draft preview', 'draft-label', 'OnlyLocalTitle', 'TrackedDraftTitle', 'LocalLead']) {
      assert.ok(list.includes(marker), marker);
    }
    for (const path of ['blog/notebook/', 'blog/hidden/', 'work/device/', 'about/travel/']) {
      const page = await (await get(path)).text();
      assert.ok(page.includes('class="draft-label"') && page.includes('content="noindex"'), path);
    }
    const detail = await (await get('blog/notebook/')).text();
    const src = detail.match(/<img[^>]+src="([^"]+)"/)?.[1];
    assert.ok(src && detail.includes('OnlyLocalBody'));
    const image = await get(src.replaceAll('&amp;', '&'));
    assert.ok(image.ok && image.headers.get('content-type')?.startsWith('image/'));
    assert.equal(await (await get('downloads/blog/notebook/notes.txt')).text(), 'OnlyLocalAttachment');
    assert.equal(await (await get('downloads/blog/hidden/notes.txt')).text(), 'TrackedDraftAttachment');
    assert.equal((await get('drafts/blog/notebook/index.md')).status, 404);
    assert.equal((await get('.site-trash.local/drafts/blog/removed/figures/removed.png')).status, 404);
    const long = await (await get('blog/near-duplicates/')).text();
    for (const marker of ['draft-label', 'class="article-toc"', 'class="katex-mathml"', 'class="code-output"', 'class="figure-zoom"']) {
      assert.ok(long.includes(marker), marker);
    }
    assert.ok((await get('assets/tex/katex.css')).ok);
    const plot = long.match(/<img[^>]+src="([^"]+)"/)?.[1];
    assert.ok(plot && (await get(plot.replaceAll('&amp;', '&'))).ok);
    const csv = await get('downloads/blog/near-duplicates/ranking.csv');
    assert.equal(await csv.text(), readFileSync(join(sample, 'files/ranking.csv'), 'utf8'));
  });
  await withServer(cwd, false, async (get, list) => {
    const preview = await (await get('share-preview/')).text();
    assert.doesNotMatch(preview, /OnlyLocal|TrackedDraft|LocalTravel|DraftDevice/);
    assert.equal((await get('.site-trash.local/drafts/blog/removed/figures/removed.png')).status, 404);
    assert.equal((await get('blog/near-duplicates/')).status, 404);
    assert.equal((await get('downloads/blog/near-duplicates/ranking.csv')).status, 404);
    assert.ok(!/OnlyLocal|TrackedDraft|LocalLead|draft-preview/.test(list));
    for (const path of ['blog/notebook/', 'blog/hidden/', 'work/device/', 'about/travel/', 'downloads/blog/notebook/notes.txt', 'downloads/blog/hidden/notes.txt', 'drafts/blog/notebook/figures/OnlyLocal.png']) {
      assert.equal((await get(path)).status, 404, path);
    }
  });
  assert.equal(readFileSync(settings, 'utf8'), before);
  assert.match(readFileSync(join(cwd, 'drafts/blog/notebook/index.md'), 'utf8'), /draft: true/);
});

test('本机分享预览同名换图立即生效，旧图不再可访问', { timeout: 60000 }, async t => {
  const { cwd, write } = fixture(t);
  const file = 'content/settings/figures/card.png';
  write(file, photo);
  write('content/settings/share.md', '---\norigin: https://example.org\ntitle: Try\ndescription: First\nimage: ./figures/card.png\n---\n');
  await withServer(cwd, false, async get => {
    async function current() {
      const page = await (await get('share-preview/')).text();
      const src = page.match(/<img src="(\/share\/cards\/[a-f0-9]+\.jpg)"/)?.[1];
      assert.ok(src);
      const response = await get(src);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'image/jpeg');
      return src;
    }
    const before = await current();
    write(file, await sharp({ create: { width: 32, height: 32, channels: 3, background: 'red' } }).png().toBuffer());
    assert.notEqual(await current(), before);
    assert.equal((await get(before)).status, 404);
  });
});
