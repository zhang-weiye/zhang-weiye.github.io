/** Markdown 的构建期校验。这里只定义文件边界和字段，发布策略见 lib/content.ts。 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { blogEmblems, natureEmblems, researchEmblems } from './lib/emblems';

const text = z.string().trim().min(1);
const date = z.union([z.date(), z.iso.date().transform(day => new Date(day))]);
const tags = z.array(text).default([]);
const draft = z.boolean().default(false);

/**
 * 每个目录的 index.md 是唯一入口。标题可修改，地址始终来自文件夹名。
 * 校验稳定的短地址，避免空格、大小写或保留字符造成路由冲突。
 */
function entryFolderId({ entry }: { entry: string }): string {
  const slug = entry.replace(/[/\\]index\.md$/, '');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`请把 ${entry} 的文件夹名改为小写英文、数字和单个连字符，例如 first-note。`);
  }
  return slug;
}

/** 只读取一级条目，不把 figures、files 里的材料当成页面。 */
function entries(base: string) {
  return glob({ base, pattern: '*/index.md', generateId: entryFolderId });
}

const about = defineCollection({
  loader: glob({ base: './content/about', pattern: 'index.md', generateId: () => 'index' }),
  schema: z.object({
    title: text, description: text.optional(),
    sample: z.boolean().default(true),
    contacts: z.object({
      email: z.email().optional(),
      github: text.regex(/^[a-zA-Z0-9-]+$/).optional(),
      kaggle: text.regex(/^[a-zA-Z0-9_-]+$/).optional(),
      scholar: text.regex(/^[a-zA-Z0-9_-]+$/).optional(),
    }).optional(),
    role: text.optional(), cardTitle: text.default('Introduction'), summary: text.optional(),
    emblem: z.enum(natureEmblems).default('branch'),
  }),
});

const aboutSections = defineCollection({
  loader: entries('./content/about/sections'),
  schema: z.object({
    title: text, summary: text.optional(), order: z.number().int().default(0), draft,
    placement: z.enum(['card', 'section']).default('section'),
    format: z.enum(['markdown', 'records']).default('markdown'),
    emblem: z.enum(natureEmblems).default('branch'),
  }),
});

/** 旧名称仅在读取 Markdown 时转换，不参与自动分配或插图文件查找。 */
const researchEmblem = z.preprocess(value => {
  if (value === 'optic' || value === 'lens' || value === 'spectrometer' || value === 'gyroscope') return 'laptop';
  if (value === 'stack' || value === 'satellite' || value === 'turbine') return 'chip';
  if (value === 'prism') return 'arm';
  return value;
}, z.enum(researchEmblems));

const research = defineCollection({
  loader: entries('./content/research'),
  schema: z.object({
    title: text,
    description: text,
    kind: text.optional(),
    emblem: researchEmblem.optional(),
    date: date.optional(),
    links: z.array(z.object({
      label: text,
      url: z.url({ protocol: /^https?$/ }),
    })).default([]),
    tags,
    draft,
  }),
});

const blog = defineCollection({
  loader: entries('./content/blog'),
  schema: z.object({ title: text, date, description: text.optional(), emblem: z.enum(blogEmblems).optional(), tags, draft }),
});

export const collections = { about, aboutSections, research, blog };
