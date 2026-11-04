// 情绪 tab：标签日记 / 重评练习 / 留白练习 三个入口
// 注意：重评与标签日记是分离的入口（2024-2026 证据：先标签后重评互相干扰）
import { renderEmotionLog } from './emotion-log';
import { renderReappraisal } from './reappraisal';
import { renderBoredom } from './boredom';
import { showTab } from './app';
import { granularityThisWeek } from '../core/emotions';
import { getState } from './store-binding';

export function renderEmotion(root: HTMLElement): void {
  const g = granularityThisWeek(getState().emotionLogs, new Date());

  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 4px">情绪标签日记 <span class="dim">· 日常</span></h2>
      <p class="dim" style="margin:0 0 10px">两步选词，10 秒完成。近 7 天情绪粒度：<b>${g}</b> 个词。</p>
      <button class="mode-btn" id="go-log">记一笔</button>
    </div>
    <div class="card">
      <h2 style="margin:0 0 4px">重评练习 <span class="dim">· 独立会话</span></h2>
      <p class="dim" style="margin:0 0 10px">三步换一个解释镜头：事实 → 另一种解释 → 48 小时后。3-5 分钟。</p>
      <button class="mode-btn" id="go-reappraisal">开始重评</button>
    </div>
    <div class="card">
      <h2 style="margin:0 0 4px">留白练习 <span class="dim">· 无聊耐受</span></h2>
      <p class="dim" style="margin:0 0 10px">刻意什么都不做 1-3 分钟。无聊耐受是被刷掉的，也是能练回来的。</p>
      <button class="mode-btn" id="go-boredom">进入留白</button>
    </div>`;

  const main = root;
  root.querySelector('#go-log')!.addEventListener('click', () => {
    main.innerHTML = '';
    renderEmotionLog(main, () => showTab('today'));
  });
  root.querySelector('#go-reappraisal')!.addEventListener('click', () => {
    main.innerHTML = '';
    renderReappraisal(main, () => showTab('today'));
  });
  root.querySelector('#go-boredom')!.addEventListener('click', () => {
    main.innerHTML = '';
    renderBoredom(main, () => showTab('today'));
  });
}
