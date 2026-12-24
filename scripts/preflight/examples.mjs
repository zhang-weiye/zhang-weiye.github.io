/** 只检查将公开的正式条目。所有建议由调用方附上文件名，不回显联系信息或检索词。 */
import { markdownToHast } from 'satteri';
import { parseProfileRows } from '../../src/lib/profile.ts';
import { describeWorkResource } from '../../src/lib/work-resource.ts';

const account = /^(?:your[-_]account|your_id|demo_only)$|@example\.(?:org|com|net)$/i;
// 只收录模板独有的短句，避免把「Experience」「Interests」等常用标题当成示例。
const fieldPlaceholders = new Set([
  '你的姓名', '小节标题', '文章标题', '项目标题', '独立子页', '职务或学习方向 · 所在机构',
  '浏览器和搜索结果使用的个人简介。', '写一句话说明解决的问题、自己的工作或主要结果。',
  '可选，写一句显示在博客列表中的摘要。', '可选，显示在子页标题下。', '我负责……', 'Example preferences',
]);
const templatePhrases = [
  '第一段介绍你在做什么，以及你最关心的问题', '这里写想补充的经历或研究背景',
  '这里写一段介绍、近期动态', '这里写正文。首页的简介末尾', '在这里说明方法、证据、局限',
  '这里写项目详情。', '这里写开头。标题和日期由页面自动显示', '成果或奖项名称',
  '没有第四列时各处都使用这段说明', '在这里说明具体职责及完成的工作', '学校 | 学位与专业',
];
const templateNotes = [
  '我会反复看一部电影里最安静的几分钟', '我喜欢靠地形认路的游戏', '看比赛时我喜欢留意无球队员',
  '每次进站前我都会猜车队', '这里可以写一段完整的观影偏好',
];
const normalize = text => (text ?? '').replace(/\s+/g, ' ').trim();

/** 从已经校验的演示简介和履历提取标识。空模板无需保留任何演示人物或单独的词表。 */
export function exampleIdentity(examples) {
  const profile = examples.get('about')?.[0]?.data;
  const accounts = new Set(Object.values(profile?.contacts ?? {}).map(value => value.toLowerCase()));
  const names = new Set();
  if (profile?.title && !/^(?:about(?: me)?|introduction)$/i.test(profile.title)) names.add(profile.title);
  for (const { data, body, file } of examples.get('aboutSections') ?? []) {
    if (data.format !== 'records' || data.draft) continue;
    for (const { title } of parseProfileRows(body, file)) {
      // 学校可能只在正文里使用简称。其余履历只取完整的多词名称，避免命中普通单词。
      if (/\s/.test(title)) names.add(title.replace(/\s+(?:University|College)$/i, ''));
    }
  }
  const patterns = [...names].map(name => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const pattern = patterns.length ? new RegExp('(?<!\\w)(?:' + patterns.join('|') + ')(?!\\w)', 'i') : null;
  return { accounts, pattern };
}

/** 只检查实际展示的文字和链接，跳过 HTML 注释及作为教学示例的代码。 */
function prose(body) {
  const text = [], links = [];
  function visit(node) {
    if (node.tagName === 'code' || node.tagName === 'pre') return;
    if (node.type === 'text') text.push(node.value);
    if (node.tagName === 'a' && /^https?:\/\//i.test(node.properties.href)) {
      links.push(node.properties.href);
    }
    for (const child of node.children ?? []) visit(child);
  }
  visit(markdownToHast(body));
  return { text: normalize(text.join(' ')), links };
}

/** 项目资源的检索页判定与卡片提示共用规则。普通正文中的检索引用可以是作者本意。 */
function checkLink(url, field, warnings, resource) {
  if (!URL.canParse(url)) return;
  const { hostname, pathname } = new URL(url);
  if (/^(?:www\.)?example\.(?:org|com|net)$/i.test(hostname) ||
      /^\/(?:datasets\/)?(?:your-name|your-account|USERNAME)\//.test(pathname)) {
    warnings.add(field + ' 仍使用示例网址，请换成真实地址或移除该链接。');
  } else if (resource && describeWorkResource({ url }, { searchHint: 'search', externalLink: '' }).hint) {
    warnings.add(field + ' 指向检索页，请核对是否需要改为项目、论文或数据集的直达链接。');
  }
}

/**
 * 检查示例残留。只比较同类演示条目，常用栏目名称或相同文件名本身不构成残留。
 * @param {{type:string,data:object,body?:string,examples?:Array<{data:object,body:string}>,identity?:ReturnType<typeof exampleIdentity>}} entry 当前条目、同类示例和演示身份
 * @returns {string[]} 可供作者逐项核对的字段和修改建议
 */
export function exampleWarnings({ type, data, body = '', examples = [], identity }) {
  const warnings = new Set();
  if (type === 'about' && data.sample) {
    warnings.add('简介仍为 sample: true。请核对姓名、联系方式与履历，确认可公开后改为 sample: false。');
  }
  const contacts = Object.entries(data.contacts ?? {}).filter(([, value]) =>
    account.test(value) || identity?.accounts.has(value.toLowerCase()));
  if (contacts.length) {
    warnings.add(contacts.map(([key]) => 'contacts.' + key).join('、') + ' 仍是示例联系方式，请替换或删除。');
  }
  const fields = ['title', 'description', 'summary', 'role', 'contribution', 'portraitAlt']
    .filter(key => fieldPlaceholders.has(data[key]) || (data[key] && identity?.pattern?.test(data[key])));
  if (fields.length) warnings.add(fields.join('、') + ' 疑似保留了示例资料或模板文字，请替换成自己的内容。');

  const { text, links } = prose(body);
  const source = normalize(body);
  if (text && examples.some(item => (source.length >= 32 || item.data.title === data.title) && normalize(item.body) === source)) {
    warnings.add('正文与演示内容相同，请替换正文，或将尚未写好的条目留作草稿。');
  } else if (identity?.pattern?.test(text) || templatePhrases.some(phrase => text.includes(phrase)) ||
      /^(?:Example (?:reading note|essay)\.|This (?:is a )?fictional (?:paper draft|proposal|prototype)\b)/i.test(text)) {
    warnings.add('正文中疑似保留了示例资料或模板说明，请核对并改写相应段落。');
  }

  if (data.topics?.length) {
    const notes = new Set(examples.flatMap(item => (item.data.topics ?? []).map(topic => normalize(topic.note))));
    const topics = data.topics.flatMap(({ note }, i) =>
      templateNotes.some(start => note.startsWith(start)) || notes.has(normalize(note)) ? ['topics[' + (i + 1) + '].note'] : []);
    if (topics.length) warnings.add(topics.join('、') + ' 仍为示例偏好，请改写或移除对应条目。');
  }

  for (const [i, link] of (data.links ?? []).entries()) checkLink(link.url, 'links[' + (i + 1) + '].url', warnings, true);
  for (const url of links) checkLink(url, '正文链接', warnings, false);
  return [...warnings];
}
