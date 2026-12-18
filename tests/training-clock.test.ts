import { describe, expect, it } from 'vitest';
import { createTrainingClock } from '../src/core/training-clock';

describe('训练计时与离屏规则', () => {
  it('引导只累计前台时间，多次切屏和重复事件不会重复累计', () => {
    let now = 0;
    const clock = createTrainingClock('guided', () => now, () => now);
    now = 20_000;
    clock.setVisible(false);
    now += 300_000;
    clock.setVisible(false);
    expect(clock.elapsedSec()).toBe(20);
    clock.setVisible(true);
    clock.setVisible(true);
    now += 10_000;
    clock.setVisible(false);
    now += 60_000;
    expect(clock.elapsedSec()).toBe(30);
    clock.setVisible(true);
    now += 5_000;
    expect(clock.elapsedSec()).toBe(35);
  });

  it('实战切屏后继续累计，不依赖计时回调被执行', () => {
    let now = 0;
    const clock = createTrainingClock('real', () => now, () => now);
    now = 20_000;
    clock.setVisible(false);
    now += 300_000;
    expect(clock.elapsedSec()).toBe(320);
    clock.setVisible(true);
    expect(clock.elapsedSec()).toBe(320);
  });

  it('系统休眠期间单调时钟不推进，实战仍按自然经过时间校准', () => {
    let wall = 0;
    let active = 0;
    const clock = createTrainingClock('real', () => wall, () => active);
    wall = active = 10_000;
    clock.setVisible(false);
    wall += 600_000;
    clock.setVisible(true);
    expect(clock.elapsedSec()).toBe(610);
  });

  it('引导从隐藏状态开始时不累计后台时长', () => {
    let now = 0;
    const clock = createTrainingClock('guided', () => now, () => now);
    clock.setVisible(false);
    now = 60_000;
    expect(clock.elapsedSec()).toBe(0);
    clock.setVisible(true);
    now += 1000;
    expect(clock.elapsedSec()).toBe(1);
  });
});
