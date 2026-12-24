/** 将 Markdown 目录映射为 Astro 集合。字段定义和草稿约束见 lib/content-schemas.ts。 */
import { defineCollection } from 'astro:content';
import { collectionRoots, type ContentSources } from './lib/content-sources';
import { previewDrafts } from './lib/draft-preview';
import { glob } from 'astro/loaders';
import { entryFolders, schemas, slugPattern } from './lib/content-schemas';

// 由 astro.config.mjs 在加载内容前注入。附加图文始终与所属栏目同源。
declare const __CONTENT_SOURCES__: ContentSources;
declare const __HIDDEN_DRAFTS__: Record<string, string[]>;
const { home } = __CONTENT_SOURCES__;
const roots = collectionRoots(__CONTENT_SOURCES__);

/** 每个目录的 index.md 是唯一入口。标题可修改，地址始终来自文件夹名。 */
function entryFolderId({ entry }: { entry: string }): string {
  const slug = entry.split(/[/\\]/).at(-2) ?? '';
  if (!slugPattern.test(slug)) {
    throw new Error(`请把 ${entry} 的文件夹名改为小写英文、数字和单个连字符，例如 first-note。`);
  }
  return slug;
}

/** 只读取一级条目，不把 figures、files 里的材料当成页面。 */
function entries(name: keyof typeof entryFolders) {
  const dir = entryFolders[name];
  const root = roots[name] + '/' + dir;
  if (previewDrafts) {
    return glob({
      base: './', pattern: [root + '/*/index.md', 'drafts/' + dir + '/*/index.md'],
      // 新建和保存文件也会触发这里，避免启动后改错状态时失去草稿标识。
      generateId(input) {
        if (/^drafts[/\\]/.test(input.entry) && input.data.draft !== true) {
          throw new Error(input.entry + '：本地草稿必须保留 draft: true。');
        }
        return entryFolderId(input);
      },
    });
  }
  // 在渲染 Markdown 和收集本地图片之前排除草稿。仅在查询时过滤仍可能打包原图。
  const exclude = (__HIDDEN_DRAFTS__[root] ?? []).map(path => '!' + path);
  return glob({ base: './' + root, pattern: ['*/index.md', ...exclude], generateId: entryFolderId });
}

const about = defineCollection({
  loader: glob({ base: './' + home + '/about', pattern: 'index.md', generateId: () => 'index' }),
  // 上传前检查原始相对路径，Astro 读取时把它转换成可压缩的本地图片。
  schema: ({ image }) => schemas.about.extend({ portrait: image().optional() }),
});
const aboutSections = defineCollection({ loader: entries('aboutSections'), schema: schemas.aboutSections });
const research = defineCollection({ loader: entries('research'), schema: schemas.research });
const blog = defineCollection({ loader: entries('blog'), schema: schemas.blog });
const workBlocks = defineCollection({ loader: entries('workBlocks'), schema: schemas.workBlocks });
const blogBlocks = defineCollection({ loader: entries('blogBlocks'), schema: schemas.blogBlocks });

export const collections = { about, aboutSections, research, blog, workBlocks, blogBlocks };
