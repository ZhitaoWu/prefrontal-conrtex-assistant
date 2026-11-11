import { describe, it, expect } from 'vitest';
import { deriveFeedbackStage, effectiveStage, earliestActivityTs, shouldPlayChime } from '../src/core/reward';
import { totalSeconds, shouldShowUsageCard } from '../src/core/usage';
import type { AppState } from '../src/core/types';
import { defaultState } from '../src/core/store';

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

describe('奖励递减曲线（PRODUCT-SPEC §3.7）', () => {
  it('首周 rich、第 2-3 周 fading、第 4 周起 quiet', () => {
    const first = NOW - 3 * DAY;
    expect(deriveFeedbackStage(first, NOW)).toBe('rich');
    expect(deriveFeedbackStage(NOW - 10 * DAY, NOW)).toBe('fading');
    expect(deriveFeedbackStage(NOW - 21 * DAY, NOW)).toBe('fading');
    expect(deriveFeedbackStage(NOW - 22 * DAY, NOW)).toBe('quiet');
    expect(deriveFeedbackStage(NOW - 60 * DAY, NOW)).toBe('quiet');
  });

  it('无任何活动记录视为 rich（首用期）', () => {
    expect(deriveFeedbackStage(null, NOW)).toBe('rich');
  });

  it('手动覆盖优先于派生阶段', () => {
    expect(effectiveStage('quiet', 'rich')).toBe('rich');
    expect(effectiveStage('rich', 'quiet')).toBe('quiet');
    expect(effectiveStage('fading', undefined)).toBe('fading');
  });

  it('chime 行为：rich 播完成音、fading 只轻提示、quiet 静默', () => {
    expect(shouldPlayChime('rich')).toBe(true);
    expect(shouldPlayChime('fading')).toBe(false);
    expect(shouldPlayChime('quiet')).toBe(false);
  });

  it('earliestActivityTs 取全部记录中最早时间戳', () => {
    const s = defaultState();
    s.ladderSessions.push({ id: 'a', mode: 'guided', level: 1, plannedSec: 120, actualSec: 120, status: 'completed', startedAt: NOW - 5 * DAY, endedAt: NOW - 5 * DAY + 1 });
    s.emotionLogs.push({ ts: NOW - 9 * DAY, coarse: '低落', granular: '空虚' });
    s.sart.push({ date: NOW - 3 * DAY, commissionErrors: 1, omissions: 0, goRtMs: 400, rtVariabilityMs: 50, score: 88 });
    expect(earliestActivityTs(s)).toBe(NOW - 9 * DAY);
    expect(earliestActivityTs(defaultState())).toBeNull();
  });
});

describe('使用时长自限（PRODUCT-SPEC §3.7）', () => {
  it('累计各段的秒数（跨午夜段按整段计）', () => {
    expect(totalSeconds([{ start: 0, end: 60_000 }, { start: 120_000, end: 150_000 }])).toBe(90);
    expect(totalSeconds([])).toBe(0);
  });

  it('当日累计 ≥15 分钟显示温和离线提醒卡', () => {
    expect(shouldShowUsageCard(899)).toBe(false);
    expect(shouldShowUsageCard(900)).toBe(true);
    expect(shouldShowUsageCard(3600)).toBe(true);
  });
});
