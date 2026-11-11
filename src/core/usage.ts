// 每日使用时长自限（PRODUCT-SPEC §3.7 / 总结论 C8：把"打开本 App 次数下降"作为成功指标的反向设计）
// 纯函数部分；DOM 记录器见 ui/usage.ts

export interface UsageSpan {
  start: number;
  end: number;
}

/** 累计各段停留秒数 */
export function totalSeconds(spans: UsageSpan[]): number {
  return spans.reduce((acc, s) => acc + Math.max(0, s.end - s.start), 0) / 1000;
}

/** 当日累计 ≥15 分钟（900 秒）时显示温和的离线提醒卡 */
export function shouldShowUsageCard(totalSec: number): boolean {
  return totalSec >= 900;
}
