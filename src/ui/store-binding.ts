// 全局 store 绑定：load → 内存态 → 每次变更落盘
import { createStore, loadState, saveState } from '../core/store';
import { dayKey } from '../core/dates';
import type { AppState } from '../core/types';

const storage: Storage = globalThis.localStorage;

export const store = createStore(loadState(storage));

/** 应用状态变更并立即持久化 */
export function commit(fn: (s: AppState) => AppState): void {
  store.setState(s => {
    const next = fn(s);
    saveState(storage, next);
    return next;
  });
}

export function getState(): AppState {
  return store.getState();
}

/** 今天的本地日历日键（与 Foundation.date 一致；全应用唯一实现见 core/dates.ts） */
export function todayKey(): string {
  return dayKey(Date.now());
}

/** 简易 id 生成 */
export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
