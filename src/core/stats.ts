// 派生统计（PRODUCT-SPEC §3.4 / §3.6）
// 留存指标以"7 天滚动完成率 + 失手重启率"替代连续天数 streak（总结论 C7：
// 中断不清零，复吸记为数据点，核心是复吸后 24 小时内的重启率）。

import type { LadderSession, Lapse, Foundation, UrgeSurf } from './types';
import { dayKey, dayKeysEnding } from './dates';

/** 最近 7 个日历日（含今天）中，有 ≥1 次 completed 会话的天数 / 7 */
export function rolling7Completion(sessions: LadderSession[], now: Date): number {
  const windowKeys = new Set(dayKeysEnding(now, 7));
  const doneDays = new Set<string>();
  for (const s of sessions) {
    if (s.status === 'completed' && windowKeys.has(dayKey(s.startedAt))) doneDays.add(dayKey(s.startedAt));
  }
  return doneDays.size / 7;
}

/** 失手后 24 小时内**新开始**训练会话的比例（锚定 startedAt：失手时仍在进行的会话不算重启）；无失手记录返回 null */
export function lapseRestartRate(lapses: Lapse[], sessions: LadderSession[], _now: Date): number | null {
  if (lapses.length === 0) return null;
  let restarted = 0;
  for (const lapse of lapses) {
    const restarted_ = sessions.some(
      s => s.startedAt >= lapse.ts && s.startedAt <= lapse.ts + 24 * 3_600_000,
    );
    if (restarted_) restarted++;
  }
  return restarted / lapses.length;
}

/**
 * 地基系数：睡眠主导（诚实展示"收益打折"）。
 * 睡眠 <6h → 0.5；6-7h → 0.8；≥7h → 1.0。
 * 依据：睡眠剥夺直接损害注意与情绪调节（重评策略失效，总结论 C5）。
 */
export function foundationFactor(f: Foundation): number {
  if (f.sleepBucket === 0) return 0.5;
  if (f.sleepBucket === 1) return 0.8;
  return 1;
}

/** 按本地日历日分桶计数，索引 0 = 窗口最早一天；窗口外事件不计 */
export function dailyCounts(events: { ts: number }[], now: Date, days: number): number[] {
  const keys = dayKeysEnding(now, days);
  const keyIndex = new Map(keys.map((k, i) => [k, i]));
  const counts = Array<number>(days).fill(0);
  for (const e of events) {
    const idx = keyIndex.get(dayKey(e.ts));
    if (idx != null) counts[idx]!++;
  }
  return counts;
}

export interface UrgeSurfSummary {
  count: number;
  avgDrop: number;        // 平均降幅（before − after）
  effectiveRate: number;  // 降幅 > 0 的比例
}

/** 冲动冲浪轨迹摘要（内在反馈：让用户看到"冲动会落下去"属于自己的数据） */
export function urgeSurfSummary(surfs: UrgeSurf[], now: Date, days: number): UrgeSurfSummary {
  const lo = dayKeysEnding(now, days)[0]!;
  const inWindow = surfs.filter(s => dayKey(s.ts) >= lo);
  if (inWindow.length === 0) return { count: 0, avgDrop: 0, effectiveRate: 0 };
  const drops = inWindow.map(s => s.urgeBefore - s.urgeAfter);
  const effective = drops.filter(d => d > 0).length;
  return {
    count: inWindow.length,
    avgDrop: drops.reduce((a, b) => a + b, 0) / inWindow.length,
    effectiveRate: effective / inWindow.length,
  };
}
