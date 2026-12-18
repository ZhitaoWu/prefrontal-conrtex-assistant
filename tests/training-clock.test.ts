import { describe, expect, it } from 'vitest';
import { createTrainingClock } from '../src/core/training-clock';

describe('训练计时与离屏规则', () => {
  it('引导只累计前台时间，多次切屏和重复事件不会重复累计', () => {
    let now = 0;
    const clock = createTrainingClock(() => now);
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

  it('暂停后即使前台时间推进也不累计，直到明确恢复', () => {
    let now = 0;
    const clock = createTrainingClock(() => now);
    now = 12_500;
    clock.setVisible(false);
    now += 600_000;
    expect(clock.elapsedSec()).toBe(12.5);
    clock.setVisible(true);
    now += 500;
    expect(clock.elapsedSec()).toBe(13);
  });

  it('引导从隐藏状态开始时不累计后台时长', () => {
    let now = 0;
    const clock = createTrainingClock(() => now);
    clock.setVisible(false);
    now = 60_000;
    expect(clock.elapsedSec()).toBe(0);
    clock.setVisible(true);
    now += 1000;
    expect(clock.elapsedSec()).toBe(1);
  });
});
