/** 列表插画的合法名称。内容校验与展示层共享这一份清单。 */
export const natureEmblems = ['branch', 'bloom', 'butterfly'] as const;
export const researchEmblems = ['stack', 'satellite', 'arm'] as const;
export const blogEmblems = ['quill', 'hourglass', 'book'] as const;

/** 按稳定目录名分配装饰，新增文章或修改标题都不会改变其他条目的插画。 */
export function defaultEmblem<T extends string>(id: string, choices: readonly T[]): T {
  let index = 0;
  for (const ch of id) index = (index * 31 + ch.charCodeAt(0)) % choices.length;
  return choices[index];
}
