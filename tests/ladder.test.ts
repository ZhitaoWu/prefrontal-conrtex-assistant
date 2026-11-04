import { describe, it, expect } from 'vitest';
import { LADDER_LEVELS, COMPLETIONS_TO_ADVANCE, canAdvance, recommendNext, summarizeSessions } from '../src/core/ladder';
import type { LadderSession } from '../src/core/types';

const mk = (over: Partial<LadderSession>): LadderSession => ({
  id: 's1', mode: 'guided', level: 1, plannedSec: 120, actualSec: 120,
  status: 'completed', startedAt: 0, endedAt: 120_000, ...over,
});

describe('专注阶梯规则', () => {
  it('档位表：2→3→5→8→12→18→25 分钟，共 7 档', () => {
    expect([...LADDER_LEVELS]).toEqual([2, 3, 5, 8, 12, 18, 25]);
    expect(LADDER_LEVELS.length).toBe(7);
  });

  it('当前档完成 5 次才推荐升档', () => {
    expect(COMPLETIONS_TO_ADVANCE).toBe(5);
    expect(canAdvance(4)).toBe(false);
    expect(canAdvance(5)).toBe(true);
    expect(canAdvance(7)).toBe(true);
  });

  it('recommendNext：未达标留在原档；达标且未封顶推荐+1；第 7 档封顶', () => {
    expect(recommendNext(3, 4)).toBe(3);       // 未达标
    expect(recommendNext(3, 5)).toBe(4);       // 达标推荐升档
    expect(recommendNext(7, 9)).toBe(7);       // 封顶
    expect(recommendNext(1, 0)).toBe(1);
  });

  it('summarizeSessions：completed 计入完成数，abandoned 不计', () => {
    const sessions = [
      mk({ status: 'completed', level: 1 }),
      mk({ status: 'completed', level: 1 }),
      mk({ status: 'abandoned', level: 1, actualSec: 40_000 }),
      mk({ status: 'completed', level: 2 }),
    ];
    const sum = summarizeSessions(sessions);
    expect(sum.completed).toBe(3);
    expect(sum.abandoned).toBe(1);
    expect(sum.lastCompletedLevel).toBe(2);
  });

  it('summarizeSessions：空列表返回零值', () => {
    expect(summarizeSessions([])).toEqual({ completed: 0, abandoned: 0, lastCompletedLevel: 0 });
  });

  it('当前档完成数只统计该档的会话（调用方按 level 过滤后传入）', () => {
    const level2Only = [
      mk({ status: 'completed', level: 2 }),
      mk({ status: 'completed', level: 2 }),
      mk({ status: 'completed', level: 3 }),   // 其他档不计入 level2 完成
    ].filter(s => s.level === 2);
    expect(summarizeSessions(level2Only).completed).toBe(2);
    expect(canAdvance(summarizeSessions(level2Only).completed)).toBe(false);
  });
});
