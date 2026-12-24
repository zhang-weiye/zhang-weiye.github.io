/** 页面共用的可见内容查询。列表、详情和附件必须遵循同一份可见性规则。 */
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { visibleEntry } from './draft-preview';
import { sitePath } from './paths';
import { blogPage, site, workPage } from './site';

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

type AboutSection = CollectionEntry<'aboutSections'>;

/**
 * 同一批可见数据供首页、子页和附件使用。独立页面只在首页出现入口，
 * 履历仅汇总 card 小节。保持 sections 完整以便枚举各页的附件。
 */
export async function getAboutPage() {
  const [intro, sections] = await Promise.all([
    getEntry('about', 'index'),
    getCollection('aboutSections', visibleEntry),
  ]);
  if (!intro) throw new Error('当前 Home 来源缺少 about/index.md，请检查 content/settings/sources.md。');

  sections.sort((a, b) => a.data.order - b.data.order || byId(a, b));
  const withPlacement = (placement: AboutSection['data']['placement']) =>
    sections.filter(section => section.data.placement === placement);
  return {
    intro, sections,
    empty: !intro.body?.trim() && !intro.data.role && !intro.data.portrait &&
      !Object.keys(intro.data.contacts ?? {}).length && !sections.length,
    chapters: sections.filter(section => section.data.placement !== 'page'),
    pages: withPlacement('page'),
    cv: withPlacement('card'),
  };
}

/** 获取当前模式可见的研究记录。以后按 kind、tags 分类可在这一层扩展。 */
export async function listResearch(): Promise<CollectionEntry<'research'>[]> {
  const entries = await getCollection('research', visibleEntry);
  return entries.sort(newestFirst);
}

/** 返回当前模式可见的博客。分页只切分列表，详情页始终使用完整结果。 */
export async function listBlog(): Promise<CollectionEntry<'blog'>[]> {
  const entries = await getCollection('blog', visibleEntry);
  return entries.sort(newestFirst);
}

const dateFormatter = new Intl.DateTimeFormat(site.dateLocale, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** 以 UTC 格式化日历日期，防止本地与发布服务的时区造成日期偏移。 */
export function formatDate(date: Date) {
  return dateFormatter.format(date);
}

/** 兼容旧版 experience 目录，所有新小节均可明确选择时间线或简表。 */
export function recordDisplay(entry: AboutSection) {
  if (entry.data.format !== 'records') return;
  return entry.data.display ?? (entry.id === 'experience' ? 'timeline' : 'list');
}

export type Listing = 'work' | 'blog';
export const listings = { work: workPage, blog: blogPage } as const;

/** 只有启用的区块才渲染，也只有它们的文档能被下载。 */
export async function listBlocks(section: Listing) {
  const entries = section === 'work' ? await getCollection('workBlocks') : await getCollection('blogBlocks');
  return entries.filter(entry => visibleEntry(entry) && listings[section].blocks.includes(entry.data.placement))
    .sort((a, b) => a.data.order - b.data.order || byId(a, b));
}

/** 第一页沿用栏目地址，额外分页使用两段路径，避免与文章短名冲突。 */
export function listPath(section: Listing, page = 1) {
  return sitePath(listings[section].path + (page > 1 ? 'page/' + page + '/' : ''));
}

/** 按排序后的索引计算回链。静态路径生成时只排一次序，无需逐篇重新查询。 */
export function getEntryListPath(section: Listing, index: number) {
  const config = listings[section];
  return listPath(section, config.blocks.includes('entries') ? Math.floor(index / config.pageSize) + 1 : 1);
}

/** 分页只影响列表。隐藏 entries 不会撤销发布，单篇下架请使用 draft。 */
export function pageCount(section: Listing, total: number) {
  const config = listings[section];
  return config.blocks.includes('entries') ? Math.max(1, Math.ceil(total / config.pageSize)) : 1;
}

/** 只有超出首页容量的条目才生成额外网页。 */
export function additionalPages(section: Listing, total: number) {
  return Array.from({ length: pageCount(section, total) - 1 }, (_, i) => ({
    params: { page: String(i + 2) }, props: { page: i + 2 },
  }));
}
