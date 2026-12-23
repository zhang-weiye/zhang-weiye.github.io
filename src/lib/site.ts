/** 将可编辑文案与固定网址、画作标识组合。浏览器只接收渲染结果。 */
import siteText from '../../content/settings/site.md?raw';
import homeText from '../../content/settings/home.md?raw';
import workText from '../../content/settings/work.md?raw';
import blogText from '../../content/settings/blog.md?raw';
import { readSettings } from './settings';

const common = readSettings('site', siteText);
const home = readSettings('home', homeText);
const work = readSettings('work', workText);
const blog = readSettings('blog', blogText);

/** 使用函数替换，标题中的美元符等字符始终作为普通文字处理。 */
export const pageLabel = (pattern: string, label: string) => pattern.replaceAll('{page}', () => label);

export const homePage = { ...home, path: '', world: 'nature', back: pageLabel(common.back, home.label) } as const;
export const workPage = {
  ...work, path: 'work/', world: 'technology', back: pageLabel(common.back, work.label),
  resourcesLabel: pageLabel(work.resourcesLabel, work.label),
} as const;
export const blogPage = { ...blog, path: 'blog/', world: 'magic', back: pageLabel(common.back, blog.label) } as const;

/** 顺序决定轮盘正向。修改文案不会影响已发布网址或该页所用画作。 */
export const site = { ...common, navigation: [homePage, workPage, blogPage] } as const;
export type World = (typeof site.navigation)[number]['world'];
