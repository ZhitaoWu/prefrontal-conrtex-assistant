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
  if (p == null || typeof p !== 'object' || typeof p.data !== 'object' || p.data == null) {
    storage.setItem(BACKUP_KEY, raw);
    return defaultState();
  }
  // 未来版本的数据（schemaVersion 高于当前）：备份后回落，避免按未知结构加载
  if (p.schemaVersion != null && p.schemaVersion > SCHEMA_VERSION) {
    storage.setItem(BACKUP_KEY, raw);
    return defaultState();
  }
  // 结构防御：与默认态逐字段合并，缺失的数组/对象全部补齐——残缺数据不白屏
  const d = defaultState();
  const data = p.data as Partial<AppState>;
  return {
    profile: { ...d.profile, ...data.profile },
    ladderSessions: data.ladderSessions ?? d.ladderSessions,
    sart: data.sart ?? d.sart,
    gonogo: data.gonogo ?? d.gonogo,
    emotionLogs: data.emotionLogs ?? d.emotionLogs,
    urgeSurfs: data.urgeSurfs ?? d.urgeSurfs,
    ifThenPlans: data.ifThenPlans ?? d.ifThenPlans,
    envAudit: data.envAudit ?? d.envAudit,
    contract: data.contract ?? d.contract,
    lapses: data.lapses ?? d.lapses,
    foundation: data.foundation ?? d.foundation,
    cues: data.cues ?? d.cues,
    bedtimeLogs: data.bedtimeLogs ?? d.bedtimeLogs,
  };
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

/** 导入备份 JSON：校验归属与版本，结构防御后返回；非法返回 null（不抛错） */
export function importJson(text: string): AppState | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (parsed == null || typeof parsed !== 'object') return null;
  const p = parsed as { app?: unknown; version?: unknown; data?: unknown };
  if (p.app !== 'focusladder' || p.data == null || typeof p.data !== 'object') return null;
  if (typeof p.version !== 'number' || p.version > SCHEMA_VERSION) return null;
  // 结构防御：与默认态逐字段合并（同 loadState 策略），残缺备份也能安全恢复
  const d = defaultState();
  const data = p.data as Partial<AppState>;
  return {
    profile: { ...d.profile, ...data.profile },
    ladderSessions: data.ladderSessions ?? d.ladderSessions,
    sart: data.sart ?? d.sart,
    gonogo: data.gonogo ?? d.gonogo,
    emotionLogs: data.emotionLogs ?? d.emotionLogs,
    urgeSurfs: data.urgeSurfs ?? d.urgeSurfs,
    ifThenPlans: data.ifThenPlans ?? d.ifThenPlans,
    envAudit: data.envAudit ?? d.envAudit,
    contract: data.contract ?? d.contract,
    lapses: data.lapses ?? d.lapses,
    foundation: data.foundation ?? d.foundation,
    cues: data.cues ?? d.cues,
    bedtimeLogs: data.bedtimeLogs ?? d.bedtimeLogs,
  };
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
