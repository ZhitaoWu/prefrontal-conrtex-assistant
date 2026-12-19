import { icon, type IconName } from './icons';
// 我的：线索库 / if-then / 环境审计 / 行为契约 / 失手记录 / 数据导出 / 外观 / 科学依据
// 渲染纪律：表单绑定一次于 renderMine；列表操作只局部刷新对应容器（不整页重渲，不丢焦点/草稿）
import { getState, commit, uid } from './store-binding';
import { IFTHEN_TEMPLATES } from '../core/seed';
import { lapseRestartSummary } from '../core/stats';
import { exportJson, importJson } from '../core/store';
import { downloadBackup } from './backup';
import { renderScience } from './science';
import { showTab, openLadder } from './app';
import { applyTheme } from '../main';
import { escapeHtml } from './escape';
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

  const group = (id: string, name: IconName, label: string): string =>
    `<details class="setting-group" id="${id}"><summary><span class="action-icon">${icon(name)}</span>${label}</summary><div class="setting-body">`;
  root.innerHTML = `
    <div class="mine-lead"><h1>我的</h1><span class="dim">仅本机保存</span></div>
    ${group('cues', 'brake', '冲动刹车线索')}
      <small id="cue-status" role="status">保留 4–10 个</small>
      <div id="cue-list" style="margin:8px 0"></div>
      <div style="display:flex; gap:6px">
        <input id="cue-input" aria-label="添加线索" maxlength="16" placeholder="应用或游戏名" style="flex:1"/>
        <button id="cue-add">添加</button>
      </div>
    </div></details>
    ${group('plans', 'plan', '行动计划')}
      <p role="status" class="dim" id="plan-status"></p>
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
    </div></details>
    ${group('audit', 'focus', '环境清单 <span id="audit-count"></span>')}
      <div id="audit-list" style="margin-top:8px"></div>
    </div></details>
    ${group('contract', 'note', '写给自己的一句话')}
      <textarea id="contract-text" aria-label="写给自己的一句话" rows="2" style="width:100%">${escapeHtml(s.contract?.text ?? '')}</textarea>
      <select id="contract-intensity" style="margin-top:6px">
        <option value="record">仅记录</option>
        <option value="daily">每日提醒（在今日页展示）</option>
      </select>
      <button id="contract-save" style="margin-top:6px">保存</button> <span id="contract-status" role="status"></span>
    </div></details>
    ${group('lapse-card', 'heart', '失手记录')}
      <div id="lapse-body" style="margin:8px 0"></div>
    </div></details>
    <h2 class="section-label">偏好与数据</h2>
    ${group('backup', 'data', '备份与恢复')}
      <p class="dim" style="margin:6px 0">${import.meta.env.MODE === 'android'
        ? '记录只保存在本机应用内。卸载或清除应用数据会删除记录，想保留请先导出到本机文件夹。'
        : '你的所有记录只存在这台设备的浏览器里。'}</p>
      <button id="export-btn">导出 JSON 备份</button>
      <button class="secondary" id="import-btn">导入备份</button>
      <input type="file" id="import-file" accept=".json,application/json" style="display:none"/>
      <p class="dim" id="import-result" style="margin:6px 0 0"></p>
    </div></details>
    ${group('prefs', 'settings', '外观与声音')}
      <label for="theme-select">外观</label>
      <select id="theme-select" style="margin-top:6px">
        <option value="">跟随系统</option>
        <option value="light">浅色</option>
        <option value="dark">深色</option>
      </select>
    <br/><label for="feedback-select">完成反馈</label>
      <select id="feedback-select" style="margin-top:6px">
        <option value="">跟随使用进度</option>
        <option value="rich">丰富（始终有完成音）</option>
        <option value="fading">渐弱</option>
        <option value="quiet">安静</option>
      </select>
    </div></details>
    <button class="secondary" id="science-btn" aria-label="查看依据与免责声明">科学与边界</button>
  `;

  renderCueList(root);
  renderPlanList(root);
  renderAuditList(root);
  renderLapseBody(root);
  if (s.contract != null) (root.querySelector('#contract-intensity') as HTMLSelectElement).value = s.contract.intensity;

  // 线索添加（绑定一次；提交后仅局部刷新列表，保留输入焦点）
  root.querySelector('#cue-add')!.addEventListener('click', () => {
    const input = root.querySelector<HTMLInputElement>('#cue-input')!;
    const name = input.value.trim();
    const status = root.querySelector('#cue-status')!;
    if (!name) { input.focus(); return; }
    if (getState().cues.some(c => c.name === name)) { status.textContent = '已有这条线索'; return; }
    if (getState().cues.length >= 10) { status.textContent = '已满 10 个，删掉一个再添加'; return; }
    commit(st => ({ ...st, cues: [...st.cues, { id: uid(), name }] }));
    input.value = '';
    renderCueList(root);
    input.focus();
  });

  // 自建 if-then（绑定一次；提交后仅刷新列表区，清空表单）
  root.querySelector('#it-add')!.addEventListener('click', () => {
    const triggerEl = root.querySelector('#it-trigger') as HTMLInputElement;
    const actionEl = root.querySelector('#it-action') as HTMLInputElement;
    const trigger = triggerEl.value.trim();
    const action = actionEl.value.trim();
    if (!trigger || !action) {
      (trigger ? actionEl : triggerEl).focus();
      root.querySelector('#plan-status')!.textContent = '请填写触发情境和行动';
      return;
    }
    addPlan(root, trigger, action);
    triggerEl.value = '';
    actionEl.value = '';
  });

  // 外观主题
  const themeSelect = root.querySelector<HTMLSelectElement>('#theme-select')!;
  themeSelect.value = localStorage.getItem('focusladder:theme') ?? '';
  themeSelect.addEventListener('change', () => {
    const theme = themeSelect.value;
    if (theme === 'light' || theme === 'dark') localStorage.setItem('focusladder:theme', theme);
    else localStorage.removeItem('focusladder:theme');
    applyTheme(theme);
  });

  // 完成反馈（奖励递减曲线的手动覆盖）
  const feedbackSelect = root.querySelector<HTMLSelectElement>('#feedback-select')!;
  feedbackSelect.value = s.profile.feedbackOverride ?? '';
  feedbackSelect.addEventListener('change', () => {
    const v = feedbackSelect.value as '' | 'rich' | 'fading' | 'quiet';
    commit(st => ({
      ...st,
      profile: { ...st.profile, feedbackOverride: v === '' ? undefined : v },
    }));
  });

  root.querySelector('#contract-text')!.addEventListener('input', () => { root.querySelector('#contract-status')!.textContent = ''; });
  root.querySelector('#contract-intensity')!.addEventListener('change', () => { root.querySelector('#contract-status')!.textContent = ''; });
  // 契约
  root.querySelector('#contract-save')!.addEventListener('click', () => {
    const text = (root.querySelector('#contract-text') as HTMLTextAreaElement).value.trim();
    const intensity = (root.querySelector('#contract-intensity') as HTMLSelectElement).value as 'record' | 'daily';
    commit(st => ({ ...st, contract: text.length > 0 ? { text, intensity, createdAt: Date.now() } : null }));
    root.querySelector('#contract-status')!.textContent = text ? '已保存' : '已清空';
  });

  // 导出
  root.querySelector('#export-btn')!.addEventListener('click', () => {
    downloadBackup(exportJson(getState()));
  });

  // 导入（覆盖确认 → 校验 → 整体替换；失败给出行内提示，不抛错）
  const importResult = root.querySelector<HTMLElement>('#import-result')!;
  root.querySelector('#import-btn')!.addEventListener('click', () => {
    (root.querySelector('#import-file') as HTMLInputElement).click();
  });
  root.querySelector('#import-file')!.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file == null) return;
    root.querySelector<HTMLDetailsElement>('#backup')!.open = true;
    importResult.textContent = '';
    void file.text().then(text => {
      const restored = importJson(text);
      if (restored == null) {
        importResult.textContent = '导入失败：这不是有效的专注阶梯备份文件。';
        return;
      }
      if (!window.confirm('导入将覆盖当前设备上的全部记录（当前数据不会被保留）。确定？')) return;
      commit(st => ({ ...restored, profile: { ...restored.profile, onboarded: st.profile.onboarded } }));
      importResult.textContent = '导入成功 ✓';
      window.setTimeout(() => showTab('mine'), 600);
    }).catch(() => {
      importResult.textContent = '导入失败：请检查文件能否读取，以及本机是否有足够的存储空间。';
    });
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
  root.querySelector('#cue-status')!.textContent = cues.length < 4 ? '再添加 ' + (4-cues.length) + ' 个可开始练习' : '已添加 ' + cues.length + ' / 10';
  el.innerHTML = cues.length === 0
    ? '<p class="dim">还没有线索。至少 4 个才能开始冲动刹车。</p>'
    : cues.map(c =>
      `<span class="cue-chip">${escapeHtml(c.name)} <button class="cue-del" data-id="${escapeHtml(c.id)}" aria-label="删除 ${escapeHtml(c.name)}">×</button></span>`,
    ).join(' ');

  el.querySelectorAll<HTMLButtonElement>('.cue-del').forEach(btn => {
    btn.addEventListener('click', () => {
      commit(s => ({ ...s, cues: s.cues.filter(c => c.id !== btn.dataset.id) }));
      renderCueList(root);   // 局部刷新，不动表单与焦点
    });
  });
}

function addPlan(root: HTMLElement, trigger: string, action: string): void {
  const existing = getState().ifThenPlans.find(p => p.trigger === trigger && p.action === action);
  commit(s => ({ ...s, ifThenPlans: existing
    ? s.ifThenPlans.map(p => p.id === existing.id ? { ...p, active: true } : p)
    : [...s.ifThenPlans, { id: uid(), trigger, action, active: true, createdAt: Date.now() }],
  }));
  root.querySelectorAll<HTMLDetailsElement>('#plans details').forEach(d => { d.open = false; });
  renderPlanList(root);
  root.querySelector('#plan-status')!.textContent = existing?.active ? '这条计划已经启用' : '已添加到今日计划';
  const rows = root.querySelectorAll<HTMLInputElement>('#plan-list input');
  const selected = existing ? [...rows].find(r => r.dataset.id === existing.id) : rows[rows.length-1];
  selected?.focus();
  selected?.scrollIntoView({ block: 'nearest' });
}

function renderPlanList(root: HTMLElement): void {
  root.querySelector('#plan-status')!.textContent = '';
  const plans = getState().ifThenPlans;
  const el = root.querySelector<HTMLElement>('#plan-list')!;
  el.innerHTML = plans.length === 0
    ? '<p class="dim">还没有计划。启用一条，它会在今日页出现。</p>'
    : plans.map(p => `
      <div class="plan-row">
        <label><input type="checkbox" data-id="${escapeHtml(p.id)}" ${p.active ? 'checked' : ''}/> ${escapeHtml(p.trigger)}，${escapeHtml(p.action)}</label>
        <button class="secondary plan-del" data-id="${escapeHtml(p.id)}">删除</button>
      </div>`).join('');

  el.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', () => {
      root.querySelector('#plan-status')!.textContent = cb.checked ? '已添加到今日计划' : '已暂停这条计划';
      commit(s => ({ ...s, ifThenPlans: s.ifThenPlans.map(p => p.id === cb.dataset.id ? { ...p, active: cb.checked } : p) }));
    });
  });
  el.querySelectorAll<HTMLButtonElement>('.plan-del').forEach(btn => {
    btn.addEventListener('click', () => {
      commit(s => ({ ...s, ifThenPlans: s.ifThenPlans.filter(p => p.id !== btn.dataset.id) }));
      renderPlanList(root);   // 局部刷新
    });
  });

  const tpl = root.querySelector<HTMLElement>('#plan-templates')!;
  tpl.innerHTML = IFTHEN_TEMPLATES.map((t, i) =>
    `<button class="secondary tpl-btn" data-i="${i}"><span>${escapeHtml(t.trigger)}，<br/><b>${escapeHtml(t.action)}</b></span><span aria-hidden="true">＋</span></button>`,
  ).join('');
  tpl.querySelectorAll<HTMLButtonElement>('.tpl-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = IFTHEN_TEMPLATES[Number(btn.dataset.i)]!;
      addPlan(root, t.trigger, t.action);
    });
  });
}

/** 失手卡常态：触发按钮 + 统计 */
function renderLapseBody(root: HTMLElement): void {
  const s = getState();
  const restart = lapseRestartSummary(s.lapses, s.ladderSessions, new Date());
  const body = root.querySelector<HTMLElement>('#lapse-body')!;
  if (body == null) return;
  body.innerHTML = `
    <div style="margin:8px 0">
      ${TRIGGERS.map(t => `<button class="secondary lapse-btn" data-t="${t.id}">${t.label}</button>`).join(' ')}
    </div>
    ${s.lapses.length ? `<p class="dim">最近 ${Math.min(s.lapses.length,5)} 条：${s.lapses.slice(-5).reverse().map(l => TRIGGERS.find(t => t.id === l.trigger)?.label).join('、')}</p>
    <p class="dim">${restart.rate == null ? '' : '24 小时内重启率：' + Math.round(restart.rate * 100) + '% · '}待观察：${restart.pending} 条</p>
    <small class="dim">重新开始训练就算重启，提前结束也算。</small>` : '<p class="dim">选择一次忍不住刷手机的原因。</p>'}`;
  body.querySelectorAll<HTMLButtonElement>('.lapse-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      commit(st => ({ ...st, lapses: [...st.lapses, { ts: Date.now(), trigger: btn.dataset.t as LapseTrigger }] }));
      renderLapseFeedback(root, btn.dataset.t as LapseTrigger);
    });
  });
}

/** 失手记录后的反馈与重启引导（复吸闭环：核心指标是 24 小时内回来——总结论 C7） */
function renderLapseFeedback(root: HTMLElement, trigger: LapseTrigger): void {
  const label = TRIGGERS.find(t => t.id === trigger)?.label ?? trigger;
  const body = root.querySelector<HTMLElement>('#lapse-body')!;
  if (body == null) return;
  body.innerHTML = `
    <p style="margin:8px 0 4px"><b>记下了</b>（${label}）。</p>
    <p class="dim" style="margin:0 0 10px">要不要从 2 分钟重新开始？</p>
    <button id="lapse-restart">选个 2 分钟练习</button>
    <button class="secondary" id="lapse-back">先不了</button>`;
  body.querySelector('#lapse-restart')!.addEventListener('click', () => openLadder(1, 'mine'));
  body.querySelector('#lapse-back')!.addEventListener('click', () => renderLapseBody(root));
}

function renderAuditList(root: HTMLElement): void {
  const items = getState().envAudit;
  function updateCount(): void {
    const current = getState().envAudit;
    root.querySelector('#audit-count')!.textContent = current.filter(i => i.done).length + '/' + current.length;
  }
  updateCount();
  const el = root.querySelector<HTMLElement>('#audit-list')!;
  el.innerHTML = items.map((i, index) => `
    ${items[index-1]?.category !== i.category ? `<h3 class="section-label">${escapeHtml(i.category)}</h3>` : ''}
    <div class="plan-row">
      <label><input type="checkbox" data-id="${escapeHtml(i.id)}" ${i.done ? 'checked' : ''}/> ${escapeHtml(i.title)}</label>
    </div>`).join('');
  el.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', () => {
      commit(s => ({
        ...s,
        envAudit: s.envAudit.map(i => i.id === cb.dataset.id
          ? { ...i, done: cb.checked, doneAt: cb.checked ? Date.now() : undefined }
          : i),
      }));
      updateCount();
    });
  });
}
