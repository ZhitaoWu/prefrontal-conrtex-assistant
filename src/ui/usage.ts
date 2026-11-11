// 每日使用时长记录器（DOM 副作用；纯逻辑见 core/usage.ts）
// visibilitychange 边界累计当日前台停留秒数，按日键存 localStorage（跨天自动换键）。
import { dayKey } from '../core/dates';

const KEY_PREFIX = 'focusladder:usage:';
let spanStart = Date.now();

function keyOf(ts: number): string {
  return KEY_PREFIX + dayKey(ts);
}

function flushSpan(start: number, end: number): void {
  if (end <= start) return;
  // 段跨午夜：拆分为两段（旧日/新日各计各的）
  const startKey = keyOf(start);
  const endKey = keyOf(end);
  if (startKey === endKey) {
    addSeconds(startKey, (end - start) / 1000);
  } else {
    const midnight = new Date(end);
    midnight.setHours(0, 0, 0, 0);
    addSeconds(startKey, (midnight.getTime() - start) / 1000);
    addSeconds(endKey, (end - midnight.getTime()) / 1000);
  }
}

function addSeconds(key: string, sec: number): void {
  const cur = Number(localStorage.getItem(key) ?? '0');
  localStorage.setItem(key, String(cur + sec));
}

/** 应用挂载时调用一次：开始跟踪前台停留 */
export function trackDailyUsage(): void {
  spanStart = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      flushSpan(spanStart, Date.now());
    } else {
      spanStart = Date.now();
    }
  });
  window.addEventListener('beforeunload', () => flushSpan(spanStart, Date.now()));
}

/** 今日累计停留秒数（含当前进行中的可见段） */
export function getTodayUsageSec(): number {
  const stored = Number(localStorage.getItem(keyOf(Date.now())) ?? '0');
  const current = document.visibilityState === 'visible' ? (Date.now() - spanStart) / 1000 : 0;
  return stored + current;
}
