import { tile, icon } from './icons';
import { renderLadder } from './ladder';
import { renderGoNoGo } from './gonogo';
import { renderBedtime } from './bedtime';
import { renderEmotionLog } from './emotion-log';
import { renderReappraisal } from './reappraisal';
import { renderBoredom } from './boredom';
import { renderSart, sartDoneToday } from './sart';
import { showTab } from './app';
import { foundationAdvice } from '../core/stats';
import { getState, commit, todayKey } from './store-binding';
import type { Foundation } from '../core/types';

export function renderTrain(root: HTMLElement): void {
  const measured = sartDoneToday();
  const foundation = getState().foundation.find(f => f.date === todayKey());
  root.innerHTML = `
    <div class="page-heading"><h1>工具</h1></div>
    <h2 class="section-label">专注与休息</h2>
    <div class="quick-grid">
      ${tile('go-ladder', 'focus', '专注阶梯', '自由选档')}
      ${tile('go-gonogo', 'brake', '冲动刹车', '练习停一下')}
      ${tile('go-bedtime', 'moon', '睡前模式', '明日一事')}
      ${tile('go-boredom', 'air', '留白练习', '1–3 分钟')}
    </div>
    <h2 class="section-label">心情</h2>
    <div class="quick-grid">
      ${tile('go-log', 'note', '记一笔', '选个心情词')}
      ${tile('go-reappraisal', 'heart', '换个角度想', '3–5 分钟')}
    </div>
    <h2 class="section-label">了解状态</h2>
    <section class="tool-check">
      ${tile('t-sart', 'measure', measured ? '今日已测量' : '注意力测量', '90 秒', measured)}
      <details class="setting-group">
        <summary><span class="action-icon">${icon('sleep')}</span>睡眠与运动</summary>
        <div class="foundation-fields">
          <div><label for="f-sleep">昨晚睡眠</label>
          <select id="f-sleep">
            <option value="" disabled>睡眠…</option>
            <option value="0">不足 6 小时</option><option value="1">6–7 小时</option>
            <option value="2">7–8 小时</option><option value="3">8 小时以上</option>
          </select></div>
          <div><label for="f-exercise">今日运动</label>
          <select id="f-exercise">
            <option value="" disabled>运动…</option>
            <option value="0">没有</option><option value="1">不到 30 分钟</option><option value="2">30 分钟以上</option>
          </select></div>
        </div>
        <p class="dim" id="f-hint" role="status"></p>
      </details>
    </section>`;

  const back = (): void => showTab('train');
  const home = (): void => showTab('today');
  root.querySelector('#go-ladder')!.addEventListener('click', () => renderLadder(root, back));
  root.querySelector('#go-gonogo')!.addEventListener('click', () => renderGoNoGo(root, back));
  root.querySelector('#go-bedtime')!.addEventListener('click', () => renderBedtime(root, back));
  root.querySelector('#go-log')!.addEventListener('click', () => renderEmotionLog(root, home));
  root.querySelector('#go-reappraisal')!.addEventListener('click', () => renderReappraisal(root, home));
  root.querySelector('#go-boredom')!.addEventListener('click', () => renderBoredom(root, home));
  root.querySelector('#t-sart')!.addEventListener('click', () => renderSart(root, { done: back }));

  const sleep = root.querySelector<HTMLSelectElement>('#f-sleep')!;
  const exercise = root.querySelector<HTMLSelectElement>('#f-exercise')!;
  const hint = root.querySelector<HTMLElement>('#f-hint')!;
  sleep.value = String(foundation?.sleepBucket ?? '');
  exercise.value = String(foundation?.exerciseBucket ?? '');
  hint.textContent = foundation ? foundationAdvice(foundation) : '两项都选好后自动保存。';
  function save(): void {
    if (!sleep.value || !exercise.value) return;
    const f: Foundation = {
      date: todayKey(),
      sleepBucket: Number(sleep.value) as Foundation['sleepBucket'],
      exerciseBucket: Number(exercise.value) as Foundation['exerciseBucket'],
    };
    commit(s => ({ ...s, foundation: [...s.foundation.filter(x => x.date !== f.date), f] }));
    hint.textContent = '已保存 · ' + foundationAdvice(f);
  }
  sleep.addEventListener('change', save);
  exercise.addEventListener('change', save);
}
