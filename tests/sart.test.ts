import { describe, it, expect } from 'vitest';
import { generateSartTrials, scoreSart } from '../src/core/sart';

// 确定性 rng：序列依次消费
const seqRng = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]!; };

describe('SART 序列生成', () => {
  it('noGo 数量精确等于 round(n*ratio)，其余为非目标数字', () => {
    const trials = generateSartTrials(100, 3, 0.1, seqRng([0.42, 0.01, 0.73, 0.55, 0.9, 0.3, 0.6, 0.2, 0.8]));
    expect(trials.length).toBe(100);
    const noGo = trials.filter(t => t.isNoGo);
    expect(noGo.length).toBe(10);
    expect(noGo.every(t => t.digit === 3)).toBe(true);
    expect(trials.filter(t => !t.isNoGo).every(t => t.digit !== 3)).toBe(true);
    expect(trials.every(t => t.digit >= 1 && t.digit <= 9)).toBe(true);
  });

  it('相邻试次数字永不相同（含 noGo 不连续，经典 SART 范式）', () => {
    for (let seed = 0; seed < 50; seed++) {
      const trials = generateSartTrials(78, 3, 0.11, Math.random);
      for (let i = 1; i < trials.length; i++) {
        expect(trials[i]!.digit).not.toBe(trials[i - 1]!.digit);
      }
    }
  });

  it('每个试次带连续 index', () => {
    const trials = generateSartTrials(10, 3, 0.2, Math.random);
    trials.forEach((t, i) => expect(t.index).toBe(i));
  });

  it('n*ratio 非整数时取 round', () => {
    const trials = generateSartTrials(90, 3, 0.11, Math.random);
    expect(trials.filter(t => t.isNoGo).length).toBe(Math.round(90 * 0.11));
  });
});

describe('SART 计分', () => {
  const trials = [
    { index: 0, digit: 7, isNoGo: false },
    { index: 1, digit: 3, isNoGo: true },
    { index: 2, digit: 5, isNoGo: false },
    { index: 3, digit: 3, isNoGo: true },
  ];

  it('对 noGo 按键记 commission 错误；对 go 未按记 omission', () => {
    const responses = [
      { trialIndex: 0, rtMs: 400 },              // go 正确
      { trialIndex: 1, rtMs: 350 },              // noGo 按了 → commission
      { trialIndex: 3, rtMs: null },             // noGo 正确抑制（无响应）
      // trialIndex 2 未响应 → go omission
    ];
    const r = scoreSart(responses, trials, 3);
    expect(r.commissionErrors).toBe(1);
    expect(r.omissions).toBe(1);
    expect(r.goRtMs).toBe(400);                  // 只有 go 的 RT 计入
  });

  it('goRtMs 为全部 go 正确反应的均值；rtVariabilityMs 为其标准差', () => {
    const t5 = [
      { index: 0, digit: 7, isNoGo: false },
      { index: 1, digit: 8, isNoGo: false },
      { index: 2, digit: 3, isNoGo: true },
    ];
    const responses = [
      { trialIndex: 0, rtMs: 300 },
      { trialIndex: 1, rtMs: 500 },
    ];
    const r = scoreSart(responses, t5, 3);
    expect(r.goRtMs).toBe(400);
    expect(r.rtVariabilityMs).toBe(100);         // |300-400|=100, |500-400|=100 → 总体标准差=100
  });

  it('score = clamp(0,100, 100 - commission*12 - omission*6)', () => {
    // trials 有 2 个 go：全部未响应 → 2 omissions、0 commission → 100-12
    expect(scoreSart([], trials, 3).score).toBe(100 - 2 * 6);
    const many = [
      { index: 0, digit: 7, isNoGo: false }, { index: 1, digit: 3, isNoGo: true },
      { index: 2, digit: 5, isNoGo: false }, { index: 3, digit: 3, isNoGo: true },
      { index: 4, digit: 6, isNoGo: false }, { index: 5, digit: 3, isNoGo: true },
      { index: 6, digit: 2, isNoGo: false }, { index: 7, digit: 4, isNoGo: false },
      { index: 8, digit: 9, isNoGo: false }, { index: 9, digit: 1, isNoGo: false },
    ];
    // 3 commission + 1 omission → 100-36-6 = 58
    const resp = [
      { trialIndex: 1, rtMs: 300 }, { trialIndex: 3, rtMs: 320 }, { trialIndex: 5, rtMs: 310 },
      { trialIndex: 0, rtMs: 400 }, { trialIndex: 2, rtMs: 380 },
      // 4,6,7,8,9 无响应 → 5 omissions → 100-36-30=34
    ];
    const r2 = scoreSart(resp, many, 3);
    expect(r2.commissionErrors).toBe(3);
    expect(r2.omissions).toBe(5);
    expect(r2.score).toBe(100 - 36 - 30);
    expect(r2.score).toBeGreaterThanOrEqual(0);
  });

  it('分数下限为 0', () => {
    // 25 试次、5 个 noGo、20 个 go：全按 → 5 commission=60 扣分 → 40 分
    const many = Array.from({ length: 25 }, (_, i) =>
      i % 5 === 0 ? { index: i, digit: 3, isNoGo: true } : { index: i, digit: 7, isNoGo: false });
    const resp = many.map(t => ({ trialIndex: t.index, rtMs: 300 }));
    const r = scoreSart(resp, many, 3);
    expect(r.commissionErrors).toBe(5);
    expect(r.score).toBe(100 - 60);
    // 全不按 → 20 omission=120 扣分 → 负值被 clamp 为 0
    const resp2 = many.map(t => ({ trialIndex: t.index, rtMs: null }));
    expect(scoreSart(resp2, many, 3).score).toBe(0);
  });
});
