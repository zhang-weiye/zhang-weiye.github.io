import type { AboutCard } from './content';

/** 首页只使用短说明，完整说明留给履历。时间顺序沿用作者在 Markdown 中的排列。 */
export type ProfileRow = {
  year: string;
  title: string;
  summary: string;
  detail: string;
};

/** 每行的前三列为年份、名称、说明。可选的第四列用于补充 CV 里的完整描述。 */
export function profileRows(entry: AboutCard['entry']): ProfileRow[] {
  return (entry.body ?? '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const values = line.replace(/^-\s+/, '').split(/\s+\|\s+/).map(value => value.trim());
    if (![3,4].includes(values.length) || values.some(value => !value)) {
      throw new Error('Invalid record in ' + entry.id + ' — ' + line);
    }
    const [date, title, summary, detail = summary] = values;
    return { year: date.replaceAll('**', ''), title, summary, detail };
  });
}
