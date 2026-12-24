/** 页面、站点地图、RSS 和本机预览共用同一份路由与收录判定。 */
import { dirname } from 'node:path';
import raw from '../../content/settings/share.md?raw';
import { getAboutPage, listBlog, listBlocks, listings, listPath, listResearch, pageCount } from './content';
import type { ContentSources } from './content-sources';
import { previewDrafts } from './draft-preview';
import { sitePath } from './paths';
import { readSettings } from './settings';
import { shareImages } from './share-images';
import type { ShareOverride } from './share-settings';

declare const __CONTENT_SOURCES__: ContentSources;
const sources = __CONTENT_SOURCES__;
export const shareSettings = readSettings('share', raw);
const full = (path: string) => new URL(path, shareSettings.origin).href;
/** 接受相对站点根目录的路径，统一加入部署子路径。 */
export const absolute = (path: string) => full(sitePath(path));

type Section = keyof ContentSources;
type Route = {
  section: Section; kind: 'index' | 'detail' | 'page'; path: string;
  entryTitle?: string; entryDescription?: string; date?: Date;
};
export type SharePage = Route & {
  url: string; indexable: boolean; reason: string; title: string; description: string;
  imagePath: string; imageUrl: string; imageNote: string; imageAlt: string;
};
type Options = {
  local?: ShareOverride; folder?: string; empty?: boolean; page?: number;
};

/** 更换图片也重置前一张的替代文字和焦点。仅修改焦点时沿用声明该图的目录。 */
function artwork(section: ShareOverride, { local, folder }: Options) {
  const settings = 'content/settings';
  const general = section.image ? section : { ...shareSettings, ...section };
  return {
    image: local?.image ? local : { ...general, ...local },
    folder: local?.image && folder ? folder : settings,
  };
}

async function createCatalog() {
  const [{ intro, cv, pages, empty }, work, blog] = await Promise.all([getAboutPage(), listResearch(), listBlog()]);
  const profile = intro.data;
  const homeFolder = sources.home + '/about';
  const { cards, picture } = shareImages(profile.portrait ? {
    folder: homeFolder, alt: profile.portraitAlt, demo: profile.sample || sources.home === 'examples',
  } : undefined, shareSettings.fallbackAlt);
  const routes = new Map<string, SharePage>();

  async function add(route: Route, options: Options = {}) {
    const { section, path, entryTitle, entryDescription } = route;
    const { local, page } = options;
    const group = shareSettings[section] ?? {};
    const demo = sources[section] === 'examples';
    const sample = section === 'home' && profile.sample;
    const blocked = previewDrafts ? '本地草稿预览不参与收录' :
      demo ? '演示内容不参与收录' : sample ? '示例简介不参与收录' :
      options.empty ? '此页暂无内容' : !shareSettings.index ? '全站已关闭收录' :
      group.index === false ? '此栏目已关闭收录' : local?.index === false ? '此页已关闭收录' : '';
    const { image, folder } = artwork(group, options);
    const visual = await picture(image, folder, demo || sample);
    const title = local?.title ?? entryTitle ?? group.title ?? shareSettings.title;
    routes.set(path, {
      ...route, ...visual, url: full(path), imageUrl: full(visual.imagePath),
      title: page && page > 1 ? title + ' · ' + page : title,
      description: local?.description ?? entryDescription ?? group.description ?? shareSettings.description,
      indexable: !blocked, reason: blocked || '允许收录，已列入站点地图',
    });
  }

  const home = { section: 'home' } as const;
  await add({ ...home, kind: 'index', path: sitePath() }, { local: profile.share, folder: homeFolder, empty });
  if (!empty) {
    await add({ ...home, kind: 'detail', path: sitePath('about/'), entryTitle: profile.title,
      entryDescription: profile.description }, { local: profile.share, folder: homeFolder });
    for (const entry of [...cv, ...pages]) {
      await add({ ...home, kind: 'detail', path: sitePath('about/' + entry.id + '/'),
        entryTitle: entry.data.title, entryDescription: entry.data.summary },
      { local: entry.data.share, folder: dirname(entry.filePath!) });
    }
  }
  for (const section of ['work', 'blog'] as const) {
    const entries = section === 'work' ? work : blog;
    const count = pageCount(section, entries.length);
    const blank = !(entries.length && listings[section].blocks.includes('entries')) && !(await listBlocks(section)).length;
    for (let n = 1; n <= count; n++) {
      await add({ section, path: listPath(section, n), kind: n === 1 ? 'index' : 'page' }, { page: n, empty: blank });
    }
    for (const { id, data, filePath } of entries) {
      await add({ section, kind: 'detail', path: sitePath(section + '/' + id + '/'),
        entryTitle: data.title, entryDescription: data.description, date: data.date },
      { local: data.share, folder: dirname(filePath!) });
    }
  }
  return { routes, cards };
}

// 静态生成只查询一次。开发时每次刷新重新读取集合，避免沿用上一份 Markdown。
let cached: ReturnType<typeof createCatalog> | undefined;
const catalog = () => import.meta.env.DEV ? createCatalog() : (cached ??= createCatalog());
export const getSharePages = async () => [...(await catalog()).routes.values()];
export const sharePage = async (path: string) => (await catalog()).routes.get(path);
export const shareCards = async () => (await catalog()).cards;
