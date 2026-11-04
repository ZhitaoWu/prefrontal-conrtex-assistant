// 专注阶梯规则（PRODUCT-SPEC §3.1）
// 设计依据（总结论 C4）：用户真实基线为屏幕专注中位数约 40-47 秒，
// 阶梯必须从 2 分钟起步渐进爬升——直接要求 25 分钟番茄钟必然失败。
import type { LadderSession } from './types';

/** 各档专注块时长（分钟）：1-7 档 */
export const LADDER_LEVELS = [2, 3, 5, 8, 12, 18, 25] as const;

/** 当前档累计完成该次数后推荐升档 */
export const COMPLETIONS_TO_ADVANCE = 5;

export function canAdvance(completionsAtLevel: number): boolean {
  return completionsAtLevel >= COMPLETIONS_TO_ADVANCE;
}

/** 推荐下一档：达标且未封顶时 +1；升档是建议而非强制（用户自主感） */
export function recommendNext(currentLevel: number, completionsAtLevel: number): number {
  if (!canAdvance(completionsAtLevel)) return currentLevel;
  return Math.min(currentLevel + 1, LADDER_LEVELS.length);
}

export function summarizeSessions(s: LadderSession[]): {
  completed: number;
  abandoned: number;
  lastCompletedLevel: number;
} {
  let completed = 0;
  let abandoned = 0;
  let lastCompletedLevel = 0;
  for (const sess of s) {
    if (sess.status === 'completed') {
      completed++;
      lastCompletedLevel = sess.level;
    } else {
      abandoned++;
    }
  }
  return { completed, abandoned, lastCompletedLevel };
}
