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
    <div class="card">
      <h2 style="margin:0 0 8px">情绪标签日记</h2>
      <p class="dim" style="margin:0 0 12px">先选大概的感受，再选更准确的词。越具体，练习越有效。
      近 7 天你用了 <b>${granularity}</b> 个不同的情绪词。</p>
      <div class="coarse-row">
        ${Object.keys(COARSE_CATEGORIES).map(c => `<button class="coarse-btn" data-c="${c}">${c}</button>`).join('')}
      </div>
      <div id="granular-row"></div>
      ${top.length > 0 ? `<p class="dim">最近常出现：${top.map(t => `${t.word}×${t.count}`).join(' · ')}</p>` : ''}
      <div style="margin-top:8px"><button class="secondary" id="back">返回</button></div>
    </div>`;

  root.querySelectorAll<HTMLButtonElement>('.coarse-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const coarse = btn.dataset.c!;
      const words = COARSE_CATEGORIES[coarse]!;
      const row = root.querySelector<HTMLElement>('#granular-row')!;
      row.innerHTML = `<p class="dim" style="margin:12px 0 6px">更准确地说，是——</p>
        <div class="coarse-row">${words.map(w => `<button class="coarse-btn" data-w="${w}">${w}</button>`).join('')}</div>`;
      row.querySelectorAll<HTMLButtonElement>('[data-w]').forEach(b => {
        b.addEventListener('click', () => {
          // 选定后给一个可选的情境输入（PRODUCT-SPEC §3.3"可附一句情境"；note 字段预留已实现）
          row.innerHTML = `
            <p class="dim" style="margin:12px 0 6px"><b>${b.dataset.w}</b>——想附一句是什么情境吗？（可选，回车或点按钮记下）</p>
            <input id="note-input" placeholder="例如：排队时又开始刷…" style="width:100%"/>
            <button id="note-save" style="margin-top:8px">记下</button>`;
          const save = (): void => {
            const note = row.querySelector<HTMLInputElement>('#note-input')!.value.trim();
            const log: EmotionLog = { ts: Date.now(), coarse, granular: b.dataset.w!, ...(note ? { note } : {}) };
            commit(s => ({ ...s, emotionLogs: [...s.emotionLogs, log] }));
            done();
          };
          row.querySelector('#note-save')!.addEventListener('click', save);
          row.querySelector('#note-input')!.addEventListener('keydown', (e) => {
            if ((e as KeyboardEvent).key === 'Enter') save();
          });
          row.querySelector<HTMLInputElement>('#note-input')!.focus();
        });
      });
    });
  });
  root.querySelector('#back')!.addEventListener('click', done);
}
