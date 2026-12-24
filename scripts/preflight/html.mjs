/** 离线清单只输出静态文本。标题、路径和诊断来自作者资料，不能直接当作标签或链接。 */
const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const text = value => String(value ?? '').replace(/[&<>"']/g, char => entities[char]);

const groups = [
  ['added', '即将公开'],
  ['updated', '更新'],
  ['removed', '撤下'],
  ['drafts', '仍为草稿'],
  ['excluded', '未纳入本次展示'],
];

/** 同名条目可以来自不同目录。始终保留文件位置，网址和备注按需显示。 */
function entryRow({ title, file, url, note }) {
  return `<li class="entry">
    <div><strong>${text(title || file)}</strong>${note ? `<p>${text(note)}</p>` : ''}</div>
    <div>${title ? `<code>${text(file)}</code>` : ''}${url ? `<code class="url">${text(url)}</code>` : ''}</div>
  </li>`;
}

/** 仅展开有内容的明细。汇总仍会显示各类零值。 */
function section(label, rows, row, tone = '') {
  if (!rows.length) return '';
  return `<section class="${tone}"><h2>${label} <small>${rows.length}</small></h2>
    <ol>${rows.map(row).join('')}</ol></section>`;
}

const styles = `
  :root { --ink:#183c34; --muted:#52655d; --gold:#856325; --rule:#d7dbcf; --red:#933c2d }
  * { box-sizing:border-box }
  body { margin:0; background:#edeee7; color:var(--ink); overflow-wrap:anywhere;
    font:16px/1.65 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif }
  article { max-width:1000px; margin:36px auto; background:#fffef9; border:1px solid var(--rule) }
  header,main,footer { padding-inline:clamp(20px,5vw,64px) }
  header { background:#14382f; color:#fffdf2; padding-block:30px 34px; border-top:4px solid #c39d57 }
  .brand,.title,.sources,.totals,h2 { display:flex; align-items:center; gap:12px; flex-wrap:wrap }
  .brand,.title { justify-content:space-between }
  .brand { font-size:13px; letter-spacing:.08em; color:#edd199 }
  .brand span { display:flex; align-items:center; gap:10px }
  .brand svg { flex:none; width:25px; height:25px }
  h1,h2,p,ol,dl,dd { margin:0 }
  h1,h2,dd { font-family:Georgia,"Songti SC","Noto Serif CJK SC",serif }
  h1 { font-size:clamp(32px,5vw,46px); line-height:1.28; letter-spacing:.04em }
  .title { margin-block:25px 12px }
  .status { color:#f5ddae; font-size:17px }
  .sources { gap:8px 24px; padding-top:16px; border-top:1px solid #ffffff35; color:#d2dfd7; font-size:14px }
  .sources b { font-weight:500; color:#fffdf2; margin-right:6px }
  .sources span:first-child { margin-right:auto }
  .totals { display:grid; grid-template-columns:repeat(4,1fr); gap:0; padding-block:28px 20px }
  .totals div { padding-inline:clamp(8px,3vw,32px); border-left:1px solid var(--rule) }
  .totals div:first-child { padding-left:0; border:none }
  dt,footer,.entry p,.rest { color:var(--muted); font-size:14px }
  dd { font-size:32px; line-height:1.25; font-variant-numeric:tabular-nums }
  .rest { padding-bottom:20px }
  section { margin-bottom:28px; border-top:1px solid var(--ink) }
  h2 { font-size:21px; margin-block:14px 8px; break-after:avoid }
  small { font:600 14px/1.5 system-ui,sans-serif; color:var(--muted) }
  .error,.review { border-color:currentColor }
  .error { color:var(--red) }
  .review { color:var(--gold) }
  ol { counter-reset:row; list-style:none; padding:0; color:var(--ink) }
  li { padding-block:12px; break-inside:avoid; border-top:1px solid var(--rule) }
  .message { counter-increment:row; display:flex; gap:14px; white-space:pre-wrap }
  .message::before { content:counter(row,decimal-leading-zero); flex:0 0 1.5em; white-space:nowrap; font:14px/1.9 Georgia,serif; font-variant-numeric:lining-nums tabular-nums; color:var(--gold) }
  .entry { display:grid; grid-template-columns:minmax(0,2fr) minmax(0,3fr); gap:6px 32px }
  code { display:block; font:14px/1.7 ui-monospace,Menlo,Consolas,monospace }
  .url { color:var(--muted) }
  footer { padding-block:20px 26px; border-top:1px solid var(--rule) }
  footer code { display:inline }
  @media (max-width:700px) {
    article { margin:0; border-width:0 }
    header { padding-block:18px 24px }
    .brand { font-size:12px; letter-spacing:0 }
    .title { margin-block:18px; gap:6px }
    .sources span:first-child,.title h1 { width:100% }
    .sources { gap:6px 15px }
    .entry { grid-template-columns:minmax(0,1fr) }
    .totals { grid-template-columns:repeat(2,1fr); row-gap:16px }
    .totals div:nth-child(odd) { padding-left:0; border:0 }
  }
  @media print {
    @page { margin:15mm }
    body,header,article { background:white; color:#152e27; margin:0; border:0; font-size:10pt }
    header,main,footer { padding:0 }
    .brand,.status,.sources,.sources b { color:inherit }
    .title { margin:8pt 0 }
    h1 { font-size:24pt }
    h2 { font-size:14pt; margin-block:6pt }
    .sources,.totals,footer { padding-block:8pt; border-top:1px solid var(--rule) }
    .sources span:first-child,.title h1 { width:auto }
    .totals { grid-template-columns:repeat(4,1fr) }
    dd { font-size:18pt }
    .entry { grid-template-columns:minmax(0,2fr) minmax(0,3fr) }
    li { padding-block:6pt }
    dt,footer,.entry p,.rest,code,.sources { font-size:9pt }
    section { margin-bottom:12pt }
  }
`;

/**
 * 将同一份命令行预检结果排成中文清单。不读写磁盘，不请求网络，打印时保持明细可见。
 * @param {object} report 已完成对比的本机清单，包含基线、三个栏目来源、分类条目和诊断。
 * @returns {string} 可直接保存为 UTF-8 的独立 HTML 文档。
 */
export function renderHtml(report) {
  const { base, sources, errors, warnings, retired, settings, unchanged, excluded } = report;
  const status = errors.length ? `请先修复 ${errors.length} 个问题`
    : warnings.length || retired.length ? '请核对下方提示' : '未发现阻止发布的问题';
  const source = key => sources[key] === 'real' ? '正式' : sources[key] === 'demo' ? '演示' : '待确认';
  const message = value => `<li class="message">${text(value)}</li>`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="format-detection" content="telephone=no,email=no,address=no,date=no,url=no">
  <meta name="robots" content="noindex,nofollow">
  <title>发布前清单 · 本机预检</title>
  <style>${styles}</style>
</head>
<body>
<article>
  <header>
    <div class="brand"><span><svg viewBox="0 0 30 30" fill="none" stroke="currentColor" aria-hidden="true">
      <path d="M15 1 29 15 15 29 1 15Z M15 0V30 M0 15H30"/>
      <path d="M15 4 17 13 26 15 17 17 15 26 13 17 4 15 13 13Z" fill="currentColor"/>
    </svg>Three Worlds, One Universe</span>本机预检 · 只读</div>
    <div class="title"><h1>发布前清单</h1><strong class="status">${status}</strong></div>
    <div class="sources"><span><b>对照版本</b>${text(base)}</span>
      <span><b>Home</b>${source('home')}</span><span><b>Work</b>${source('work')}</span><span><b>Blog</b>${source('blog')}</span>
    </div>
  </header>
  <main>
    <dl class="totals">${groups.slice(0, 4).map(([key, label]) =>
      `<div><dt>${label}</dt><dd>${report[key].length}</dd></div>`).join('')}</dl>
    <p class="rest">保持不变 ${text(unchanged)} 项 · 未纳入展示 ${excluded.length} 项</p>
    ${section('必须修复', errors, message, 'error')}
    ${section('将失效的网址', retired, message, 'review')}
    ${section('请核对', warnings, message, 'review')}
    ${section('设置变动', settings, message)}
    ${groups.map(([key, label]) => section(label, report[key], entryRow)).join('')}
  </main>
  <footer>清单反映本机工作区与对照版本的差异，不能代表线上状态。未扫描 <code>drafts/</code> 私人草稿区。预检不会上传或发布任何文件。</footer>
</article>
</body>
</html>\n`;
}
