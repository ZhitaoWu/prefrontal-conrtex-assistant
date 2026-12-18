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

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isInteger(value: unknown, min: number, max: number): value is number {
  return isFiniteNumber(value, min, max) && Number.isInteger(value);
}

function isOneOf(value: unknown, options: string[]): boolean {
  return isString(value) && options.includes(value);
}

function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isSartResult(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return isFiniteNumber(value.date) && isFiniteNumber(value.commissionErrors, 0, 78)
    && isFiniteNumber(value.omissions, 0, 78) && isFiniteNumber(value.goRtMs, 0, 60_000)
    && isFiniteNumber(value.rtVariabilityMs, 0, 60_000) && isFiniteNumber(value.score, 0, 100);
}

function isAppState(value: unknown): value is AppState {
  if (!isRecord(value) || !isRecord(value.profile)) return false;
  const profile = value.profile;
  if (profile.onboarded !== undefined && typeof profile.onboarded !== 'boolean') return false;
  if (profile.ladderLevel !== undefined && !isInteger(profile.ladderLevel, 1, 7)) return false;
  if (profile.quietMode !== undefined && !isOneOf(profile.quietMode, ['rich', 'fading', 'quiet'])) return false;
  if (profile.feedbackOverride != null && !isOneOf(profile.feedbackOverride, ['rich', 'fading', 'quiet'])) return false;
  if (profile.lastActiveDate != null && !isDateKey(profile.lastActiveDate)) return false;
  if (profile.baseline != null) {
    if (!isRecord(profile.baseline) || !isFiniteNumber(profile.baseline.at)) return false;
    const baseline = profile.baseline;
    if (baseline.sart != null && !isSartResult(baseline.sart)) return false;
    if (baseline.selfRatings != null) {
      const ratings = baseline.selfRatings;
      if (!isRecord(ratings) || !['focus', 'emotion', 'learning'].every(key => isFiniteNumber(ratings[key], 1, 5))) return false;
    }
  }
  const arrays: Record<string, (item: unknown) => boolean> = {
    ladderSessions: item => isRecord(item) && isString(item.id) && isOneOf(item.mode, ['guided', 'real'])
      && isInteger(item.level, 1, 7) && isFiniteNumber(item.plannedSec) && isFiniteNumber(item.actualSec)
      && isOneOf(item.status, ['completed', 'abandoned']) && isFiniteNumber(item.startedAt)
      && isFiniteNumber(item.endedAt) && (item.rating == null || isInteger(item.rating, 1, 5))
      && (item.taskNote == null || isString(item.taskNote)),
    sart: isSartResult,
    gonogo: item => isRecord(item) && isFiniteNumber(item.date) && isFiniteNumber(item.nogoAccuracy, 0, 1)
      && isFiniteNumber(item.goRtMs) && isFiniteNumber(item.falseAlarms) && isFiniteNumber(item.omissions)
      && isFiniteNumber(item.stimMs, 400, 1500)
      && (item.nextStimMs == null || isFiniteNumber(item.nextStimMs, 400, 1500)),
    emotionLogs: item => isRecord(item) && isFiniteNumber(item.ts) && isString(item.coarse)
      && isString(item.granular) && (item.note == null || isString(item.note)),
    urgeSurfs: item => isRecord(item) && isFiniteNumber(item.ts)
      && isFiniteNumber(item.urgeBefore, 0, 10) && isFiniteNumber(item.urgeAfter, 0, 10),
    ifThenPlans: item => isRecord(item) && isString(item.id) && isString(item.trigger)
      && isString(item.action) && typeof item.active === 'boolean' && isFiniteNumber(item.createdAt),
    envAudit: item => isRecord(item) && isString(item.id) && isString(item.title) && isString(item.category)
      && typeof item.done === 'boolean' && (item.doneAt == null || isFiniteNumber(item.doneAt)),
    lapses: item => isRecord(item) && isFiniteNumber(item.ts)
      && isOneOf(item.trigger, ['boredom', 'stress', 'bedtime', 'social', 'habit', 'other'])
      && (item.note == null || isString(item.note)),
    foundation: item => isRecord(item) && isDateKey(item.date) && isFiniteNumber(item.sleepBucket, 0, 3)
      && Number.isInteger(item.sleepBucket) && isFiniteNumber(item.exerciseBucket, 0, 2) && Number.isInteger(item.exerciseBucket),
    cues: item => isRecord(item) && isString(item.id) && isString(item.name),
    bedtimeLogs: item => isRecord(item) && isDateKey(item.date)
      && (item.actualLightsOut == null || (isString(item.actualLightsOut) && /^([01]\d|2[0-3]):[0-5]\d$/.test(item.actualLightsOut)))
      && (item.winddownMin == null || isFiniteNumber(item.winddownMin))
      && (item.oneThing == null || isString(item.oneThing)),
  };
  if (value.contract != null && !(isRecord(value.contract) && isString(value.contract.text)
    && isOneOf(value.contract.intensity, ['record', 'daily']) && isFiniteNumber(value.contract.createdAt))) return false;
  for (const [key, check] of Object.entries(arrays)) {
    const candidate = value[key];
    if (candidate != null) {
      if (!Array.isArray(candidate) || !candidate.every(check)) return false;
      const ids = candidate.filter(isRecord).filter(item => 'id' in item).map(item => item.id);
      if (new Set(ids).size !== ids.length) return false;
    }
  }
  return true;
}

function mergeState(data: unknown): AppState | null {
  if (!isAppState(data)) return null;
  const d = defaultState();
  const profile = { ...d.profile, ...data.profile };
  const baseline = profile.baseline;
  if (baseline?.sart != null && baseline.sart.date === 0 && baseline.sart.score === 0
    && baseline.sart.commissionErrors === 0 && baseline.sart.omissions === 0
    && baseline.sart.goRtMs === 0 && baseline.sart.rtVariabilityMs === 0) {
    const { sart: _placeholder, ...realBaseline } = baseline;
    profile.baseline = realBaseline;
  }
  return {
    profile,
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
  if (!isRecord(p) || !isFiniteNumber(p.schemaVersion ?? SCHEMA_VERSION, 1, SCHEMA_VERSION)
    || !Number.isInteger(p.schemaVersion ?? SCHEMA_VERSION) || !isRecord(p.data)) {
    storage.setItem(BACKUP_KEY, raw);
    return defaultState();
  }
  // 未来版本的数据（schemaVersion 高于当前）：备份后回落，避免按未知结构加载
  const state = mergeState(p.data);
  if (state == null) {
    storage.setItem(BACKUP_KEY, raw);
    return defaultState();
  }
  return state;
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
  if (!isRecord(p) || p.app !== 'focusladder' || !isRecord(p.data)
    || !isFiniteNumber(p.version, 1, SCHEMA_VERSION) || !Number.isInteger(p.version)) return null;
  return mergeState(p.data);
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
