import { describe, it, expect } from 'vitest';
import { loadState, saveState, createStore, exportJson, importJson, SCHEMA_VERSION, defaultState } from '../src/core/store';
import { ENV_AUDIT_ITEMS, IFTHEN_TEMPLATES, DEFAULT_CUES } from '../src/core/seed';

class MemoryStorage implements Storage {
  map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  key(i: number) { return [...this.map.keys()][i] ?? null; }
  removeItem(k: string) { this.map.delete(k); }
  setItem(k: string, v: string) { this.map.set(k, v); }
}

describe('seed 预置数据', () => {
  it('环境审计 15 项，每项有 id/title/category', () => {
    expect(ENV_AUDIT_ITEMS.length).toBe(15);
    expect(ENV_AUDIT_ITEMS.every(i => i.id && i.title && i.category)).toBe(true);
    expect(new Set(ENV_AUDIT_ITEMS.map(i => i.id)).size).toBe(15);
  });
  it('if-then 模板 8 个，含触发与行动', () => {
    expect(IFTHEN_TEMPLATES.length).toBe(8);
    expect(IFTHEN_TEMPLATES.every(t => t.trigger.length > 0 && t.action.length > 0)).toBe(true);
  });
  it('默认线索 8 个常见高刺激 App/游戏', () => {
    expect(DEFAULT_CUES.length).toBe(8);
    expect(DEFAULT_CUES.every(c => c.name.length > 0)).toBe(true);
  });
});

describe('loadState / saveState', () => {
  it('无数据返回默认态：未引导、第 1 档、rich 反馈、审计未做', () => {
    const s = loadState(new MemoryStorage());
    expect(s.profile.onboarded).toBe(false);
    expect(s.profile.ladderLevel).toBe(1);
    expect(s.profile.quietMode).toBe('rich');
    expect(s.envAudit.length).toBe(15);
    expect(s.envAudit.every(i => !i.done)).toBe(true);
    expect(s.cues.length).toBe(8);
    expect(s.contract).toBeNull();
  });

  it('roundtrip：save 后 load 等值', () => {
    const st = new MemoryStorage();
    const s = defaultState();
    s.profile.ladderLevel = 3;
    s.ladderSessions.push({
      id: 'x', mode: 'real', level: 3, plannedSec: 300, actualSec: 300,
      status: 'completed', rating: 4, taskNote: '读文献', startedAt: 1, endedAt: 301_000,
    });
    saveState(st, s);
    const loaded = loadState(st);
    expect(loaded.profile.ladderLevel).toBe(3);
    expect(loaded.ladderSessions.length).toBe(1);
    expect(loaded.ladderSessions[0]!.taskNote).toBe('读文献');
  });

  it('损坏 JSON：返回默认态，并把原始内容备份', () => {
    const st = new MemoryStorage();
    st.setItem('focusladder:state', '{oops not json');
    const s = loadState(st);
    expect(s.profile.onboarded).toBe(false);
    expect(st.getItem('focusladder:backup')).toBe('{oops not json');
  });

  it('v1 数据迁移：无 bedtimeLogs 字段时补默认空数组', () => {
    const st = new MemoryStorage();
    const v1 = defaultState() as unknown as Record<string, unknown>;
    delete v1.bedtimeLogs;
    v1.profile = { onboarded: true, ladderLevel: 2, quietMode: 'fading' };
    st.setItem('focusladder:state', JSON.stringify({ schemaVersion: 1, data: v1 }));
    const s = loadState(st);
    expect(s.bedtimeLogs).toEqual([]);
    expect(s.profile.ladderLevel).toBe(2);   // 其余字段不受迁移影响
  });

  it('合法 JSON 但结构残缺（缺多数数组）时按默认态补齐，不白屏', () => {
    const st = new MemoryStorage();
    st.setItem('focusladder:state', JSON.stringify({
      schemaVersion: 2,
      data: { profile: { onboarded: true, ladderLevel: 3, quietMode: 'rich' } },   // 缺 12 个字段
    }));
    const s = loadState(st);
    expect(s.profile.onboarded).toBe(true);          // 保留已有值
    expect(s.profile.ladderLevel).toBe(3);
    expect(s.ladderSessions).toEqual([]);            // 缺失数组全部补齐
    expect(s.sart).toEqual([]);
    expect(s.gonogo).toEqual([]);
    expect(s.emotionLogs).toEqual([]);
    expect(s.urgeSurfs).toEqual([]);
    expect(s.ifThenPlans).toEqual([]);
    expect(s.envAudit.length).toBe(15);              // 默认审计清单
    expect(s.contract).toBeNull();
    expect(s.lapses).toEqual([]);
    expect(s.foundation).toEqual([]);
    expect(s.cues.length).toBe(8);
    expect(s.bedtimeLogs).toEqual([]);
  });

  it('未来版本数据（schemaVersion 更高）备份后回落默认态', () => {
    const st = new MemoryStorage();
    const raw = JSON.stringify({ schemaVersion: 99, data: { profile: { onboarded: true } } });
    st.setItem('focusladder:state', raw);
    const s = loadState(st);
    expect(s.profile.onboarded).toBe(false);         // 回落默认
    expect(st.getItem('focusladder:backup')).toBe(raw);  // 原始数据备份
  });

  it('data 为字符串等结构错误时写备份并回落', () => {
    const st = new MemoryStorage();
    const raw = JSON.stringify({ schemaVersion: 2, data: 'oops' });
    st.setItem('focusladder:state', raw);
    expect(loadState(st).profile.onboarded).toBe(false);
    expect(st.getItem('focusladder:backup')).toBe(raw);
  });

  it('非法数组和越界档位不会被加载，并保留原始数据供恢复', () => {
    const st = new MemoryStorage();
    const raw = JSON.stringify({ schemaVersion: 2, data: {
      profile: { onboarded: true, ladderLevel: 999, quietMode: 'rich' },
      ladderSessions: 'not-an-array',
    } });
    st.setItem('focusladder:state', raw);
    expect(loadState(st).profile.onboarded).toBe(false);
    expect(st.getItem('focusladder:backup')).toBe(raw);
  });

  it('识别并清除早期跳过基线时写入的占位 0 分', () => {
    const st = new MemoryStorage();
    st.setItem('focusladder:state', JSON.stringify({ schemaVersion: 2, data: {
      profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich', baseline: {
        sart: { date: 0, commissionErrors: 0, omissions: 0, goRtMs: 0, rtVariabilityMs: 0, score: 0 },
        selfRatings: { focus: 3, emotion: 3, learning: 3 }, at: 0,
      } },
    } }));
    expect(loadState(st).profile.baseline?.sart).toBeUndefined();
  });

  it('保存的数据带 schemaVersion', () => {
    const st = new MemoryStorage();
    saveState(st, defaultState());
    const raw = JSON.parse(st.getItem('focusladder:state')!) as { schemaVersion: number };
    expect(raw.schemaVersion).toBe(SCHEMA_VERSION);
  });
});

describe('createStore', () => {
  it('setState 触发订阅；退订后不再触发', () => {
    const store = createStore(defaultState());
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.setState(s => ({ ...s, profile: { ...s.profile, ladderLevel: 5 } }));
    expect(store.getState().profile.ladderLevel).toBe(5);
    expect(calls).toBe(1);
    off();
    store.setState(s => s);
    expect(calls).toBe(1);
  });
});

describe('exportJson / importJson 往返', () => {
  it.each([
    { profile: { ladderLevel: 1.5 } },
    { profile: { ladderLevel: null } },
    { profile: { onboarded: null } },
    { profile: { quietMode: ['rich'] } },
    { profile: {}, cues: [{ id: 'same', name: '一' }, { id: 'same', name: '二' }] },
    { profile: {}, contract: { text: '约定', intensity: ['daily'], createdAt: 1 } },
  ])('拒绝会破坏界面或操作语义的字段：%j', data => {
    const payload = JSON.stringify({ app: 'focusladder', version: 2, data });
    expect(importJson(payload)).toBeNull();
    const storage = new MemoryStorage();
    const raw = JSON.stringify({ schemaVersion: 2, data });
    storage.setItem('focusladder:state', raw);
    expect(loadState(storage)).toEqual(defaultState());
    expect(storage.getItem('focusladder:backup')).toBe(raw);
  });

  it('导出→导入 往返等值', () => {
    const s = defaultState();
    s.profile.ladderLevel = 4;
    s.ladderSessions.push({
      id: 'x', mode: 'real', level: 3, plannedSec: 300, actualSec: 300,
      status: 'completed', rating: 4, taskNote: '读文献', startedAt: 1, endedAt: 301_000,
    });
    s.emotionLogs.push({ ts: 2, coarse: '低落', granular: '空虚' });
    const restored = importJson(exportJson(s));
    expect(restored).not.toBeNull();
    expect(restored!.profile.ladderLevel).toBe(4);
    expect(restored!.ladderSessions).toEqual(s.ladderSessions);
    expect(restored!.emotionLogs).toEqual(s.emotionLogs);
  });

  it('拒绝非本应用 JSON / 缺 data / data 非对象', () => {
    expect(importJson('{"app":"other","version":1,"data":{}}')).toBeNull();
    expect(importJson('{"version":1,"data":{}}')).toBeNull();
    expect(importJson('{"app":"focusladder","version":1}')).toBeNull();
    expect(importJson('{"app":"focusladder","version":1,"data":"str"}')).toBeNull();
    expect(importJson('not json at all')).toBeNull();
  });

  it('拒绝更高版本的数据', () => {
    expect(importJson(`{"app":"focusladder","version":${SCHEMA_VERSION + 5},"data":{}}`)).toBeNull();
    expect(importJson('{"app":"focusladder","version":-1,"data":{}}')).toBeNull();
    expect(importJson('{"app":"focusladder","version":1,"data":{"profile":{"ladderLevel":999}}}')).toBeNull();
    expect(importJson('{"app":"focusladder","version":1,"data":{"profile":{},"ladderSessions":"bad"}}')).toBeNull();
  });

  it('导入内容经结构防御补齐（复用 loadState 的合并逻辑）', () => {
    const restored = importJson('{"app":"focusladder","version":1,"data":{"profile":{"onboarded":true}}}');
    expect(restored!.profile.onboarded).toBe(true);
    expect(restored!.ladderSessions).toEqual([]);
    expect(restored!.cues.length).toBe(8);
  });
});

describe('exportJson', () => {
  it('输出含 app/version/exportedAt/data 的合法 JSON', () => {
    const s = defaultState();
    const parsed = JSON.parse(exportJson(s)) as {
      app: string; version: number; exportedAt: string; data: typeof s;
    };
    expect(parsed.app).toBe('focusladder');
    expect(parsed.version).toBe(SCHEMA_VERSION);
    expect(typeof parsed.exportedAt).toBe('string');
    expect(parsed.data.profile.ladderLevel).toBe(1);
  });
});
