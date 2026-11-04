// 情绪粒度词库与统计（PRODUCT-SPEC §3.3）
// 证据：用更具体的情绪词记录，24 天现场实验即可改善情绪调节能力（总结论 C5）。
// 顺序约束：标签日记与重评练习不得串联在同一会话（2024-2026 证据），由 UI 层保证入口分离。

import type { EmotionLog } from './types';

export const COARSE_CATEGORIES: Record<string, string[]> = {
  平静: ['安心', '放松', '知足', '踏实', '澄澈', '舒缓', '笃定'],
  低落: ['空虚', '疲惫', '无意义感', '失落', '低沉', '麻木', '委屈', '孤单'],
  烦躁: ['易怒', '憋闷', '不耐烦', '恼火', '焦躁', '烦闷', '懊悔', '烦乱'],
  愉悦: ['开心', '期待', '满足', '兴致勃勃', '感动', '自豪', '轻盈'],
  焦虑: ['担忧', '紧张', '不安', '慌张', '有压力感', '坐立不安', '心悬着'],
};

const DAY = 86_400_000;

/** 近 7 天内使用的不同细粒度情绪词数量（情绪粒度指标）。恰好在 7×24h 边界上的记录不计入 */
export function granularityThisWeek(logs: EmotionLog[], now: Date): number {
  const lo = now.getTime() - 7 * DAY;
  const words = new Set<string>();
  for (const log of logs) {
    if (log.ts > lo && log.ts <= now.getTime()) words.add(log.granular);
  }
  return words.size;
}

/** 出现频次最高的细粒度词（并列按词序稳定），用于"我最常体验到的情绪"展示 */
export function topTriggers(logs: EmotionLog[], n: number): { word: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const log of logs) counts.set(log.granular, (counts.get(log.granular) ?? 0) + 1);
  return [...counts.entries()]
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word, 'zh'))
    .slice(0, n);
}
