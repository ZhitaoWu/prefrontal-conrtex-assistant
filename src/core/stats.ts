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
    if (s.startedAt <= now.getTime() && s.status === 'completed' && windowKeys.has(dayKey(s.startedAt))) doneDays.add(dayKey(s.startedAt));
  }
  return doneDays.size / 7;
}

export interface LapseRestartSummary {
  observed: number;               // 已完整观察 24 小时的失手记录
  restarted: number;              // 上述记录中，24 小时内重新开始过训练的次数
  pending: number;                // 尚未满 24 小时；不进入比例分母
  rate: number | null;
}

/** 重启指重新开始一次（含提前结束），不是完成一次；仅统计观察满 24h 的记录，忽略未来时间。 */
export function lapseRestartSummary(lapses: Lapse[], sessions: LadderSession[], now: Date): LapseRestartSummary {
  const nowMs = now.getTime();
  let observed = 0;
  let restarted = 0;
  let pending = 0;
  for (const lapse of lapses) {
    if (lapse.ts > nowMs) continue;
    const deadline = lapse.ts + 24 * 3_600_000;
    if (deadline > nowMs) { pending++; continue; }
    observed++;
    if (sessions.some(s => s.startedAt >= lapse.ts && s.startedAt <= deadline && s.startedAt <= nowMs)) restarted++;
  }
  return { observed, restarted, pending, rate: observed === 0 ? null : restarted / observed };
}

export function lapseRestartRate(lapses: Lapse[], sessions: LadderSession[], now: Date): number | null {
  return lapseRestartSummary(lapses, sessions, now).rate;
}

/** 基于自报睡眠的定性建议，不估算个人训练收益。 */
export function foundationAdvice(f: Foundation): string {
  if (f.sleepBucket === 0) return '昨晚睡眠较少，今天可以缩短训练，优先休息。';
  if (f.sleepBucket === 1) return '今天按精力安排训练，感到疲倦时可以降低一档。';
  return '按今天的实际感受安排训练，不必勉强加量。';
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
  const inWindow = surfs.filter(s => s.ts <= now.getTime() && dayKey(s.ts) >= lo);
  if (inWindow.length === 0) return { count: 0, avgDrop: 0, effectiveRate: 0 };
  const drops = inWindow.map(s => s.urgeBefore - s.urgeAfter);
  const effective = drops.filter(d => d > 0).length;
  return {
    count: inWindow.length,
    avgDrop: drops.reduce((a, b) => a + b, 0) / inWindow.length,
    effectiveRate: effective / inWindow.length,
  };
}
