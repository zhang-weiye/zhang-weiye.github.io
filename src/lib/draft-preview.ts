/** 构建端在确认本机开发模式后才会注入 true。浏览器参数、Cookie 和文章字段无法开关此模式。 */
declare const __DRAFT_PREVIEW__: boolean;
export const previewDrafts = import.meta.env.DEV && __DRAFT_PREVIEW__;

/** 各入口、附加图文、详情、履历和附件共用这条可见性规则。 */
export function visibleEntry({ data }: { data: { draft: boolean } }) {
  return !data.draft || previewDrafts;
}
