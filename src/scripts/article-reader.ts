/** 阅读增强只在装有目录、插图或代码的详情页初始化。所有跳转均保留原生链接。 */
function enableCopy(button: HTMLButtonElement) {
  const code = button.closest('.code-block')?.querySelector('pre code');
  if (!code) return;
  const label = button.textContent;
  let reset = 0;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      button.textContent = button.dataset.copied!;
    } catch {
      // 非安全来源或用户未允许剪贴板访问时，可直接按系统复制快捷键。
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      button.textContent = button.dataset.manual!;
    }
    reset = window.setTimeout(() => { button.textContent = label; }, 2200);
  });
  button.hidden = false;
}

/** 仅按需放入一张原图。保留新窗口打开和禁用脚本时的原始链接。 */
function enableViewer(viewer: HTMLDialogElement) {
  if (typeof viewer.showModal !== 'function') return;
  const canvas = viewer.querySelector<HTMLElement>('.viewer-canvas')!;
  const caption = viewer.querySelector('figcaption')!;
  const scale = viewer.querySelector<HTMLButtonElement>('.viewer-scale')!;
  let trigger: HTMLAnchorElement | undefined;
  let openingWidth = 0;
  // 窄屏上全宽图与正文几乎一样大。再点一次可放大局部，用触控或方向键平移。
  function zoom(event: MouseEvent) {
    const image = canvas.querySelector('img');
    if (!image?.naturalWidth) return;
    const enlarged = scale.getAttribute('aria-pressed') !== 'true';
    const rect = image.getBoundingClientRect();
    const x = event.target === image ? (event.clientX - rect.left) / rect.width : .5;
    const y = event.target === image ? (event.clientY - rect.top) / rect.height : .5;
    scale.setAttribute('aria-pressed', String(enlarged));
    scale.textContent = enlarged ? '−' : '+';
    if (enlarged) {
      canvas.scrollLeft = x * image.offsetWidth - canvas.clientWidth / 2;
      canvas.scrollTop = y * image.offsetHeight - canvas.clientHeight / 2;
      canvas.focus({ preventScroll: true });
    }
  }
  scale.addEventListener('click', zoom);
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.figure-zoom')) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      const source = link.querySelector('img');
      if (!source) return;
      event.preventDefault();
      trigger = link;
      openingWidth = innerWidth;
      const image = new Image();
      image.alt = source.alt;
      scale.disabled = true;
      image.addEventListener('load', () => {
        if (image.parentNode !== canvas) return;
        image.style.setProperty('--image-ratio', String(image.naturalWidth / image.naturalHeight));
        scale.disabled = false;
      }, { once: true });
      image.src = link.href;
      image.addEventListener('click', zoom);
      canvas.replaceChildren(image);
      caption.textContent = link.parentElement?.querySelector('figcaption')?.textContent ?? '';
      viewer.showModal();
    });
  }
  viewer.querySelector('.viewer-close')?.addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === canvas) viewer.close();
  });
  viewer.addEventListener('close', () => {
    canvas.replaceChildren();
    scale.setAttribute('aria-pressed', 'false');
    scale.textContent = '+';
    trigger?.focus({ preventScroll: true });
    // 横竖屏切换会让上方的段落重新换行。原来的像素位置不再对应这张图。
    if (innerWidth !== openingWidth) trigger?.scrollIntoView({ block: 'center', behavior: 'instant' });
    trigger = undefined;
  });
}

/** 只跟踪目录中的标题。每帧至多测量一次，并仅在章节变化时更新标记。 */
function enableContents(toc: HTMLElement) {
  const details = toc.querySelector('details')!;
  const summary = details.querySelector('summary')!;
  const list = details.querySelector('ol')!;
  const wide = matchMedia('(min-width: 78rem)');
  const mobile = matchMedia('(max-width: 700px), (max-width: 960px) and (max-height: 500px)');
  const sections = Array.from(toc.querySelectorAll('a')).flatMap(link => {
    const heading = document.getElementById(link.getAttribute('href')!.slice(1));
    return heading ? [{ link, heading }] : [];
  });
  if (!sections.length) return;
  const label = document.createElement('span');
  label.className = 'toc-current';
  label.setAttribute('aria-hidden', 'true');
  summary.append(label);
  const byHash = new Map(sections.map(section => [section.link.hash, section]));
  let current: HTMLAnchorElement | undefined;
  let pending = false;
  /** 只移动目录自身的滚动条，读者正在看的正文保持不动。 */
  function revealActive() {
    if (!current || !details.open) return;
    const box = mobile.matches ? list : toc;
    const rect = current.getBoundingClientRect();
    const rail = box.getBoundingClientRect();
    if (rect.bottom > rail.bottom) box.scrollTop += rect.bottom - rail.bottom;
    else if (rect.top < rail.top) box.scrollTop -= rail.top - rect.top;
  }
  function update() {
    pending = false;
    if (!mobile.matches && (!wide.matches || !details.open)) return;
    const threshold = Math.max(72, Math.min(innerHeight * .24, 160));
    const atBottom = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1;
    let index = atBottom ? sections.length - 1 : 0;
    let last = sections.length - 1;
    while (index < last) {
      const mid = Math.ceil((index + last) / 2);
      if (sections[mid].heading.getBoundingClientRect().top <= threshold) index = mid;
      else last = mid - 1;
    }
    // 靠近页底时多个标题可能同时可见，优先标记刚刚点击的目标。
    const target = byHash.get(location.hash);
    const top = target?.heading.getBoundingClientRect().top;
    const beforeStart = mobile.matches && !atBottom && index === 0 && sections[0].heading.getBoundingClientRect().top > threshold;
    const active = beforeStart ? undefined :
      target && top != null && top >= 0 && (top <= threshold || atBottom) ? target.link : sections[index].link;
    if (active === current) return;
    current?.removeAttribute('aria-current');
    active?.setAttribute('aria-current', 'location');
    current = active;
    label.textContent = mobile.matches ? active?.textContent ?? '' : '';
    revealActive();
  }
  function schedule() {
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }
  function adjust() {
    details.open = wide.matches;
    current?.removeAttribute('aria-current');
    current = undefined;
    label.textContent = '';
    schedule();
  }
  wide.addEventListener('change', adjust);
  mobile.addEventListener('change', adjust);
  details.addEventListener('toggle', () => {
    if (details.open && mobile.matches) {
      if (list.getBoundingClientRect().bottom > innerHeight) toc.scrollIntoView({ block: 'start' });
      revealActive();
    }
    schedule();
  });
  toc.addEventListener('click', event => {
    if (!wide.matches && event.target instanceof Element && event.target.closest('a')) details.open = false;
  });
  document.addEventListener('click', event => {
    if (mobile.matches && details.open && event.target instanceof Node && !toc.contains(event.target)) details.open = false;
  });
  // 触屏展开原生 details 时，键盘焦点有时仍留在正文。让打开的目录接收 Esc，
  // 同时给正在使用的输入法、图片查看器和其他已处理按键的控件让路。
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !details.open || !mobile.matches ||
        event.defaultPrevented || event.isComposing || document.querySelector('dialog[open]')) return;
    details.open = false;
    summary.focus({ preventScroll: true });
  });
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  window.addEventListener('hashchange', schedule);
  window.addEventListener('pageshow', schedule);
  adjust();
}

/** 由详情页面异步调用，列表和普通短文不加载本模块。 */
export function initReader() {
  document.querySelectorAll<HTMLButtonElement>('.code-copy').forEach(enableCopy);
  const viewer = document.querySelector<HTMLDialogElement>('.image-viewer');
  if (viewer) enableViewer(viewer);
  const contents = document.querySelector<HTMLElement>('.article-toc');
  if (contents) enableContents(contents);
}
