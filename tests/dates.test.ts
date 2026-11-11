// DST 真实环境测试：本文件运行在 America/New_York 时区（vitest forks 池每文件独立进程，不串扰其他测试）
process.env.TZ = 'America/New_York';

import { describe, it, expect } from 'vitest';
import { dayKey, dayKeysEnding, nightKey } from '../src/core/dates';

describe('dayKeysEnding（DST 安全）', () => {
  it('秋拨周（25h 日）：7 个键仍唯一且连续', () => {
    // NY 2026-11-01 02:00 拨回 01:00；now = 2026-11-02T04:00Z = 当地 11-01 23:00
    const now = new Date('2026-11-02T04:00:00Z');
    const keys = dayKeysEnding(now, 7);
    expect(keys.length).toBe(7);
    expect(new Set(keys).size).toBe(7);                       // 旧实现的毫秒回推在此处产生重复键
    expect(keys[0]).toBe('2026-10-26');
    expect(keys[6]).toBe('2026-11-01');
  });

  it('春拨周（23h 日）：不丢天', () => {
    // NY 2026-03-08 02:00 拨快；now = 2026-03-09T04:00Z = 当地 03-09 00:00
    const now = new Date('2026-03-09T04:00:00Z');
    const keys = dayKeysEnding(now, 7);
    expect(new Set(keys).size).toBe(7);
    expect(keys).toContain('2026-03-08');                     // 旧实现丢 03-08
    expect(keys[6]).toBe('2026-03-09');
  });

  it('普通日期：连续 7 天，索引 0 最早', () => {
    const keys = dayKeysEnding(new Date(2026, 10, 6, 15), 7);
    expect(keys).toEqual(['2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06']);
  });
});

describe('nightKey（夜归属：凌晨段归前一晚）', () => {
  it('22:30 属于当晚', () => {
    expect(nightKey(new Date(2026, 10, 6, 22, 30))).toBe('2026-11-06');
  });
  it('00:30 / 04:59 属于前一晚', () => {
    expect(nightKey(new Date(2026, 10, 7, 0, 30))).toBe('2026-11-06');
    expect(nightKey(new Date(2026, 10, 7, 4, 59))).toBe('2026-11-06');
  });
  it('05:00 起属于新的日历日（不在夜时段内，取当日）', () => {
    expect(nightKey(new Date(2026, 10, 7, 5, 0))).toBe('2026-11-07');
  });
});

describe('dayKey', () => {
  it('本地日历日键', () => {
    expect(dayKey(new Date(2026, 10, 6, 23, 59).getTime())).toBe('2026-11-06');
  });
});
