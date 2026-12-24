import { wheelPose, worldTiming, type WorldTempo } from './world-timing.ts';

/** 入口顺序中的下一页顺时针转一格，上一页逆时针转一格。 */
export type Direction = 1 | -1;
/** 目标主题与已经解码的图片。只有常驻主画会被插入页面。 */
export type Painting = { world: string; image: HTMLImageElement };

const gather = 'cubic-bezier(.32, .76, .70, .84)'; // applied in reverse
const reveal = 'cubic-bezier(.20, .39, .33, 1)';

type Bounds = Pick<DOMRect, 'top' | 'right' | 'bottom' | 'left'>;

/**
 * 把可见舞台换算到各层的局部坐标。首屏照片从正文跨到标题，两层须共用
 * 同一窗口和纵向跨度，收拢与展开时才能保留整张照片及超出左缘的叶影。
 */
export function sceneInsets(rect: Bounds, stage: Bounds, shared: boolean) {
  const top = stage.top - rect.top;
  const bottom = rect.bottom - stage.bottom;
  return shared
    ? { top, right: rect.right - stage.right, bottom, left: stage.left - rect.left }
    : { top: Math.max(-24, top), right: -8, bottom: Math.max(-8, bottom), left: -8 };
}

// At rest the rotor is the measured perimeter, excluding the transparent file margins.
// Never derive the reveal centre from a rotated image's bounding box.
function measureDock(rotor: HTMLElement) {
  const rim = rotor.getBoundingClientRect();
  return { x: rim.left + rim.width / 2, y: rim.top + rim.height / 2, radius: rim.width / 2 };
}

/**
 * 运行退出或进入阶段。页面导航由 world-navigation.ts 处理。
 * @param direction 一次切换的方向。
 * @param tempo 在导航开始时选定，跨页面交换保持不变。
 * @param target 省略时只收拢当前文字和背景，传入时完成转动与展开。
 * @returns finished 跟随当前方向，rewind 撤回收拢，expedite 加快改选时的余程，dispose 清理动效。
 */
export function moveWorld(direction: Direction, tempo: WorldTempo, target?: Painting) {
  const timing = worldTiming[tempo];
  const { gather: gatherTime, reveal: revealTime, cutAt, turnTime } = timing;
  // 已经交换页面时不能跳过归位。再次选择后只加快剩余行程，不叠加多次点击的倍率。
  const catchUpRate = tempo === 'portal' ? 1.75 : 1.4;
  let expedited = false;
  let turnRate = 1;
  const body = document.body;
  const board = body.querySelector<HTMLElement>('.hero-artboard')!;
  const art = board.querySelector<HTMLImageElement>('.hero-art')!;
  const rotor = board.querySelector<HTMLElement>('.hero-rotor')!;
  const sky = body.querySelector<HTMLElement>('.hero-sky')!;
  const backdrop = body.querySelector<HTMLElement>('.hero-backdrop')!;
  const animations: Animation[] = [];
  let frame = 0;
  let lastFrame: number | undefined;

  // 浏览器在后台会停发动画帧。恢复后接着上次进度播放，避免补算整段后台时间。
  function syncVisibility() {
    lastFrame = undefined;
    for (const animation of animations) {
      if (document.hidden && animation.playState === 'running') animation.pause();
      else if (!document.hidden && animation.playState === 'paused') animation.play();
    }
  }
  document.addEventListener('visibilitychange', syncVisibility);
  let disposed = false;
  let changed = false;
  let finishTurn: (() => void) | undefined;

  function run(node: Element, frames: Keyframe[], duration: number,
               options: KeyframeAnimationOptions = {}) {
    const animation = node.animate(frames, { duration, fill: 'both', ...options });
    if (expedited) animation.playbackRate = catchUpRate;
    if (document.hidden) animation.pause();
    animations.push(animation);
  }

  function changePaint() {
    if (!target || changed) return;
    // Both resources are decoded. Change the one attached image and its registration
    // in the same frame, without detaching the board or blending a second disk.
    board.dataset.paint = target.world;
    art.src = target.image.src;
    changed = true;
  }

  function turn(resolve: () => void) {
    finishTurn = resolve;
    const { x, y, radius } = measureDock(rotor);
    const field = backdrop.getBoundingClientRect();
    const dx = field.left + field.width / 2 - x;
    const dy = field.top * .68 + field.height / 2 - y;
    const scale = Math.min(field.height * .57, field.width * .66) / (2 * radius);
    let elapsed = 0;
    function tick(now: number) {
      // 低帧率下允许适当延长行程，每帧最多推进 50 ms，保留中心换画的节拍。
      if (!document.hidden) {
        const dt = Math.max(0, now - (lastFrame ?? now));
        if (expedited) turnRate = Math.min(catchUpRate, turnRate + (catchUpRate - 1) * dt / 100);
        elapsed += Math.min(50, dt * turnRate);
      }
      lastFrame = now;
      if (elapsed >= cutAt) changePaint();
      if (elapsed >= turnTime) {
        // The resting CSS is the endpoint. No animation or transform is left to
        // cancel on the artwork when the reveal ends.
        rotor.style.removeProperty('transform');
        frame = 0;
        resolve();
        return;
      }
      const { travel, degrees } = wheelPose(elapsed, timing);
      const angle = direction * (degrees - (changed ? 120 : 0));
      rotor.style.transform = `translate3d(-50%, -50%, 0) translate3d(${dx * travel}px, ${dy * travel}px, 0)
        rotate(${angle}deg) scale(${1 + (scale - 1) * travel})`;
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  function animateScene(entering: boolean) {
    const { x, y, radius } = measureDock(rotor);
    const screen = sky.getBoundingClientRect();
    const field = backdrop.getBoundingClientRect();
    const stage = { top: field.top, right: screen.right, bottom: screen.bottom, left: screen.left };
    const portrait = body.querySelector('.profile-intro > .profile-portrait');
    const spansHeading = portrait && getComputedStyle(portrait).position === 'absolute';
    // 先读齐布局再启动动画，避免每写一层动画又为下一层强制刷新样式。
    const layers = Array.from(body.querySelectorAll<HTMLElement>(
      '.hero-margin, .hero-heading, .page-content, .about-sections',
    ), layer => ({
      layer, rect: layer.getBoundingClientRect(), backgroundColor: getComputedStyle(layer).backgroundColor,
    }));
    if (entering) {
      const cx = x - screen.left;
      const cy = y - screen.top;
      const farX = Math.max(cx, screen.width - cx);
      const farY = Math.max(cy, screen.height - cy);
      const circle = (r: number) => ({ clipPath: `circle(${r}px at ${cx}px ${cy}px)` });
      run(sky, [circle(radius), circle(Math.hypot(farX, farY) + 2)], revealTime, { easing: reveal });
      // One cut at docking. Only the base colour and copy animate from here.
      backdrop.style.opacity = '1';
    } else {
      for (const layer of [sky, backdrop]) {
        run(layer, [{ opacity: 1 }, { opacity: 0 }], gatherTime, { easing: 'cubic-bezier(.31, .12, .60, 1)' });
      }
    }

    for (const { layer, rect, backgroundColor } of layers) {
      const origin = `${x - rect.left}px ${y - rect.top}px`;
      const shared = !!spansHeading && layer.matches('.hero-heading, .page-content');
      const { top, right, bottom, left } = sceneInsets(rect, stage, shared);
      const clip = `inset(${top}px ${right}px ${bottom}px ${left}px)`;
      const extentY = Math.max(Math.abs(y - rect.top - top), Math.abs(rect.bottom - bottom - y));
      const rim = Math.min(1, radius / Math.hypot(x - rect.left, extentY));
      run(layer, [
        { transform: `scale(${rim})`, transformOrigin: origin, clipPath: clip, opacity: 0 },
        { transform: 'scale(1)', transformOrigin: origin, clipPath: clip, opacity: 1 },
      ], entering ? revealTime : gatherTime, {
        direction: entering ? 'normal' : 'reverse', easing: entering ? reveal : gather,
      });

      // Fade the mobile reading surface separately so no rectangle follows the type.
      if (backgroundColor !== 'rgba(0, 0, 0, 0)') {
        const options: KeyframeAnimationOptions = {
          direction: entering ? 'reverse' : 'normal', delay: entering ? revealTime - 100 : 0,
        };
        run(layer, [{ backgroundColor }, { backgroundColor: 'transparent' }], 100, options);
        run(layer, [{ opacity: 1 }, { opacity: 0 }], 100, { ...options, pseudoElement: '::before' });
      }
    }
    return Promise.allSettled(animations.map(animation => animation.finished));
  }

  body.dataset.crossing = target ? 'release' : 'gather';
  let finished = target
    ? new Promise<void>(turn).then(() => disposed ? undefined : animateScene(true))
    : animateScene(false);
  return {
    get finished() { return finished; },
    expedite() {
      if (disposed || !target || expedited) return;
      expedited = true;
      // 若已经开始展开，让文字、背景和手机阅读底色在同一帧同步变速。
      for (const animation of animations) {
        if (animation.playState !== 'finished') animation.updatePlaybackRate(catchUpRate);
      }
    },
    rewind() {
      if (!target && !disposed) {
        for (const animation of animations) animation.reverse();
        finished = Promise.allSettled(animations.map(animation => animation.finished));
      }
      return finished;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      document.removeEventListener('visibilitychange', syncVisibility);
      if (frame) {
        cancelAnimationFrame(frame);
        changePaint();
        rotor.style.removeProperty('transform');
        finishTurn?.();
      }
      animations.forEach(animation => animation.cancel());
      backdrop.style.removeProperty('opacity');
      delete body.dataset.crossing;
    },
  };
}
