// 奖励递减曲线（PRODUCT-SPEC §3.7 / 总结论 C7：即时奖励递减——用即时奖励换留存与训练延迟满足自相矛盾，
// 新手期丰富反馈 → 随进度系统性降噪 → 最终以训练后自我觉察替换外部奖励）
import type { AppState } from './types';

export type FeedbackStage = 'rich' | 'fading' | 'quiet';

const DAY = 86_400_000;

/** 按最早活动记录派生阶段：首周 rich → 第 2-3 周 fading → 第 4 周起 quiet */
export function deriveFeedbackStage(firstTs: number | null, now: number): FeedbackStage {
  if (firstTs == null) return 'rich';
  const days = (now - firstTs) / DAY;
  if (days < 8) return 'rich';
  if (days < 22) return 'fading';
  return 'quiet';
}

/** 手动覆盖优先（"我的"页设置；undefined = 跟随进度） */
export function effectiveStage(derived: FeedbackStage, override?: FeedbackStage): FeedbackStage {
  return override ?? derived;
}

/** 完成音策略：仅 rich 阶段播放（fading/quiet 静默——反馈递减的核心体现） */
export function shouldPlayChime(stage: FeedbackStage): boolean {
  return stage === 'rich';
}

/** 全部活动记录中最早的时间戳；无记录返回 null（BedtimeLog 无时间戳，按其日期键当日 0 点近似） */
export function earliestActivityTs(s: AppState): number | null {
  const stamps: number[] = [
    ...s.ladderSessions.map(x => x.startedAt),
    ...s.sart.map(x => x.date),
    ...s.gonogo.map(x => x.date),
    ...s.emotionLogs.map(x => x.ts),
    ...s.urgeSurfs.map(x => x.ts),
    ...s.lapses.map(x => x.ts),
    ...s.bedtimeLogs.map(x => new Date(`${x.date}T00:00:00`).getTime()),
  ].filter(t => !Number.isNaN(t));
  return stamps.length > 0 ? Math.min(...stamps) : null;
}
