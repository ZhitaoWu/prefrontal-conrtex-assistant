import { heading } from './practice';
import { escapeHtml } from './escape';
// 粒度情绪标签日记（PRODUCT-SPEC §3.3）
// 两步选词：粗类 → 细粒度词。粒度本身就是训练目标（24 天现场实验证据）。

import { COARSE_CATEGORIES, granularityThisWeek, topTriggers } from '../core/emotions';
import type { EmotionLog } from '../core/types';
import { getState, commit } from './store-binding';

export function renderEmotionLog(root: HTMLElement, done: () => void): void {
  const logs = getState().emotionLogs;
  const granularity = granularityThisWeek(logs, new Date());
  const top = topTriggers(logs.slice(-50), 3);

  root.innerHTML = `
    <div class="card practice">
      ${heading('heart', '此刻的心情', '近 7 天用了 ' + granularity + ' 个心情词')}
      <div class="coarse-row">
        ${Object.keys(COARSE_CATEGORIES).map(c => `<button class="coarse-btn" data-c="${c}" aria-pressed="false">${c}</button>`).join('')}
      </div>
      <div id="granular-row"></div>
      ${top.length > 0 ? `<p class="dim">最近常出现：${top.map(t => `${escapeHtml(t.word)}×${t.count}`).join(' · ')}</p>` : ''}
      <div style="margin-top:8px"><button class="secondary" id="back" data-back>返回</button></div>
    </div>`;

  root.querySelectorAll<HTMLButtonElement>('.coarse-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const coarse = btn.dataset.c!;
      root.querySelectorAll('[data-c]').forEach(item => item.setAttribute('aria-pressed', String(item === btn)));
      const words = COARSE_CATEGORIES[coarse]!;
      const row = root.querySelector<HTMLElement>('#granular-row')!;
      row.innerHTML = `<p class="dim" style="margin:12px 0 6px">哪个词更贴切？</p>
        <div class="coarse-row">${words.map(w => `<button class="coarse-btn" data-w="${w}">${w}</button>`).join('')}</div>`;
      row.querySelectorAll<HTMLButtonElement>('[data-w]').forEach(b => {
        b.addEventListener('click', () => {
          // 选定后给一个可选的情境输入（PRODUCT-SPEC §3.3"可附一句情境"；note 字段预留已实现）
          row.innerHTML = `
            <p class="dim" style="margin:12px 0 6px"><b>${b.dataset.w}</b> · 当时发生了什么？（选填）</p>
            <input id="note-input" aria-label="当时发生了什么" placeholder="例如：排队时又开始刷…" style="width:100%"/>
            <button id="note-save" style="margin-top:8px">记下</button><button class="secondary" id="reselect">重选</button>`;
          row.querySelector('#reselect')!.addEventListener('click', () => btn.click());
          const save = (): void => {
            const note = row.querySelector<HTMLInputElement>('#note-input')!.value.trim();
            const log: EmotionLog = { ts: Date.now(), coarse, granular: b.dataset.w!, ...(note ? { note } : {}) };
            commit(s => ({ ...s, emotionLogs: [...s.emotionLogs, log] }));
            done();
          };
          row.querySelector('#note-save')!.addEventListener('click', save);
          row.querySelector('#note-input')!.addEventListener('keydown', (e) => {
            if (!(e as KeyboardEvent).isComposing && (e as KeyboardEvent).key === 'Enter') save();
          });

        });
      });
    });
  });
  root.querySelector('#back')!.addEventListener('click', done);
}
