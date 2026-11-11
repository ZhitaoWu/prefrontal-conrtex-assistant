import { describe, it, expect } from 'vitest';
import { bedtimeAdvice, isEveningNow, parseHM, formatHM } from '../src/core/bedtime';
import type { BedtimeLog } from '../src/core/types';

describe('parseHM / formatHM（HH:MM ↔ 当日分钟数，跨午夜语义）', () => {
  it('解析与格式化互逆', () => {
    expect(parseHM('22:30')).toBe(1350);
    expect(parseHM('00:50')).toBe(50);
    expect(formatHM(1350)).toBe('22:30');
    expect(formatHM(50)).toBe('00:50');
  });

  it('跨午夜：00:30 属于"深夜早段"，按 24:30 语义参与比较', () => {
    // 00:30 的深夜语义值 = 24*60 + 30
    expect(parseHM('00:30', { deepNightWrap: true })).toBe(24 * 60 + 30);
    expect(parseHM('23:00', { deepNightWrap: true })).toBe(23 * 60);
  });
});

describe('isEveningNow（21:00-次日 5:00 为睡前场景时段）', () => {
  it('晚间 21 点后为 true', () => {
    expect(isEveningNow(new Date(2026, 10, 6, 21, 0))).toBe(true);
    expect(isEveningNow(new Date(2026, 10, 6, 23, 30))).toBe(true);
  });
  it('凌晨 0-5 点为 true', () => {
    expect(isEveningNow(new Date(2026, 10, 6, 0, 30))).toBe(true);
    expect(isEveningNow(new Date(2026, 10, 6, 4, 59))).toBe(true);
  });
  it('白天为 false', () => {
    expect(isEveningNow(new Date(2026, 10, 6, 9, 0))).toBe(false);
    expect(isEveningNow(new Date(2026, 10, 6, 20, 59))).toBe(false);
    expect(isEveningNow(new Date(2026, 10, 6, 5, 0))).toBe(false);
  });
});

describe('bedtimeAdvice（递进式提前入睡建议）', () => {
  it('无记录时默认建议 22:30 放下手机', () => {
    expect(bedtimeAdvice([], new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '22:30',
      basis: 'default',
    });
  });

  it('昨晚 23:20 熄灯 → 今晚建议提前 10 分钟（23:10）', () => {
    const logs: BedtimeLog[] = [{ date: '2026-11-05', actualLightsOut: '23:20' }];
    expect(bedtimeAdvice(logs, new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '23:10',
      basis: 'progressive',
    });
  });

  it('跨午夜：昨晚 00:40 熄灯 → 建议 00:30', () => {
    const logs: BedtimeLog[] = [{ date: '2026-11-05', actualLightsOut: '00:40' }];
    expect(bedtimeAdvice(logs, new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '00:30',
      basis: 'progressive',
    });
  });

  it('不早于 21:30 下限（过度提前不可持续）', () => {
    const logs: BedtimeLog[] = [{ date: '2026-11-05', actualLightsOut: '21:35' }];
    expect(bedtimeAdvice(logs, new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '21:30',
      basis: 'floored',
    });
  });

  it('深夜上限：昨晚 01:30 熄灯 → 建议 01:20（wrap 回当日表述）', () => {
    const logs: BedtimeLog[] = [{ date: '2026-11-05', actualLightsOut: '01:30' }];
    expect(bedtimeAdvice(logs, new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '01:20',
      basis: 'progressive',
    });
  });

  it('陈旧记录（超过 2 个自然夜）回落默认建议，不虚称"比昨晚提前"', () => {
    const logs: BedtimeLog[] = [{ date: '2026-06-01', actualLightsOut: '23:20' }];
    expect(bedtimeAdvice(logs, new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '22:30',
      basis: 'default',
    });
    // 昨晚的记录仍有效
    const fresh: BedtimeLog[] = [
      { date: '2026-06-01', actualLightsOut: '23:20' },
      { date: '2026-11-05', actualLightsOut: '23:30' },
    ];
    expect(bedtimeAdvice(fresh, new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '23:20',
      basis: 'progressive',
    });
  });

  it('同一日期两条记录时结果确定（比较器满足全序）', () => {
    const logs: BedtimeLog[] = [
      { date: '2026-11-05', actualLightsOut: '23:50' },
      { date: '2026-11-05', actualLightsOut: '23:00' },
    ];
    const a = bedtimeAdvice([...logs], new Date(2026, 10, 6, 21, 0));
    const b = bedtimeAdvice([...logs].reverse(), new Date(2026, 10, 6, 21, 0));
    expect(a).toEqual(b);
  });

  it('只看最近一条有实际熄灯时间的记录', () => {
    const logs: BedtimeLog[] = [
      { date: '2026-11-03', actualLightsOut: '01:30' },
      { date: '2026-11-04', oneThing: '写了明日计划' },            // 无熄灯记录
      { date: '2026-11-05', actualLightsOut: '23:00' },
    ];
    expect(bedtimeAdvice(logs, new Date(2026, 10, 6, 21, 0))).toEqual({
      adviceHM: '22:50',
      basis: 'progressive',
    });
  });
});
