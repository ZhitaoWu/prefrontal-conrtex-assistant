import { describe, it, expect } from 'vitest';
import { generateGoNoGoTrials, nextStimMs, scoreGoNoGo, isGoNoGoScoreValid } from '../src/core/gonogo';

const seqRng = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]!; };

describe('Go/No-Go 序列生成', () => {
  const goWords = ['桌子', '云朵', '钢笔', '石头', '窗帘'];
  const cueWords = ['抖音', '游戏'];

  it('noGo 数量精确 = round(n*ratio)，且 noGo 全部来自线索库、go 全部来自中性词', () => {
    const trials = generateGoNoGoTrials(goWords, cueWords, 40, 0.25, Math.random);
    expect(trials.length).toBe(40);
    expect(trials.filter(t => t.isNoGo).length).toBe(10);
    expect(trials.filter(t => t.isNoGo).every(t => cueWords.includes(t.word))).toBe(true);
    expect(trials.filter(t => !t.isNoGo).every(t => goWords.includes(t.word))).toBe(true);
  });

  it('禁止同一词连续出现（确定性 rng 下也成立）', () => {
    const trials = generateGoNoGoTrials(goWords, cueWords, 60, 0.25, seqRng([0, 0.99, 0.5, 0.5, 0.5, 0.1]));
    for (let i = 1; i < trials.length; i++) {
      expect(trials[i]!.word).not.toBe(trials[i - 1]!.word);
    }
  });

  it('每个试次带连续 index', () => {
    const trials = generateGoNoGoTrials(goWords, cueWords, 10, 0.2, Math.random);
    trials.forEach((t, i) => expect(t.index).toBe(i));
  });
});

describe('自适应难度 nextStimMs', () => {
  it('抑制成功率 >0.9 时呈现时长 -100ms；<0.6 时 +100ms；中间不变', () => {
    expect(nextStimMs(1000, 0.95)).toBe(900);
    expect(nextStimMs(1000, 0.55)).toBe(1100);
    expect(nextStimMs(1000, 0.75)).toBe(1000);
  });

  it('边界 clamp [400, 1500]', () => {
    expect(nextStimMs(450, 0.95)).toBe(400);
    expect(nextStimMs(1450, 0.5)).toBe(1500);
  });
});

describe('scoreGoNoGo', () => {
  const trials = [
    { index: 0, word: '桌子', isNoGo: false },
    { index: 1, word: '抖音', isNoGo: true },
    { index: 2, word: '云朵', isNoGo: false },
    { index: 3, word: '游戏', isNoGo: true },
  ];

  it('对 noGo 按键 = falseAlarm；对 go 未按 = omission；nogoAccuracy = 正确抑制比例', () => {
    const responses = [
      { trialIndex: 0, rtMs: 420 },          // go 正确
      { trialIndex: 1, rtMs: 380 },          // noGo 按了 → falseAlarm
      // trialIndex 2 go 未按 → omission
      // trialIndex 3 noGo 未按 → 正确抑制
    ];
    const r = scoreGoNoGo(responses, trials);
    expect(r.falseAlarms).toBe(1);
    expect(r.omissions).toBe(1);
    expect(r.nogoAccuracy).toBe(0.5);
    expect(r.goRtMs).toBe(420);
  });

  it('全部正确抑制时 nogoAccuracy = 1；无 go 响应时 goRtMs = 0', () => {
    const responses = [
      { trialIndex: 0, rtMs: 400 },
      { trialIndex: 3, rtMs: null },         // noGo 显式 null = 未按（正确）
    ];
    const r = scoreGoNoGo(responses, trials);
    expect(r.nogoAccuracy).toBe(1);
    expect(r.falseAlarms).toBe(0);
    expect(r.omissions).toBe(1);             // trial2 go 未按
    expect(r.goRtMs).toBe(400);
  });

  it('全程无反应不会被认定为有效测量或获得虚假的 100% 停住比例', () => {
    const r = scoreGoNoGo(trials.map(t => ({ trialIndex: t.index, rtMs: null })), trials);
    expect(r.nogoAccuracy).toBe(1);
    expect(r.goResponseRate).toBe(0);
    expect(isGoNoGoScoreValid(r)).toBe(false);
  });

  it('只有 Go 反应率达到 60% 且存在反应时才允许保存结果', () => {
    const valid = scoreGoNoGo([
      { trialIndex: 0, rtMs: 400 },
      { trialIndex: 1, rtMs: null },
      { trialIndex: 2, rtMs: 420 },
      { trialIndex: 3, rtMs: null },
    ], trials);
    expect(valid.goResponseRate).toBe(1);
    expect(isGoNoGoScoreValid(valid)).toBe(true);
    const tooFewResponses = scoreGoNoGo([
      { trialIndex: 0, rtMs: 400 },
      { trialIndex: 1, rtMs: null },
      { trialIndex: 2, rtMs: null },
      { trialIndex: 3, rtMs: null },
    ], trials);
    expect(isGoNoGoScoreValid(tooFewResponses)).toBe(false);
  });
});
