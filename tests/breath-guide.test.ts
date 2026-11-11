import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createBreathGuide, BREATH_PHASE_LABELS, SLEEP_PHASES } from '../src/ui/breath-guide';
import type { BreathPhase } from '../src/ui/breath-guide';

describe('呼吸相位文案', () => {
  it('三种相位各有引导文字', () => {
    expect(BREATH_PHASE_LABELS.in).toContain('吸');
    expect(BREATH_PHASE_LABELS.hold).toContain('屏');
    expect(BREATH_PHASE_LABELS.out).toContain('呼');
    expect(Object.keys(BREATH_PHASE_LABELS).length).toBe(3);
  });

  it('助眠节律常量为 4-7-8 秒', () => {
    expect(SLEEP_PHASES.map(p => p.sec)).toEqual([4, 7, 8]);
    expect(SLEEP_PHASES.map(p => p.phase)).toEqual<BreathPhase[]>(['in', 'hold', 'out']);
  });
});

describe('createBreathGuide 自定义节律', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] }));
  afterEach(() => vi.useRealTimers());

  it('默认节律 4-4-6：启动即 in，4 秒后 hold，再 4 秒后 out，再 6 秒回到 in', () => {
    const phases: BreathPhase[] = [];
    const guide = createBreathGuide((phase) => phases.push(phase));
    guide.start();
    expect(phases[0]).toBe('in');
    vi.advanceTimersByTime(4001);
    expect(phases).toContain('hold');
    vi.advanceTimersByTime(4001);
    expect(phases).toContain('out');
    vi.advanceTimersByTime(6001);
    expect(phases[phases.length - 1]).toBe('in');   // 循环
    guide.stop();
  });

  it('传入 4-7-8 时按自定义时长切换', () => {
    const phases: BreathPhase[] = [];
    const guide = createBreathGuide((phase) => phases.push(phase), undefined, SLEEP_PHASES);
    guide.start();
    expect(phases[0]).toBe('in');
    vi.advanceTimersByTime(4001);
    expect(phases).toContain('hold');
    vi.advanceTimersByTime(7001);
    expect(phases).toContain('out');
    guide.stop();
  });

  it('stop 后不再产生新相位', () => {
    const phases: BreathPhase[] = [];
    const guide = createBreathGuide((phase) => phases.push(phase));
    guide.start();
    guide.stop();
    const count = phases.length;
    vi.advanceTimersByTime(20_000);
    expect(phases.length).toBe(count);
  });

  it('onTick 报告经过秒数', () => {
    const ticks: number[] = [];
    const guide = createBreathGuide(() => {}, (s) => ticks.push(s));
    guide.start();
    vi.advanceTimersByTime(3100);
    expect(ticks[ticks.length - 1]).toBeGreaterThanOrEqual(2);
    guide.stop();
  });

  it('pause/resume：暂停 30 秒后恢复，elapsed 不归零且相位连续（切屏往返计时不变）', () => {
    const ticks: number[] = [];
    const guide = createBreathGuide(() => {}, (s) => ticks.push(s));
    guide.start();
    vi.advanceTimersByTime(5000);            // 进行 5 秒
    guide.pause();
    vi.advanceTimersByTime(30_000);          // 暂停 30 秒（切到别的 App）
    guide.resume();
    vi.advanceTimersByTime(1000);            // 恢复后再走 1 秒
    expect(ticks[ticks.length - 1]).toBe(6); // elapsed = 5 + 1，不含暂停的 30 秒
    guide.stop();
  });

  it('pause 时停止产生 tick；未 start 的 pause/resume 安全无操作', () => {
    const ticks: number[] = [];
    const guide = createBreathGuide(() => {}, (s) => ticks.push(s));
    guide.pause();                            // 未 start：不抛错
    guide.resume();
    guide.start();
    guide.pause();
    const n = ticks.length;
    vi.advanceTimersByTime(10_000);
    expect(ticks.length).toBe(n);             // 暂停期间无 tick
    guide.stop();
  });
});
