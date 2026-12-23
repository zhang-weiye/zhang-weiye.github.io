import type { CollectionEntry } from 'astro:content';

/** 首页只使用短说明，完整说明留给履历。时间顺序沿用作者在 Markdown 中的排列。 */
export type ProfileRow = {
  year: string;
  title: string;
  summary: string;
  detail: string;
};

/** 构建前和页面渲染共用此解析器。首行行号包含 Markdown 文件头。 */
export function parseProfileRows(body: string, file: string, firstLine = 1): ProfileRow[] {
  const rows: ProfileRow[] = [];
  for (const [index, line] of body.split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const values = line.trim().replace(/^-\s+/, '').split(/\s+\|(?=\s)/).map(value => value.trim());
    const year = values[0].replaceAll('**', '').trim();
    if (![3, 4].includes(values.length) || !year || values.some(value => !value || /^\||\|$/.test(value))) {
      throw new Error(`${file} 第 ${firstLine + index} 行的记录应为 3 或 4 个非空字段，竖线两侧留空格。示例：- 2026 | 名称 | 简述 | 完整说明`);
    }
    const [, title, summary, detail = summary] = values;
    rows.push({ year, title, summary, detail });
  }
  return rows;
}

/** 每行前三列为年份、名称、说明。可选的第四列用于补充 CV 里的完整描述。 */
export function profileRows(entry: CollectionEntry<'aboutSections'>): ProfileRow[] {
  return parseProfileRows(entry.body ?? '', entry.filePath ?? entry.id);
}
