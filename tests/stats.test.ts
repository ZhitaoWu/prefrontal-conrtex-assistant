import { describe, it, expect } from 'vitest';
import { rolling7Completion, lapseRestartRate, lapseRestartSummary, foundationAdvice, dailyCounts, urgeSurfSummary } from '../src/core/stats';
import type { LadderSession, Lapse, Foundation, UrgeSurf } from '../src/core/types';

const DAY = 86_400_000;
const NOW = Date.now();

const sess = (daysAgo: number, status: 'completed' | 'abandoned' = 'completed'): LadderSession => ({
  id: `s${daysAgo}${status}`, mode: 'guided', level: 1, plannedSec: 120,
  actualSec: 120, status, startedAt: NOW - daysAgo * DAY, endedAt: NOW - daysAgo * DAY + 120_000,
});

describe('rolling7Completion（7 天滚动完成率，替代连续天数 streak）', () => {
  it('近 7 天每天至少 1 次 completed → 7/7', () => {
    const sessions = [0, 1, 2, 3, 4, 5, 6].map(d => sess(d));
    expect(rolling7Completion(sessions, new Date(NOW))).toBe(1);
  });

  it('abandoned 不算完成；完成日为 0,1,3,5,6 → 5/7', () => {
    const sessions = [sess(0), sess(1), sess(3), sess(2, 'abandoned'), sess(5), sess(6)];
    expect(rolling7Completion(sessions, new Date(NOW))).toBeCloseTo(5 / 7, 5);
  });

  it('8 天前的不计入窗口', () => {
    const sessions = [sess(0), sess(8), sess(9)];
    expect(rolling7Completion(sessions, new Date(NOW))).toBeCloseTo(1 / 7, 5);
  });

  it('空列表返回 0', () => {
    expect(rolling7Completion([], new Date(NOW))).toBe(0);
  });
});

describe('lapseRestartRate（失手后 24h 内重启训练比例）', () => {
  it('每次失手后 24h 内有新会话则计 1 次重启', () => {
    const lapses: Lapse[] = [{ ts: NOW - 3 * DAY, trigger: 'boredom' }, { ts: NOW - 1 * DAY, trigger: 'stress' }];
    const sessions = [sess(2.9), sess(0.5)];  // 失手1(3天前)后0.1天重启；失手2(1天前)后0.5天重启
    expect(lapseRestartRate(lapses, sessions, new Date(NOW))).toBe(1);
  });

  it('失手后 24h 内无会话则不计', () => {
    const lapses: Lapse[] = [{ ts: NOW - 3 * DAY, trigger: 'boredom' }, { ts: NOW - 1 * DAY, trigger: 'stress' }];
    const sessions = [sess(2.9), sess(3)];    // 只有第一次失手被重启
    expect(lapseRestartRate(lapses, sessions, new Date(NOW))).toBe(0.5);
  });

  it('失手发生在会话进行中（会话早于失手开始）不计为重启——锚定 startedAt', () => {
    // 会话 10:00-10:25 进行，失手记录在 10:20：用户失手后并未回来，不应算重启
    const lapseTs = NOW - 2 * DAY;
    const during: LadderSession = {
      ...sess(2.2), startedAt: lapseTs - 5 * 60_000, endedAt: lapseTs + 5 * 60_000,
    };
    expect(lapseRestartRate([{ ts: lapseTs, trigger: 'boredom' }], [during], new Date(NOW))).toBe(0);
    // 失手后新开的会话（startedAt 在失手之后 24h 内）才算重启
    const after: LadderSession = {
      ...sess(1.9), startedAt: lapseTs + 30 * 60_000, endedAt: lapseTs + 35 * 60_000,
    };
    expect(lapseRestartRate([{ ts: lapseTs, trigger: 'boredom' }], [after], new Date(NOW))).toBe(1);
  });

  it('无失手返回 null', () => {
    expect(lapseRestartRate([], [sess(0)], new Date(NOW))).toBeNull();
  });

  it('未满 24 小时独立待观察，即使已重启也不提前进入分母', () => {
    const lapses: Lapse[] = [
      { ts: NOW - 2 * DAY, trigger: 'boredom' },
      { ts: NOW - 3600_000, trigger: 'stress' },
    ];
    expect(lapseRestartSummary(lapses, [sess(1.9), sess(0)], new Date(NOW))).toEqual({
      observed: 1, restarted: 1, pending: 1, rate: 1,
    });
    expect(lapseRestartSummary(lapses.slice(1), [sess(0)], new Date(NOW))).toEqual({
      observed: 0, restarted: 0, pending: 1, rate: null,
    });
  });

  it('恰好满 24 小时进入观察队列，截止时刻重新开始和提前结束均算重启', () => {
    const lapse: Lapse = { ts: NOW - DAY, trigger: 'habit' };
    const atDeadline = { ...sess(0, 'abandoned'), actualSec: 0, endedAt: NOW };
    expect(lapseRestartSummary([lapse], [atDeadline], new Date(NOW))).toEqual({
      observed: 1, restarted: 1, pending: 0, rate: 1,
    });
    expect(lapseRestartRate([lapse], [{ ...atDeadline, startedAt: NOW + 1 }], new Date(NOW))).toBe(0);
  });

  it('忽略未来失手；未过观察期限时不显示 0% 失败', () => {
    expect(lapseRestartSummary([
      { ts: NOW + DAY, trigger: 'other' },
      { ts: NOW - DAY + 1, trigger: 'stress' },
    ], [], new Date(NOW))).toEqual({ observed: 0, restarted: 0, pending: 1, rate: null });
  });
});

describe('foundationAdvice（睡眠自报只用于定性建议）', () => {
  it('睡眠较少时建议休息，其余按精力安排，不估算收益', () => {
    const f = (s: 0 | 1 | 2 | 3): Foundation => ({ date: '2026-11-04', sleepBucket: s, exerciseBucket: 2 });
    expect(foundationAdvice(f(0))).toContain('优先休息');
    expect(foundationAdvice(f(1))).toContain('降低一档');
    expect(foundationAdvice(f(2))).toContain('不必勉强加量');
    expect(foundationAdvice(f(3))).toBe(foundationAdvice(f(2)));
  });
});

describe('urgeSurfSummary（冲动升降轨迹，内在反馈替换外部奖励）', () => {
  const surf = (daysAgo: number, before: number, after: number): UrgeSurf => ({
    ts: NOW - daysAgo * DAY, urgeBefore: before, urgeAfter: after,
  });

  it('窗口内次数、平均降幅、有效率（after < before）', () => {
    const surfs = [surf(0, 8, 4), surf(1, 7, 3), surf(2, 6, 6), surf(9, 9, 2)];  // 14 天窗口含 9 天前
    const r = urgeSurfSummary(surfs, new Date(NOW), 14);
    expect(r.count).toBe(4);
    expect(r.avgDrop).toBeCloseTo((4 + 4 + 0 + 7) / 4, 5);
    expect(r.effectiveRate).toBeCloseTo(3 / 4, 5);
  });

  it('days 参数控制窗口', () => {
    const surfs = [surf(0, 8, 4), surf(9, 9, 2)];
    expect(urgeSurfSummary(surfs, new Date(NOW), 7).count).toBe(1);
    expect(urgeSurfSummary(surfs, new Date(NOW), 14).count).toBe(2);
  });

  it('无记录返回 count 0', () => {
    expect(urgeSurfSummary([], new Date(NOW), 14)).toEqual({ count: 0, avgDrop: 0, effectiveRate: 0 });
  });
});

describe('dailyCounts（按本地日历日分桶，供 sparkline）', () => {
  it('返回长度 days 的数组，索引 0 = 最早天', () => {
    const now = new Date('2026-11-04T12:00:00');
    const events = [
      { ts: new Date('2026-11-04T08:00:00').getTime() },
      { ts: new Date('2026-11-04T20:00:00').getTime() },
      { ts: new Date('2026-11-02T09:00:00').getTime() },
    ];
    const counts = dailyCounts(events, now, 7);
    expect(counts.length).toBe(7);
    expect(counts[6]).toBe(2);   // 今天
    expect(counts[4]).toBe(1);   // 11-02
    expect(counts[0]).toBe(0);
  });

  it('窗口外事件不计', () => {
    const now = new Date('2026-11-04T12:00:00');
    const events = [{ ts: new Date('2026-10-20T09:00:00').getTime() }];
    expect(dailyCounts(events, now, 7).reduce((a, b) => a + b, 0)).toBe(0);
  });
});
