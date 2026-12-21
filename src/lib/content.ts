/** 页面共用的公开内容查询。列表、详情和附件必须遵循同一份可见性规则。 */
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';

type DatedEntry = CollectionEntry<'research'> | CollectionEntry<'blog'>;

/** 排序相同时以目录名稳定排序，避免页面因构建环境变化而重排。 */
function byId(a: { id: string }, b: { id: string }) {
  return a.id.localeCompare(b.id, 'en');
}

/** 最新日期在前，没有日期的研究记录排在最后。 */
function newestFirst(a: DatedEntry, b: DatedEntry) {
  const aDate = a.data.date;
  const bDate = b.data.date;
  if (!aDate) return bDate ? 1 : byId(a, b);
  if (!bDate) return -1;
  return bDate.getTime() - aDate.getTime() || byId(a, b);
}

/** 获取必需的首页简介与按 order 升序排列的已发布模块。 */
export async function getAboutPage(): Promise<{
  intro: CollectionEntry<'about'>;
  sections: CollectionEntry<'aboutSections'>[];
}> {
  const [intro, sections] = await Promise.all([
    getEntry('about', 'index'),
    getCollection('aboutSections', ({ data }) => !data.draft),
  ]);
  if (!intro) throw new Error('Missing the Home introduction at content/about/index.md.');

  return {
    intro,
    sections: sections.sort((a, b) => a.data.order - b.data.order || byId(a, b)),
  };
}

/** 获取公开研究记录。以后按 kind、tags 分类可在这一层扩展。 */
export async function listResearch(): Promise<CollectionEntry<'research'>[]> {
  const entries = await getCollection('research', ({ data }) => !data.draft);
  return entries.sort(newestFirst);
}

/** 返回全部公开博客。分页只切分列表，详情页始终使用完整结果。 */
export async function listBlog(): Promise<CollectionEntry<'blog'>[]> {
  const entries = await getCollection('blog', ({ data }) => !data.draft);
  return entries.sort(newestFirst);
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** 以 UTC 格式化日历日期，防止本地与发布服务的时区造成日期偏移。 */
export function formatDate(date: Date) {
  return dateFormatter.format(date);
}
