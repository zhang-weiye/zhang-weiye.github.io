/** Astro 与发布前检查共用一套字段规则。目录、网址、草稿策略相互独立。 */
import { z } from 'astro/zod';
import { shareOverride } from './share-settings.ts';
import { blogEmblems, natureEmblems, researchEmblems } from './emblems.ts';

const text = z.string().trim().min(1);
const date = z.union([z.date(), z.iso.date().transform(day => new Date(day))]);
const tags = z.array(text).default([]);
const draft = z.boolean({ error: '必须明确填写 draft: true（草稿）或 draft: false（发布），不要加引号。' });

/** 禁止使用会被 URL 构造器自动补全的残缺地址或包含登录凭据的地址。 */
export function isWebAddress(value: string): boolean {
  if (!/^https?:\/\/[^/\\\s]/i.test(value) || /[\\\s]/.test(value) || !URL.canParse(value)) return false;
  const url = new URL(value);
  return Boolean(url.hostname && !url.username && !url.password);
}

const about = z.strictObject({
  share: shareOverride.optional(),
  title: text, description: text.optional(),
  sample: z.boolean().default(true),
  portrait: text.regex(/^\.\/figures\/[^/\\?#]+\.(?:jpe?g|png|webp)$/i,
    '请使用简介目录下的图片，例如 ./figures/portrait.jpg。').optional(),
  portraitAlt: text.optional(),
  portraitFrame: z.strictObject({
    width: z.number().int().min(1).max(100),
    background: text.regex(/^#[0-9a-f]{6}$/i),
  }).optional(),
  contacts: z.strictObject({
    email: z.email().optional(),
    github: text.regex(/^[a-zA-Z0-9-]+$/).optional(),
    kaggle: text.regex(/^[a-zA-Z0-9_-]+$/).optional(),
    scholar: text.regex(/^[a-zA-Z0-9_-]+$/).optional(),
  }).optional(),
  role: text.optional(), cardTitle: text.default('Introduction'), summary: text.optional(),
  emblem: z.enum(natureEmblems).default('branch'),
});

const aboutSections = z.strictObject({
  share: shareOverride.optional(),
  title: text, summary: text.optional(), order: z.number().int().default(0), draft,
  placement: z.enum(['card', 'section', 'page']).default('section'),
  topics: z.array(z.strictObject({
    title: text,
    icon: z.enum(['film', 'gamepad', 'football', 'racing', 'leaf']).default('leaf'),
    note: text.optional(),
  })).optional(),
  format: z.enum(['markdown', 'records']).default('markdown'),
  display: z.enum(['timeline', 'list']).optional(),
  emblem: z.enum(natureEmblems).default('branch'),
}).refine(data => !data.topics || (data.placement === 'page' && data.format === 'markdown'), {
  path: ['topics'], message: '兴趣列表请使用 placement: page 和普通 Markdown 正文。',
}).refine(data => !data.display || data.format === 'records', {
  path: ['display'], message: '只有 format: records 的记录小节才能设置 display。',
});

/** 旧名称仅在读取 Markdown 时转换，不参与自动分配或插图文件查找。 */
const researchEmblem = z.preprocess(value => {
  if (value === 'optic' || value === 'lens' || value === 'spectrometer' || value === 'gyroscope') return 'laptop';
  if (value === 'stack' || value === 'satellite' || value === 'turbine') return 'chip';
  if (value === 'prism') return 'arm';
  return value;
}, z.enum(researchEmblems));

// 文章与项目各自保存目录选择和文献。省略 toc 时按正文章节数决定是否显示。
const articleFields = {
  share: shareOverride.optional(),
  toc: z.boolean({ error: '请填写 toc: true 或 toc: false，省略时自动判断。' }).optional(),
  references: z.array(z.strictObject({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, '文献 id 请使用小写字母、数字和单连字符。'),
    text,
    url: text.refine(isWebAddress, '文献链接需要完整的 HTTP 或 HTTPS 地址。').optional(),
  })).optional(),
};

const research = z.strictObject({
  ...articleFields,
  title: text,
  description: text,
  kind: text.optional(),
  status: text.optional(),
  contribution: text.optional(),
  emblem: researchEmblem.optional(),
  date: date.optional(),
  links: z.array(z.strictObject({
    label: text.optional(),
    url: text.refine(isWebAddress, '请填写以 https:// 或 http:// 开头的完整网址。'),
  })).default([]),
  tags,
  draft,
});

const blog = z.strictObject({
  ...articleFields,
  title: text, date, description: text.optional(), emblem: z.enum(blogEmblems).optional(), tags, draft,
});

const block = z.strictObject({
  title: text, order: z.number().int().default(0), draft,
  placement: z.enum(['before', 'after']).default('before'),
});

/** 除首页简介外，每个集合只允许一级条目子目录。 */
export const entryFolders = {
  aboutSections: 'about/sections', research: 'research', blog: 'blog',
  workBlocks: 'blocks/work', blogBlocks: 'blocks/blog',
} as const;

export const schemas = { about, aboutSections, research, blog, workBlocks: block, blogBlocks: block };
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
