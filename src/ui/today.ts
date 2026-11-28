// 今日页：4 张卡片 + 退出引导（PRODUCT-SPEC §3.7 界面纪律）
import { rolling7Completion, foundationFactor } from '../core/stats';
import { LADDER_LEVELS } from '../core/ladder';
import { bedtimeAdvice, isEveningNow } from '../core/bedtime';
import { getState, commit, todayKey } from './store-binding';
import { sartDoneToday } from './sart';
import { showTab, openLadder, openSart } from './app';
import { renderBedtime } from './bedtime';
import { escapeHtml } from './escape';
import { getTodayUsageSec } from './usage';
import { shouldShowUsageCard } from '../core/usage';
import type { Foundation } from '../core/types';

export function renderToday(root: HTMLElement): void {
  const s = getState();
  const completion = Math.round(rolling7Completion(s.ladderSessions, new Date()) * 100);
  const todayFoundation = s.foundation.find(f => f.date === todayKey());
  const activePlans = s.ifThenPlans.filter(p => p.active);
  const trainedToday = s.ladderSessions.some(
    x => x.status === 'completed' && new Date(x.startedAt).toDateString() === new Date().toDateString(),
  );
  const doneSart = sartDoneToday();
  const isEvening = isEveningNow(new Date());
  const advice = isEvening ? bedtimeAdvice(s.bedtimeLogs, new Date()) : null;
  const usageSec = getTodayUsageSec();
  const usageWarn = shouldShowUsageCard(usageSec);

  root.innerHTML = `
    ${usageWarn ? `
    <div class="card">
      <b>今天在应用里待了 ${Math.round(usageSec / 60)} 分钟</b>
      <p class="dim" style="margin:6px 0 0">训练之外的浏览不产生收益——这里没有别的内容。去线下吧。</p>
    </div>` : ''}

    ${isEvening && advice != null ? `
    <div class="card bedtime-card">
      <b>🌙 睡前模式</b>
      <p class="dim" style="margin:6px 0 8px; color:rgba(214,228,240,0.72)">今晚建议 <b style="color:#9fc2e2">${advice.adviceHM}</b> 放下手机。夜深了，一天的屏幕到此为止。</p>
      <button id="t-bedtime">进入睡前模式</button>
    </div>` : ''}

    <div class="card">
      <b>地基</b> · 昨晚睡眠与今日运动
      <div style="display:flex; gap:8px; margin-top:8px; flex-wrap:wrap; align-items:center">
        <select id="f-sleep">
          <option value="">睡眠…</option>
          <option value="0">不足 6 小时</option>
          <option value="1">6-7 小时</option>
          <option value="2">7-8 小时</option>
          <option value="3">8 小时以上</option>
        </select>
        <select id="f-exercise">
          <option value="">运动…</option>
          <option value="0">没有</option>
          <option value="1">不到 30 分钟</option>
          <option value="2">30 分钟以上</option>
        </select>
        <span class="dim" id="f-hint"></span>
      </div>
    </div>

    <div class="card">
      <b>状态测量</b> · 90 秒
      <p class="dim" style="margin:6px 0 8px">${doneSart ? '今天已经测过了。明天再来一次，趋势需要时间。' : '像体温计一样，每天测一次当前注意状态。'}</p>
      <button id="t-sart" ${doneSart ? 'disabled' : ''}>${doneSart ? '今日已测量' : '开始测量'}</button>
    </div>

    <div class="card">
      <b>今日训练</b> · 第 ${s.profile.ladderLevel} 档（${LADDER_LEVELS[s.profile.ladderLevel - 1]} 分钟）
      <p class="dim" style="margin:6px 0 8px">近 7 天完成率 <b>${completion}%</b>${completion >= 60 ? ' · 节奏很好' : ' · 慢慢来，中断不清零'}</p>
      <button id="t-train">${trainedToday ? '再练一次（可选）' : '开始今日训练'}</button>
      ${trainedToday ? '<p class="dim" style="margin-top:8px">今天的训练结束了，去线下吧。</p>' : ''}
    </div>

    ${activePlans.length > 0 ? `
    <div class="card">
      <b>今日计划</b>
      ${activePlans.map(plan => `<p style="margin:6px 0 0">${escapeHtml(plan.trigger)}，${escapeHtml(plan.action)}。</p>`).join('')}
    </div>` : ''}

    ${s.contract != null && s.contract.intensity === 'daily' ? `
    <div class="card">
      <b>我与自己的约定</b>
      <p style="margin:6px 0 0">"${escapeHtml(s.contract.text)}"</p>
    </div>` : ''}
  `;

  // 地基交互
  const sleepSel = root.querySelector<HTMLSelectElement>('#f-sleep')!;
  const exSel = root.querySelector<HTMLSelectElement>('#f-exercise')!;
  const hint = root.querySelector<HTMLElement>('#f-hint')!;
  if (todayFoundation != null) {
    sleepSel.value = String(todayFoundation.sleepBucket);
    exSel.value = String(todayFoundation.exerciseBucket);
    showHint();
  }
  function showHint(): void {
    const f = currentFoundation();
    if (f == null) { hint.textContent = ''; return; }
    const factor = foundationFactor(f);
    hint.textContent = factor < 1
      ? `今日训练收益系数 ${factor}——睡眠不足会直接打折（实验证据）。`
      : '地基扎实，训练全额收益。';
  }
  function currentFoundation(): Foundation | null {
    if (sleepSel.value === '' || exSel.value === '') return null;
    return {
      date: todayKey(),
      sleepBucket: Number(sleepSel.value) as 0 | 1 | 2 | 3,
      exerciseBucket: Number(exSel.value) as 0 | 1 | 2,
    };
  }
  function saveFoundation(): void {
    const f = currentFoundation();
    if (f == null) return;
    commit(s => ({
      ...s,
      foundation: [...s.foundation.filter(x => x.date !== f.date), f],
    }));
    showHint();
  }
  sleepSel.addEventListener('change', saveFoundation);
  exSel.addEventListener('change', saveFoundation);

  const bedtimeBtn = root.querySelector('#t-bedtime');
  bedtimeBtn?.addEventListener('click', () => {
    root.innerHTML = '';
    renderBedtime(root, () => showTab('today'));
  });

  root.querySelector('#t-sart')!.addEventListener('click', () => openSart('today'));
  root.querySelector('#t-train')!.addEventListener('click', () => openLadder(s.profile.ladderLevel, 'today'));
}
