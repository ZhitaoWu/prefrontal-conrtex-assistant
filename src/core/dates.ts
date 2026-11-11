// 日历日期工具：全应用唯一的日期键来源（core review P1-1/P1-6 修复）
// 关键：用 Date 的日历构造（new Date(y, m, d±n)）而非毫秒加减——DST 时区下每天不是 24h，
// 毫秒回推会产生重复/丢失的日期键。中国时区无 DST，但 Web 应用无时区保证。

/** 本地日历日键 YYYY-MM-DD */
export function dayKey(ts: number): string {
  return fmt(new Date(ts));
}

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 以 now 结尾的连续 days 个日历日键（索引 0 = 最早一天）。DST 安全：按日历日退，不按 24h 退 */
export function dayKeysEnding(now: Date, days: number): string[] {
  const keys: string[] = [];
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  for (let i = days - 1; i >= 0; i--) keys.push(fmt(new Date(y, m, d - i)));
  return keys;
}

/**
 * "夜"归属键：21:00-次日 05:00 为一个夜时段，凌晨段（<05:00）归前一晚的日历日。
 * 同一夜的"明日一事/助眠/熄灯"记录统一写在这个键下（消除午夜前后数据分裂）。
 * offset：相对当前夜的偏移（-1 = 昨晚，-2 = 前晚），按日历日退，DST 安全。
 */
export function nightKey(now: Date, offset = 0): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (now.getHours() < 5) d.setDate(d.getDate() - 1);
  d.setDate(d.getDate() + offset);
  return fmt(d);
}
