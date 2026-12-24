/** 只在构建或本地开发时读取设置。未知键、错误占位符或重复区块不静默回退。 */
import { z } from 'astro/zod';
import { shareSchema } from './share-settings.ts';
import { parse } from 'yaml';

const text = z.string().trim().min(1);
const locale = text.refine(value => {
  try { return Intl.DateTimeFormat.supportedLocalesOf([value]).length === 1; }
  catch { return false; }
}, '请填写有效地区代码，例如 en-US 或 zh-CN。');
const withTokens = (...keys: string[]) => text.refine(value =>
  keys.every(key => value.includes('{' + key + '}')) &&
  !/[{}]/.test(keys.reduce((s, key) => s.replaceAll('{' + key + '}', ''), value)),
  '请保留占位符 ' + keys.map(key => '{' + key + '}').join('、'));
const blocks = <T extends string>(options: T[]) =>
  z.array(z.enum(options)).min(1).refine(items => new Set(items).size === items.length, '区块不能重复。');
const list = {
  label: text, blocks: blocks(['before', 'entries', 'after']),
  pageSize: z.number().int().min(1).max(100), empty: text,
};

const source = z.enum(['demo', 'real'], { error: '请选择 demo（演示）或 real（正式）。' });

const reading = z.strictObject({
  contents: text.default('On this page'),
  copy: text.default('Copy'),
  copied: text.default('Copied'),
  manualCopy: text.default('Select and copy'),
  output: text.default('Output'),
  code: text.default('Code'),
  table: text.default('Scrollable table'),
  enlarge: text.default('Enlarge image'),
  close: text.default('Close image'),
  references: text.default('References'),
  footnotes: text.default('Notes'),
  backToCitation: text.default('Back to citation'),
  backToNote: text.default('Back to note'),
});

export const settingsSchemas = {
  share: shareSchema,
  sources: z.strictObject({ home: source, work: source, blog: source }),
  site: z.strictObject({
    reading: reading.prefault({}),
    title: text, language: locale, dateLocale: locale, navigationLabel: text, skip: text,
    back: withTokens('page'), nextWorld: withTokens('page'), pagination: withTokens('page'),
    previous: text, next: text, notFoundTitle: text, notFoundText: text, returnHome: text,
  }),
  home: z.strictObject({
    label: text, blocks: blocks(['intro', 'sections']), showContacts: z.boolean(), showRole: z.boolean(),
    introLabel: text, empty: text.default('A personal introduction will appear here.'), more: text, less: text, sampleLabel: text, sampleCV: text, cv: text,
    openPortrait: withTokens('name').default('View full portrait of {name}'), closePortrait: text.default('Close portrait'),
    timelineLabel: withTokens('title'), contactLabel: text, previewLabel: withTokens('value'),
    contacts: z.strictObject({ email: text, github: text, kaggle: text, scholar: text }),
  }),
  work: z.strictObject({
    ...list, contribution: text, resources: text, resourcesLabel: withTokens('page'),
    externalLink: text, searchNote: text, searchHint: withTokens('label', 'query'),
  }),
  blog: z.strictObject(list),
};

/** 设置文件只有 YAML 文件头，正文请放进所属页面的区块目录。 */
export function readSettings<T extends keyof typeof settingsSchemas>(name: T, source: string) {
  const path = 'content/settings/' + name + '.md';
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---\s*$/.exec(source);
  if (!match) throw new Error(path + ' 只接受用两行 --- 包围的设置，正文请放入页面区块。');
  let values: unknown;
  try { values = parse(match[1], { maxAliasCount: 0 }); }
  catch (err) { throw new Error(path + ' 的设置有误，请检查重复字段或缩进。' + String(err)); }
  const result = settingsSchemas[name].safeParse(values);
  if (!result.success) {
    const messages = result.error.issues.map(issue => {
      const key = issue.path.join('.') || name;
      if (issue.code === 'unrecognized_keys') return key + ' 有未知字段 ' + issue.keys.join('、') + '，请核对拼写。';
      if (issue.code === 'custom' || name === 'sources') return key + ' · ' + issue.message;
      if (/focus[XY]$/.test(key)) return key + ' 请填写 0 至 100 之间的整数。';
      if (key.endsWith('index')) return key + ' 请填写 true 或 false。';
      if (key === 'pageSize') return 'pageSize 请填写 1 至 100 之间的整数，例如 12。';
      if (issue.path[0] === 'blocks') {
        const choices = name === 'home' ? '[intro, sections]' : '[before, entries, after]';
        return 'blocks 请从 ' + choices + ' 中选择至少一组。';
      }
      if (key === 'showRole' || key === 'showContacts') return key + ' 请填写 true 或 false，不要加引号。';
      return key + ' 缺失或格式有误，请按原有字段填写非空文字。';
    });
    throw new Error(path + '\n' + messages.join('\n'));
  }
  return result.data as z.output<(typeof settingsSchemas)[T]>;
}
