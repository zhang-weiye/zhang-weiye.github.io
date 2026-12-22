/**
 * 五段时长均为毫秒。收拢和展开由浏览器动画执行，中央三段共用连续的转轴。
 * 两个入口共用同一条空间轨迹，按各自的节拍计算换画点，避免靠固定计时器切图。
 */
function timeline(gather: number, pull: number, shift: number, back: number, reveal: number) {
  return {
    gather, pull, shift, back, reveal,
    cutAt: pull + shift / 2,
    returnAt: pull + shift,
    turnTime: pull + shift + back,
  } as const;
}

/** 顶栏快速访问内容，点击原画保留完整演出。主画点按确认与资源准备并行。 */
export const worldTiming = {
  navigation: timeline(200, 190, 250, 200, 360),
  portal: timeline(320, 300, 380, 320, 580),
} as const;

export type WorldTempo = keyof typeof worldTiming;
const unit = (t: number) => Math.max(0, Math.min(t, 1));
const smooth = (t: number) => t * t * (3 - 2 * t);
const smoother = (t: number) => t * t * t * (10 + t * (6 * t - 15));

/**
 * 根据自移入起算的毫秒数求位移比例和累计角度。位置在中心停住，
 * 24° 贯穿行程，余下的 96° 集中在中心换画段，方向由调用方决定。
 */
export function wheelPose(elapsed: number, timing: (typeof worldTiming)[WorldTempo]) {
  const pull = unit(elapsed / timing.pull);
  const shift = unit((elapsed - timing.pull) / timing.shift);
  const back = unit((elapsed - timing.returnAt) / timing.back);
  const travel = smooth(pull) - smooth(back);
  const degrees = 24 * smooth(unit(elapsed / timing.turnTime)) + 96 * smoother(shift);
  return { travel, degrees };
}
