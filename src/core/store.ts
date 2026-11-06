// Store 与持久化（PRODUCT-SPEC §4/§5）
// 数据 100% 本地（localStorage），版本化 schema；损坏数据不丢失（备份键）。

import type { AppState, BedtimeLog } from './types';
import { ENV_AUDIT_ITEMS, DEFAULT_CUES } from './seed';

export const SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'focusladder:state';
export const BACKUP_KEY = 'focusladder:backup';

export function defaultState(): AppState {
  return {
    profile: { onboarded: false, ladderLevel: 1, quietMode: 'rich' },
    ladderSessions: [],
    sart: [],
    gonogo: [],
    emotionLogs: [],
    urgeSurfs: [],
    ifThenPlans: [],
    envAudit: ENV_AUDIT_ITEMS.map(i => ({ ...i })),
    contract: null,
    lapses: [],
    foundation: [],
    cues: DEFAULT_CUES.map(c => ({ ...c })),
    bedtimeLogs: [],
  };
}

interface Persisted {
  schemaVersion: number;
  data: AppState;
}

export function loadState(storage: Storage): AppState {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw == null) return defaultState();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    storage.setItem(BACKUP_KEY, raw); // 损坏不丢弃
    return defaultState();
  }
  const p = parsed as Partial<Persisted>;
  if (p == null || typeof p !== 'object' || p.data == null) {
    storage.setItem(BACKUP_KEY, raw);
    return defaultState();
  }
  // 版本迁移：逐级补齐新增字段（v1 → v2：bedtimeLogs）
  const data = p.data as AppState & { bedtimeLogs?: BedtimeLog[] };
  if (data.bedtimeLogs == null) data.bedtimeLogs = [];
  return data;
}

export function saveState(storage: Storage, s: AppState): void {
  const payload: Persisted = { schemaVersion: SCHEMA_VERSION, data: s };
  storage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

export function exportJson(s: AppState): string {
  return JSON.stringify(
    { app: 'focusladder', version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: s },
    null,
    2,
  );
}

export interface Store {
  getState(): AppState;
  setState(fn: (s: AppState) => AppState): void;
  subscribe(fn: () => void): () => void;
}

export function createStore(initial: AppState): Store {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    setState(fn) {
      state = fn(state);
      for (const l of listeners) l();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
