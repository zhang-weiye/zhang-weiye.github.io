/** 入口顺序中的下一页顺时针转一格，上一页逆时针转一格。 */
export type Direction = 1 | -1;
/** 目标主题与已经解码的图片。只有常驻主画会被插入页面。 */
export type Painting = { world: string; image: HTMLImageElement };

// The centre beat belongs to the gear, not to the router. The face keeps
// turning as the translation comes to rest and accelerates out of the notch.
const gatherTime = 320;
const pullTime = 300;
const shiftTime = 380;
const returnTime = 320;
const revealTime = 580;
const returnAt = pullTime + shiftTime;
const cutAt = pullTime + shiftTime / 2;
const turnTime = returnAt + returnTime;
const gather = 'cubic-bezier(.32, .76, .70, .84)'; // applied in reverse
const reveal = 'cubic-bezier(.20, .39, .33, 1)';
const unit = (t: number) => Math.max(0, Math.min(t, 1));
const smooth = (t: number) => t * t * (3 - 2 * t);
const smoother = (t: number) => t * t * t * (10 + t * (6 * t - 15));

/**
 * 计算从移入开始至归位的连续位置与角度。中心换画时角度保持推进。
 * @param elapsed 当前行程经过的毫秒数。
 * @returns travel 为从停靠位向中央移动的比例，degrees 为累计转角。
 */
function wheelPose(elapsed: number) {
  const pull = unit(elapsed / pullTime);
  const shift = unit((elapsed - pullTime) / shiftTime);
  const back = unit((elapsed - returnAt) / returnTime);
  // The position holds precisely at the hub. Of the 120 degrees, 24 carry
  // through the whole journey and 96 accelerate through the central cut.
  const travel = smooth(pull) - smooth(back);
  const degrees = 24 * smooth(elapsed / turnTime) + 96 * smoother(shift);
  return { travel, degrees };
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
 * @param target 省略时只收拢当前文字和背景，传入时完成转动与展开。
 * @returns finished 跟随当前方向，rewind 让收拢倒放，dispose 可重复调用以清理动效。
 */
export function moveWorld(direction: Direction, target?: Painting) {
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
      if (!document.hidden) elapsed += Math.min(50, Math.max(0, now - (lastFrame ?? now)));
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
      const { travel, degrees } = wheelPose(elapsed);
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

    for (const layer of body.querySelectorAll<HTMLElement>(
      '.hero-margin, .hero-heading, .page-content, .about-sections',
    )) {
      const rect = layer.getBoundingClientRect();
      const origin = `${x - rect.left}px ${y - rect.top}px`;
      const top = Math.max(-24, field.top - rect.top);
      const bottom = Math.max(-8, rect.bottom - screen.bottom);
      const clip = `inset(${top}px -8px ${bottom}px -8px)`;
      const extentY = Math.max(Math.abs(y - rect.top - top), Math.abs(rect.bottom - bottom - y));
      const rim = Math.min(1, radius / Math.hypot(x - rect.left, extentY));
      run(layer, [
        { transform: `scale(${rim})`, transformOrigin: origin, clipPath: clip, opacity: 0 },
        { transform: 'scale(1)', transformOrigin: origin, clipPath: clip, opacity: 1 },
      ], entering ? revealTime : gatherTime, {
        direction: entering ? 'normal' : 'reverse', easing: entering ? reveal : gather,
      });

      // Fade the mobile reading surface separately so no rectangle follows the type.
      const backgroundColor = getComputedStyle(layer).backgroundColor;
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
