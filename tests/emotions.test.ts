import { describe, it, expect } from 'vitest';
import { COARSE_CATEGORIES, granularityThisWeek, topTriggers } from '../src/core/emotions';
import type { EmotionLog } from '../src/core/types';

const NOW = Date.now();
const mk = (granular: string, daysAgo: number): EmotionLog => ({
  ts: NOW - daysAgo * 86_400_000,
  coarse: '烦躁',
  granular,
});

describe('情绪词库', () => {
  it('五大粗类，每类 6-10 个细粒度词，无重复词', () => {
    const entries = Object.entries(COARSE_CATEGORIES);
    expect(entries.length).toBe(5);
    const all = entries.flatMap(([, words]) => words);
    expect(new Set(all).size).toBe(all.length);
    for (const [, words] of entries) {
      expect(words.length).toBeGreaterThanOrEqual(6);
      expect(words.length).toBeLessThanOrEqual(10);
    }
  });
});

describe('granularityThisWeek', () => {
  it('近 7 天内不同细粒度词的数量（去重）', () => {
    const logs = [
      mk('易怒', 0), mk('易怒', 1), mk('不耐烦', 2),
      mk('空虚', 3), mk('懊悔', 6),
    ];
    expect(granularityThisWeek(logs, new Date(NOW))).toBe(4);
  });

  it('7 天前的记录不计入', () => {
    const logs = [mk('易怒', 6), mk('焦躁', 8), mk('焦躁', 7)];
    expect(granularityThisWeek(logs, new Date(NOW))).toBe(1);
  });

  it('空列表返回 0', () => {
    expect(granularityThisWeek([], new Date(NOW))).toBe(0);
  });
});

describe('topTriggers', () => {
  it('按出现次数排序取前 n，并列时按词序稳定', () => {
    const logs = [mk('易怒', 0), mk('易怒', 1), mk('易怒', 2), mk('空虚', 0), mk('不耐烦', 1), mk('空虚', 2)];
    const top = topTriggers(logs, 2);
    expect(top[0]).toEqual({ word: '易怒', count: 3 });
    expect(top[1]!.count).toBe(2);
  });

  it('n 超过词数时返回全部', () => {
    const logs = [mk('易怒', 0)];
    expect(topTriggers(logs, 5).length).toBe(1);
  });
});
