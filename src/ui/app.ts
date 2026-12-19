// 应用骨架与 tab 路由（PRODUCT-SPEC §6 界面地图）
import { refreshToday, renderToday } from './today';
import { renderTrain } from './train';
import { renderTrends } from './trends';
import { renderMine } from './mine';
import { mountUrgeSurfButton } from './urge-surf';
import { getState, commit } from './store-binding';
import { renderLadder } from './ladder';
import { downloadBackup } from './backup';
import { icon } from './icons';

export type TabId = 'today' | 'train' | 'trends' | 'mine';

const TABS: { id: TabId; label: string; render: (main: HTMLElement) => void }[] = [
  { id: 'today', label: '今日', render: renderToday },
  { id: 'train', label: '工具', render: renderTrain },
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
    window.scrollTo(0, 0);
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

export function mountApp(root: HTMLElement): void {
  if (!getState().profile.onboarded) {
    commit(s => ({ ...s, profile: { ...s.profile, onboarded: true } }));
  }
  root.innerHTML = '';

  // 数据重置通知：localStorage 曾损坏并被重置时告知用户（不静默清空——信任设计）
  if (globalThis.localStorage.getItem('focusladder:backup') != null) {
    const notice = document.createElement('div');
    notice.className = 'card';
    notice.style.borderColor = 'var(--warn)';
    notice.innerHTML = `
      <b>本地数据曾被重置</b>
      <p class="dim" style="margin:6px 0 0">之前保存的数据无法读取，应用已从空白开始。原始数据仍保留在本机。建议先下载并妥善保存，再进行恢复操作。</p>
      <button id="backup-download" style="margin-top:8px">下载原始备份</button>
      <button class="secondary" id="notice-dismiss" style="margin-top:8px">知道了</button>`;
    root.appendChild(notice);
    notice.querySelector('#backup-download')!.addEventListener('click', () => {
      const raw = globalThis.localStorage.getItem('focusladder:backup');
      if (raw == null) return;
      downloadBackup(raw, true);
    });
    notice.querySelector('#notice-dismiss')!.addEventListener('click', () => {
      notice.remove();
    });
  }

  const header = document.createElement('header');
  header.className = 'app-header';
  const bar = document.createElement('nav');
  bar.className = 'tabbar';
  for (const t of TABS) {
    const btn = document.createElement('button');
    btn.innerHTML = icon(t.id) + '<span>' + t.label + '</span>';
    btn.dataset.tab = t.id;
    btn.setAttribute('aria-current', t.id === currentTab ? 'page' : 'false');
    btn.addEventListener('click', () => switchTab(t.id));
    bar.appendChild(btn);
  }
  header.innerHTML = '<strong><span class="brand-mark" aria-hidden="true">' + icon('brand') + '</span>专注阶梯</strong>';
  bar.setAttribute('aria-label', '主导航');
  root.appendChild(bar);
  mountUrgeSurfButton(header);
  root.appendChild(header);

  mainEl = document.createElement('main');
  root.appendChild(mainEl);

  // Android 返回键与页面上的返回操作一致，弹层优先；根页面交还系统。
  window.addEventListener('focusladder:back', event => {
    const scope = document.getElementById('urge-overlay') ?? mainEl;
    const back = scope?.querySelector<HTMLButtonElement>('button[data-back]:not([inert])');
    if (!back) return;
    event.preventDefault();
    back.click();
  });

  // New screens should not inherit an expanded settings panel's scroll offset.
  new MutationObserver(changes => {
    if (changes.some(c => c.addedNodes.length)) window.scrollTo(0, 0);
  }).observe(mainEl, { childList: true });
  mainEl.addEventListener('toggle', e => {
    const group = e.target;
    if (!(group instanceof HTMLDetailsElement) || !group.open) return;
    const bottom = bar.getBoundingClientRect().top;
    if (group.getBoundingClientRect().bottom > bottom) group.scrollIntoView({ block: 'start' });
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && mainEl) refreshToday(mainEl);
  });
  switchTab('today');
}
