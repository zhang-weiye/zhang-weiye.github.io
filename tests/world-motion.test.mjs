/** 转场的裁切坐标相对各自的层，先还原到屏幕上再核对实际可见范围。 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { sceneInsets } from '../src/scripts/world-motion.ts';

const stage = { top: 80, right: 1440, bottom: 900, left: 0 };
const heading = { top: 166, right: 936, bottom: 332, left: 96 };
const copy = { top: 342, right: 936, bottom: 2129, left: 96 };

function visibleArea(rect, shared) {
  const inset = sceneInsets(rect, stage, shared);
  return {
    top: rect.top + inset.top, right: rect.right - inset.right,
    bottom: rect.bottom - inset.bottom, left: rect.left + inset.left,
  };
}

test('照片向上跨出正文时，标题与正文共用整个可见舞台，保留左缘叶影', () => {
  const window = visibleArea(copy, true);
  assert.deepEqual(window, visibleArea(heading, true));
  assert.deepEqual(window, stage);
  // 1440 × 900 时，照片从 y=143 开始，旧的 24px 余量只让底部约 27% 可见。
  assert.ok(window.top <= 143 && window.left <= 78 && window.bottom >= 384);
});

test('已滚出视口的正文不随照片缩回画面', () => {
  const scrolled = { ...copy, top: copy.top - 640, bottom: copy.bottom - 640 };
  assert.deepEqual(visibleArea(scrolled, true), stage);
});

test('照片未跨栏时保留原来的阅读区渐变和局部裁切', () => {
  assert.deepEqual(sceneInsets(copy, stage, false), { top: -24, right: -8, bottom: 1229, left: -8 });
  assert.deepEqual(sceneInsets(heading, stage, false), { top: -24, right: -8, bottom: -8, left: -8 });
});
