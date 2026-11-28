// 应用骨架与 tab 路由（PRODUCT-SPEC §6 界面地图）
import { renderToday } from './today';
import { renderTrain } from './train';
import { renderEmotion } from './emotion';
import { renderTrends } from './trends';
import { renderMine } from './mine';
import { mountUrgeSurfButton } from './urge-surf';
import { getState, commit } from './store-binding';
import { renderOnboarding } from './onboarding';
import { renderLadder } from './ladder';
import { renderSart } from './sart';

export type TabId = 'today' | 'train' | 'emotion' | 'trends' | 'mine';

const TABS: { id: TabId; label: string; render: (main: HTMLElement) => void }[] = [
  { id: 'today', label: '今日', render: renderToday },
  { id: 'train', label: '训练', render: renderTrain },
  { id: 'emotion', label: '情绪', render: renderEmotion },
  { id: 'trends', label: '趋势', render: renderTrends },
  { id: 'mine', label: '我的', render: renderMine },
];

let currentTab: TabId = 'today';
let mainEl: HTMLElement | null = null;

function switchTab(id: TabId): void {
  currentTab = id;
  document.querySelectorAll<HTMLButtonElement>('.tabbar button').forEach(btn => {
    const active = btn.dataset.tab === id;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-current', active ? 'page' : 'false');
  });
  if (mainEl != null) {
    mainEl.innerHTML = '';
    TABS.find(t => t.id === id)!.render(mainEl);
  }
}

export function showTab(id: TabId): void {
  switchTab(id);
}

export function openLadder(level: number, returnTab: TabId): void {
  switchTab('train');
  if (mainEl != null) renderLadder(mainEl, () => switchTab(returnTab), level);
}

export function openSart(returnTab: TabId): void {
  switchTab(returnTab);
  if (mainEl != null) renderSart(mainEl, { done: () => switchTab(returnTab) });
}

export function mountApp(root: HTMLElement): void {
  const state = getState();
  if (!state.profile.onboarded) {
    renderOnboarding(root, () => {
      commit(s => ({ ...s, profile: { ...s.profile, onboarded: true } }));
      mountMain(root);
    });
    return;
  }
  mountMain(root);
}

function mountMain(root: HTMLElement): void {
  root.innerHTML = '';

  // 数据重置通知：localStorage 曾损坏并被重置时告知用户（不静默清空——信任设计）
  if (globalThis.localStorage.getItem('focusladder:backup') != null) {
    const notice = document.createElement('div');
    notice.className = 'card';
    notice.style.borderColor = 'var(--warn)';
    notice.innerHTML = `
      <b>本地数据曾被重置</b>
      <p class="dim" style="margin:6px 0 0">之前保存的数据无法读取，应用已从空白开始。原始数据仍保留在浏览器的
      "focusladder:backup" 存储键中。建议先下载并妥善保存，再进行任何恢复操作。</p>
      <button id="backup-download" style="margin-top:8px">下载原始备份</button>
      <button class="secondary" id="notice-dismiss" style="margin-top:8px">知道了</button>`;
    root.appendChild(notice);
    notice.querySelector('#backup-download')!.addEventListener('click', () => {
      const raw = globalThis.localStorage.getItem('focusladder:backup');
      if (raw == null) return;
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `focusladder-original-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    });
    notice.querySelector('#notice-dismiss')!.addEventListener('click', () => {
      notice.remove();
    });
  }

  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  for (const t of TABS) {
    const btn = document.createElement('button');
    btn.textContent = t.label;
    btn.dataset.tab = t.id;
    btn.setAttribute('aria-current', t.id === currentTab ? 'page' : 'false');
    btn.addEventListener('click', () => switchTab(t.id));
    bar.appendChild(btn);
  }
  root.appendChild(bar);

  mainEl = document.createElement('main');
  root.appendChild(mainEl);

  mountUrgeSurfButton(root); // 全局"我现在就想刷"入口（总结论 C6：觉察间隙）

  switchTab('today');
}
