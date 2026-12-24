/** 内容来源只在构建和本地预览时选择。网址、栏目设计和条目标识都不依赖物理目录。 */
import { readSettings } from './settings.ts';

/** 选择时只接受两个固定值，不能把任意文件系统路径交给集合加载器。 */
export function contentSources(markdown: string, override?: string) {
  const settings = readSettings('sources', markdown);
  if (override !== undefined && override !== 'real' && override !== 'demo') {
    throw new Error('SITE_CONTENT 只接受 demo 或 real。取消该变量即可按 sources.md 选择。');
  }
  const source = (key: keyof typeof settings) => (override ?? settings[key]) === 'demo' ? 'examples' : 'content';
  return { home: source('home'), work: source('work'), blog: source('blog') } as const;
}

export type ContentSources = ReturnType<typeof contentSources>;

/** 列表与附加图文按同一栏目取源，供目录校验与集合读取共用。 */
export function collectionRoots({ home, work, blog }: ContentSources) {
  return { aboutSections: home, research: work, workBlocks: work, blog, blogBlocks: blog };
}
