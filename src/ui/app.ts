// 应用骨架与 tab 路由（PRODUCT-SPEC §6 界面地图）
import { renderToday } from './today';
import { renderTrain } from './train';
import { renderEmotion } from './emotion';
import { renderTrends } from './trends';
import { renderMine } from './mine';
import { mountUrgeSurfButton } from './urge-surf';
import { getState, commit } from './store-binding';
import { renderOnboarding } from './onboarding';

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
    btn.classList.toggle('active', btn.dataset.tab === id);
  });
  if (mainEl != null) {
    mainEl.innerHTML = '';
    TABS.find(t => t.id === id)!.render(mainEl);
  }
}

export function showTab(id: TabId): void {
  switchTab(id);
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

  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  for (const t of TABS) {
    const btn = document.createElement('button');
    btn.textContent = t.label;
    btn.dataset.tab = t.id;
    btn.addEventListener('click', () => switchTab(t.id));
    bar.appendChild(btn);
  }
  root.appendChild(bar);

  mainEl = document.createElement('main');
  root.appendChild(mainEl);

  mountUrgeSurfButton(root); // 全局"我现在就想刷"入口（总结论 C6：觉察间隙）

  switchTab('today');
}
