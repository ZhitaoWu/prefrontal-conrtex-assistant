// 睡前场景模式（PRODUCT-SPEC 迭代批次 4）
// 依据（总结论 C10）：睡前是 84.8% 人群的刚需锚点场景；"递进式提前入睡"（光明网建议）的产品化；
// "明日一事"清空大脑、减少睡前反刍（DMN 压制的对应练习）；4-7-8 助眠呼吸由 UI 层使用 SLEEP_PHASES。

import type { BedtimeLog } from './types';
import { nightKey } from './dates';

/** 提前递进步长（分钟） */
const STEP_MIN = 10;
/** 建议下限：21:30（过度提前不可持续，反而挫败） */
const FLOOR_MIN = 21 * 60 + 30;
/** 无记录时的默认建议：22:30 放下手机 */
const DEFAULT_HM = '22:30';

/** HH:MM → 分钟数；deepNightWrap 时 <06:00 的小时按"跨午夜深夜"语义（+24h）参与计算 */
export function parseHM(hm: string, opts: { deepNightWrap?: boolean } = {}): number {
  const [h, m] = hm.split(':').map(Number);
  let mins = (h ?? 0) * 60 + (m ?? 0);
  if (opts.deepNightWrap === true && mins < 6 * 60) mins += 24 * 60;
  return mins;
}

/** 分钟数 → HH:MM（对 >=24h 取模回当日表述，如 25:20 → 01:20） */
export function formatHM(mins: number): string {
  const wrapped = ((mins % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const m = String(wrapped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/** 21:00-次日 5:00 之间为睡前场景时段（今日页卡片展示时机） */
export function isEveningNow(now: Date): boolean {
  const h = now.getHours();
  return h >= 21 || h < 5;
}

export interface BedtimeAdvice {
  adviceHM: string;                                   // 今晚建议放下手机的时间
  basis: 'default' | 'progressive' | 'floored';
}

/** 递进式建议：最近 2 个自然夜内的实际熄灯时间提前 10 分钟，clamp 到 21:30 下限；陈旧记录回落默认（不虚称"昨晚"） */
export function bedtimeAdvice(logs: BedtimeLog[], now: Date): BedtimeAdvice {
  const recent = new Set([nightKey(now, -1), nightKey(now, -2)]);
  const withLights = logs
    .filter(l => l.actualLightsOut != null && recent.has(l.date))
    .sort((a, b) => {
      // 全序比较器：日期为主键；同日期按熄灯时间 tie-break（取最晚一次），结果与输入顺序无关
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      const at = a.actualLightsOut ?? '';
      const bt = b.actualLightsOut ?? '';
      return at < bt ? 1 : at > bt ? -1 : 0;
    });
  const last = withLights[0];
  if (last == null || last.actualLightsOut == null) {
    return { adviceHM: DEFAULT_HM, basis: 'default' };
  }
  const target = parseHM(last.actualLightsOut, { deepNightWrap: true }) - STEP_MIN;
  if (target < FLOOR_MIN) return { adviceHM: formatHM(FLOOR_MIN), basis: 'floored' };
  return { adviceHM: formatHM(target), basis: 'progressive' };
}
