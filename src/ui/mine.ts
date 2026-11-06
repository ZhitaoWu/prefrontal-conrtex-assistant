// 我的：线索库 / if-then / 环境审计 / 行为契约 / 失手记录 / 数据导出 / 科学依据
import { getState, commit, uid } from './store-binding';
import { IFTHEN_TEMPLATES } from '../core/seed';
import { lapseRestartRate } from '../core/stats';
import { exportJson } from '../core/store';
import { renderScience } from './science';
import { showTab } from './app';
import { applyTheme } from '../main';
import type { LapseTrigger } from '../core/types';

const TRIGGERS: { id: LapseTrigger; label: string }[] = [
  { id: 'boredom', label: '无聊' },
  { id: 'stress', label: '压力' },
  { id: 'bedtime', label: '睡前' },
  { id: 'social', label: '社交诱发' },
  { id: 'habit', label: '无意识习惯' },
  { id: 'other', label: '其他' },
];

export function renderMine(root: HTMLElement): void {
  const s = getState();
  const restart = lapseRestartRate(s.lapses, s.ladderSessions, new Date());

  root.innerHTML = `
    <div class="card">
      <b>线索库</b> · 冲动刹车的 No-Go 刺激（保留 4-10 个）
      <div id="cue-list" style="margin:8px 0"></div>
      <div style="display:flex; gap:6px">
        <input id="cue-input" placeholder="添加你最常刷的 App/游戏" style="flex:1"/>
        <button id="cue-add">添加</button>
      </div>
    </div>

    <div class="card">
      <b>if-then 计划</b> · "当…我就…"（d≈0.65 的执行意图）
      <div id="plan-list" style="margin:8px 0"></div>
      <details>
        <summary class="dim">从模板创建</summary>
        <div id="plan-templates" style="margin-top:6px"></div>
      </details>
      <details style="margin-top:8px">
        <summary class="dim">自己写一条</summary>
        <div style="margin-top:6px">
          <input id="it-trigger" placeholder="当……" style="width:100%"/>
          <input id="it-action" placeholder="我就……" style="width:100%; margin-top:6px"/>
          <button id="it-add" style="margin-top:6px">创建</button>
        </div>
      </details>
    </div>

    <div class="card">
      <b>环境审计</b> · 刺激控制清单（完成 ${s.envAudit.filter(i => i.done).length}/15）
      <div id="audit-list" style="margin-top:8px"></div>
    </div>

    <div class="card">
      <b>行为契约</b> · 写给自己的一句话
      <textarea id="contract-text" rows="2" style="width:100%">${s.contract?.text ?? ''}</textarea>
      <select id="contract-intensity" style="margin-top:6px">
        <option value="record">仅记录</option>
        <option value="daily">每日提醒（在今日页展示）</option>
      </select>
      <button id="contract-save" style="margin-top:6px">保存</button>
    </div>

    <div class="card">
      <b>失手记录</b> · 失手不是失败，是数据
      <div style="margin:8px 0">
        ${TRIGGERS.map(t => `<button class="secondary lapse-btn" data-t="${t.id}">${t.label}</button>`).join(' ')}
      </div>
      <p class="dim">${restart == null ? '还没有记录。' : `失手后 24 小时内重启率：${Math.round(restart * 100)}%（关键指标：24 小时内回来）`} 最近 ${Math.min(s.lapses.length, 5)} 条：${s.lapses.slice(-5).reverse().map(l => TRIGGERS.find(t => t.id === l.trigger)?.label ?? '?').join('、') || '—'}</p>
    </div>

    <div class="card">
      <b>数据</b> · 100% 本机存储
      <p class="dim" style="margin:6px 0">你的所有记录只存在这台设备的浏览器里。</p>
      <button id="export-btn">导出 JSON 备份</button>
    </div>

    <div class="card">
      <b>外观</b>
      <select id="theme-select" style="margin-top:6px">
        <option value="">跟随系统</option>
        <option value="light">浅色</option>
        <option value="dark">深色</option>
      </select>
    </div>

    <div class="card">
      <b>科学与边界</b>
      <button class="secondary" id="science-btn" style="margin-top:6px">查看依据与免责声明</button>
    </div>
  `;

  renderCueList(root);
  renderPlanList(root);
  renderAuditList(root);
  if (s.contract != null) (root.querySelector('#contract-intensity') as HTMLSelectElement).value = s.contract.intensity;

  // 外观主题
  const themeSelect = root.querySelector<HTMLSelectElement>('#theme-select')!;
  themeSelect.value = localStorage.getItem('focusladder:theme') ?? '';
  themeSelect.addEventListener('change', () => {
    const theme = themeSelect.value;
    if (theme === 'light' || theme === 'dark') localStorage.setItem('focusladder:theme', theme);
    else localStorage.removeItem('focusladder:theme');
    applyTheme(theme);
  });

  // 契约
  root.querySelector('#contract-save')!.addEventListener('click', () => {
    const text = (root.querySelector('#contract-text') as HTMLTextAreaElement).value.trim();
    const intensity = (root.querySelector('#contract-intensity') as HTMLSelectElement).value as 'record' | 'daily';
    commit(st => ({ ...st, contract: text.length > 0 ? { text, intensity, createdAt: Date.now() } : null }));
  });

  // 失手
  root.querySelectorAll<HTMLButtonElement>('.lapse-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      commit(st => ({ ...st, lapses: [...st.lapses, { ts: Date.now(), trigger: btn.dataset.t as LapseTrigger }] }));
      showTab('mine');
    });
  });

  // 导出
  root.querySelector('#export-btn')!.addEventListener('click', () => {
    const blob = new Blob([exportJson(getState())], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `focusladder-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });

  // 科学依据
  root.querySelector('#science-btn')!.addEventListener('click', () => {
    root.innerHTML = '';
    renderScience(root, () => showTab('mine'));
  });
}

function renderCueList(root: HTMLElement): void {
  const cues = getState().cues;
  const el = root.querySelector<HTMLElement>('#cue-list')!;
  el.innerHTML = cues.map(c =>
    `<span class="cue-chip">${c.name} <button class="cue-del" data-id="${c.id}" title="删除">×</button></span>`,
  ).join(' ');

  root.querySelector('#cue-add')!.addEventListener('click', () => {
    const input = root.querySelector<HTMLInputElement>('#cue-input')!;
    const name = input.value.trim();
    if (name.length === 0 || cues.length >= 10) return;
    commit(s => ({ ...s, cues: [...s.cues, { id: uid(), name }] }));
    input.value = '';
    showTab('mine');
  });
  el.querySelectorAll<HTMLButtonElement>('.cue-del').forEach(btn => {
    btn.addEventListener('click', () => {
      commit(s => ({ ...s, cues: s.cues.filter(c => c.id !== btn.dataset.id) }));
      showTab('mine');
    });
  });
}

function renderPlanList(root: HTMLElement): void {
  const plans = getState().ifThenPlans;
  const el = root.querySelector<HTMLElement>('#plan-list')!;
  el.innerHTML = plans.length === 0
    ? '<p class="dim">还没有计划。启用一条，它会在今日页出现。</p>'
    : plans.map(p => `
      <div class="plan-row">
        <label><input type="checkbox" data-id="${p.id}" ${p.active ? 'checked' : ''}/> ${p.trigger}，${p.action}</label>
        <button class="secondary plan-del" data-id="${p.id}">删</button>
      </div>`).join('');

  el.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', () => {
      commit(s => ({ ...s, ifThenPlans: s.ifThenPlans.map(p => p.id === cb.dataset.id ? { ...p, active: cb.checked } : p) }));
    });
  });
  el.querySelectorAll<HTMLButtonElement>('.plan-del').forEach(btn => {
    btn.addEventListener('click', () => {
      commit(s => ({ ...s, ifThenPlans: s.ifThenPlans.filter(p => p.id !== btn.dataset.id) }));
      showTab('mine');
    });
  });

  const tpl = root.querySelector<HTMLElement>('#plan-templates')!;
  tpl.innerHTML = IFTHEN_TEMPLATES.map((t, i) =>
    `<button class="secondary tpl-btn" data-i="${i}">用这条</button> <span class="dim">${t.trigger}，${t.action}</span><br/>`,
  ).join('');
  tpl.querySelectorAll<HTMLButtonElement>('.tpl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = IFTHEN_TEMPLATES[Number(btn.dataset.i)]!;
      commit(s => ({ ...s, ifThenPlans: [...s.ifThenPlans, { id: uid(), trigger: t.trigger, action: t.action, active: true, createdAt: Date.now() }] }));
      showTab('mine');
    });
  });

  root.querySelector('#it-add')!.addEventListener('click', () => {
    const trigger = (root.querySelector('#it-trigger') as HTMLInputElement).value.trim();
    const action = (root.querySelector('#it-action') as HTMLInputElement).value.trim();
    if (trigger.length === 0 || action.length === 0) return;
    commit(s => ({ ...s, ifThenPlans: [...s.ifThenPlans, { id: uid(), trigger, action, active: true, createdAt: Date.now() }] }));
    showTab('mine');
  });
}

function renderAuditList(root: HTMLElement): void {
  const items = getState().envAudit;
  const el = root.querySelector<HTMLElement>('#audit-list')!;
  el.innerHTML = items.map(i => `
    <div class="plan-row">
      <label><input type="checkbox" data-id="${i.id}" ${i.done ? 'checked' : ''}/> <span class="dim">[${i.category}]</span> ${i.title}</label>
    </div>`).join('');
  el.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', () => {
      commit(s => ({
        ...s,
        envAudit: s.envAudit.map(i => i.id === cb.dataset.id
          ? { ...i, done: cb.checked, doneAt: cb.checked ? Date.now() : undefined }
          : i),
      }));
    });
  });
}
