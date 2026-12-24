/** 演示残留检查仅使用仓库模板与合成资料，不读取作者的正式内容或本机草稿。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { exampleIdentity, exampleWarnings } from '../scripts/preflight/examples.mjs';
import { schemas } from '../src/lib/content-schemas.ts';

const identity = exampleIdentity(new Map([
  ['about', [{ data: { title: 'Demo Author', contacts: { github: 'fixture-user' } } }]],
  ['aboutSections', [{ data: { format: 'records' }, body: [
    '- 2025 | Testfield University | Student', '- 2024 | Mocklab College | Research',
    '- 2023 | Example (A+B) Fellowship | Award',
  ].join('\n') }]],
]));

test('每种模板原样改成公开状态后都能指出需要替换的内容', () => {
  const types = {
    introduction: 'about', research: 'research', blog: 'blog', block: 'workBlocks',
    records: 'aboutSections', experience: 'aboutSections', page: 'aboutSections',
    section: 'aboutSections', interests: 'aboutSections',
  };
  for (const [template, type] of Object.entries(types)) {
    const source = readFileSync(new URL('../templates/' + template + '/index.md', import.meta.url), 'utf8');
    const [, header, body] = source.replaceAll('\r\n', '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const data = schemas[type].parse(parse(header.replace('draft: true', 'draft: false').replace('sample: true', 'sample: false')));
    assert.ok(exampleWarnings({ type, data, body }).length, template);
  }
});

test('简介指出具体字段，虚构身份和占位账号独立于 sample 状态，不回显私人数据', () => {
  const type = 'about';
  const data = schemas.about.parse({
    title: 'Demo Author', role: 'Student at Testfield University', sample: false,
    contacts: { email: 'private@example.org', github: 'fixture-user', scholar: 'YOUR_ID', kaggle: 'someone' },
  });
  const output = exampleWarnings({ type, data, identity }).join('\n');
  for (const key of ['title', 'role', 'contacts.email', 'contacts.github', 'contacts.scholar']) assert.ok(output.includes(key), key);
  assert.doesNotMatch(output, /private|fixture-user|YOUR_ID|contacts.kaggle|sample/);
  assert.match(exampleWarnings({ type, data: schemas.about.parse({ title: 'Amy' }) }).join(''), /sample: false/);
  assert.deepEqual(exampleWarnings({ type, data: { title: 'About me', sample: false } }), []);
});

test('演示身份只匹配独立名称或学校简称，按字面值处理括号和加号，允许移除整个示例库', () => {
  const warnings = (body, markers = identity) => exampleWarnings({ type: 'blog', data: {}, body, identity: markers });
  for (const body of ['At testfield.', 'At Mocklab.', 'An Example (A+B) Fellowship.']) {
    assert.match(warnings(body).join(''), /正文中疑似/);
    assert.deepEqual(warnings(body, exampleIdentity(new Map())), []);
  }
  assert.deepEqual(warnings('A testfieldnote and Example AAAB Fellowship.'), []);
});

test('同类演示正文换标题、缩进或兴趣条目重排后仍提示，常用标题和照片文件名本身不触发', () => {
  const type = 'aboutSections';
  const data = { title: 'Interests', topics: [{ note: 'My own preference.' }, { note: 'An example preference.' }] };
  const examples = [{ data, body: 'This is a complete paragraph from the demo library.' }];
  const entry = { type, data: { title: 'Hobbies', topics: [...data.topics].reverse() }, examples, body: examples[0].body.replace('paragraph ', 'paragraph\n') };
  assert.match(exampleWarnings(entry).join(''), /正文与演示内容相同.*topics\[1\]\.note/);
  assert.deepEqual(exampleWarnings({ type, examples, data: { title: 'Interests' }, body: 'My new article.' }), []);
  assert.deepEqual(exampleWarnings({ type: 'about', data: { title: 'Alice', portrait: './figures/portrait.png', sample: false } }), []);
});

test('Work 逐项标出四个平台的检索页和占位网址，不误报普通仓库、数据集或名称相近的域名', () => {
  const links = [
    'https://github.com/search?q=foo', 'https://arxiv.org/search/?query=foo',
    'https://huggingface.co/datasets?search=foo', 'https://kaggle.com/datasets?search=foo',
    'https://github.com/USERNAME/REPOSITORY', 'https://huggingface.co/datasets/your-name/demo',
    'https://github.com/author/project', 'https://huggingface.co/datasets/author/notes',
    'https://github.com.sample.org/search?q=foo',
  ].map(url => ({ url }));
  const warnings = exampleWarnings({ type: 'research', data: { links } });
  assert.equal(warnings.length, 6);
  for (const [i, warning] of warnings.entries()) {
    assert.ok(warning.includes('links[' + (i + 1) + '].url'));
    assert.match(warning, i < 4 ? /检索页/ : /示例网址/);
  }
  assert.match(exampleWarnings({ type: 'blog', data: {}, body: '[Demo](https://example.org/demo)' }).join(''), /正文链接/);
});

test('Markdown 注释、代码和正文中的正常检索引用不会触发示例警告', () => {
  const body = [
    '<!-- Demo Author [Example](https://example.org/demo) -->',
    'The only example below illustrates a search. [Search](https://github.com/search?q=notes)',
    'Inline `Testfield University` and `Demo Author`.',
    '~~~md\n这里写项目详情。\n[Example](https://example.org/demo)\n~~~',
  ].join('\n\n');
  assert.deepEqual(exampleWarnings({ type: 'blog', data: { title: 'Using examples' }, body, identity }), []);
});
