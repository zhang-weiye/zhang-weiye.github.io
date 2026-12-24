/** 只对临时页面与构建目录运行，不读取作者文章。 */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { mathAssets } from '../src/integrations/math-assets.mjs';

test('只有已生成页面真正引用公式样式时才随站点发布 WOFF2、样式和许可', t => {
  const out = mkdtempSync(join(tmpdir(), 'three-worlds-tex-'));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const file = join(out, 'index.html');
  const tex = join(out, 'assets/tex');
  const { hooks } = mathAssets();
  hooks['astro:config:done']({ config: { base: '/preview/' } });
  const build = () => hooks['astro:build:done']({
    dir: pathToFileURL(out), assets: new Map([['/', [pathToFileURL(file)]]]),
  });
  writeFileSync(file, '<code>/preview/assets/tex/katex.css</code>');
  build();
  assert.equal(existsSync(tex), false);

  writeFileSync(file, '<link rel="stylesheet" href="/preview/assets/tex/katex.css">');
  build();
  assert.match(readFileSync(join(tex, 'LICENSE.txt'), 'utf8'), /MIT License/);
  const css = readFileSync(join(tex, 'katex.css'), 'utf8');
  const names = [...css.matchAll(/url\(fonts\/([^)]+)\)/g)].map(match => match[1]);
  assert.ok(names.length > 0);
  assert.deepEqual(names.sort(), readdirSync(join(tex, 'fonts')).sort());
  for (const name of names) assert.match(name, /\.woff2$/);
});

test('开发服务使用原始子路径，允许查询串，仅提供登记的资源', () => {
  const { hooks } = mathAssets();
  hooks['astro:config:done']({ config: { base: '/preview' } });
  let serve;
  hooks['astro:server:setup']({ server: { middlewares: { use(fn) { serve = fn; } } } });
  const request = path => {
    const headers = {};
    let response;
    serve({ method: 'GET', url: path, originalUrl: '/preview' + path }, {
      setHeader(key, value) { headers[key] = value; },
      end(data) { response = { type: headers['Content-Type'], data }; },
    }, () => {});
    return response;
  };
  const css = request('/assets/tex/katex.css?v=1');
  assert.match(css.type, /^text\/css/);
  const [, name] = /url\((fonts\/[^)]+)\)/.exec(css.data.toString());
  const font = request('/assets/tex/' + name);
  assert.equal(font.type, 'font/woff2');
  assert.equal(font.data.toString('ascii', 0, 4), 'wOF2');
  assert.equal(request('/assets/tex/../package.json'), undefined);
  assert.equal(request('/assets/tex/katex.js'), undefined);
});
