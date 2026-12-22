/** 两套节奏应改变各段时长，保留中央换画和首尾几何。 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { worldTiming, wheelPose } from '../src/scripts/world-timing.ts';

for (const [name, duration] of [['navigation', 1200], ['portal', 1900]]) {
  const timing = worldTiming[name];
  test(`${name} 在中心换画，归位后再同步展开`, () => {
    assert.equal(timing.gather + timing.turnTime + timing.reveal, duration);
    assert.equal(timing.cutAt, (timing.pull + timing.returnAt) / 2);
    assert.equal(timing.turnTime, timing.returnAt + timing.back);
    assert.deepEqual(wheelPose(0, timing), { travel: 0, degrees: 0 });
    assert.deepEqual(wheelPose(timing.turnTime, timing), { travel: 0, degrees: 120 });
    assert.equal(wheelPose(timing.cutAt, timing).travel, 1);
    assert.ok(Math.abs(wheelPose(timing.cutAt, timing).degrees - 60) < 0.5);
    // 即使换画的那一帧晚到 50ms，主环仍然位于中央。
    assert.equal(wheelPose(timing.cutAt + 50, timing).travel, 1);
  });

  test(`${name} 位移只进退一次，换画前后保持同一旋向`, () => {
    let previous = wheelPose(0, timing);
    for (let t = 1; t <= timing.turnTime; ++t) {
      const pose = wheelPose(t, timing);
      assert.ok(pose.degrees > previous.degrees);
      if (t < timing.pull) assert.ok(pose.travel > previous.travel);
      else if (t <= timing.returnAt) assert.equal(pose.travel, 1);
      else assert.ok(pose.travel < previous.travel);
      previous = pose;
    }
  });
}
