import { LADDER_LEVELS, COMPLETIONS_TO_ADVANCE, recommendNext } from '../core/ladder';
import { isEveningNow } from '../core/bedtime';
import { dayKey, nightKey } from '../core/dates';
import { getState, todayKey } from './store-binding';
import { startSession } from './ladder';
import { renderBedtime } from './bedtime';
import { escapeHtml } from './escape';
import { getTodayUsageSec } from './usage';
import { shouldShowUsageCard } from '../core/usage';

function period(now: Date): string {
  return dayKey(now.getTime()) + (isEveningNow(now) ? '-night' : '-day');
}

// 只更新仍在显示的首页，不打断计时或其他表单。
export function refreshToday(root: HTMLElement): void {
  const home = root.querySelector<HTMLElement>('#today-primary');
  if (home && home.dataset.period !== period(new Date())) renderToday(root);
}

export function renderToday(root: HTMLElement): void {
  const s = getState();
  const now = new Date();
  let level = s.profile.ladderLevel;
  const count = s.ladderSessions.filter(x => x.level === level && x.status === 'completed').length;
  const unlocked = recommendNext(level, count);
  const today = todayKey();
  const minutes = LADDER_LEVELS[level - 1]!;
  const evening = isEveningNow(now);
  const completed = s.ladderSessions.filter(x => x.status === 'completed' && dayKey(x.startedAt) === today);
  const total = completed.reduce((sum, x) => sum + x.actualSec, 0);
  const previousNight = nightKey(now, -1);
  const plan = !evening && !completed.length ? s.bedtimeLogs.find(x => x.date === previousNight)?.oneThing : '';
  const plans = s.ifThenPlans.filter(p => p.active);
  const title = evening ? '今晚，慢慢放下手机' : completed.length ? '今天已完成 ' + Math.round(total / 60) + ' 分钟'
    : plan ? '从昨晚写下的事开始' : '先做一件小事';
  const again = completed.length > 0 || evening;
  const action = evening ? '专注' : again ? '再专注' : '开始专注';
  const done = (): void => { window.scrollTo(0, 0); renderToday(root); };
  root.innerHTML = `
    <section class="today-primary ${evening ? 'night' : ''}" id="today-primary" data-period="${period(now)}" aria-label="今日训练">
      <div class="landscape" aria-hidden="true">
        <svg viewBox="0 0 360 132" fill="currentColor">
          <circle cx="193" cy="62" r="47" opacity=".09"/><circle cx="193" cy="62" r="34" opacity=".18"/>
          ${evening ? '<path fill="#ffe6ae" d="M197 41a22 22 0 1 0 17 33 23 23 0 0 1-17-33"/>' : '<circle cx="193" cy="62" r="23" fill="#f4b67c"/>'}
          <path opacity=".22" d="M0 101Q44 92 90 69T180 75T270 74T360 76V132H0Z"/>
          <path opacity=".38" d="M0 81Q37 61 99 84T218 91T360 69V132H0Z"/>
          <path opacity=".72" d="M0 80C100 124 173 115 236 97S312 71 360 94V132H0Z"/>
        </svg>
      </div>
      <h1>${title}</h1>
      ${evening ? '<button id="t-bedtime">进入睡前模式</button>' : ''}
      ${completed.length && !evening ? '<p class="dim">可以休息了，记录已保存在本机。</p>' : ''}
      <div class="launch">
        ${!again ? `<input id="task-input" enterkeyhint="go" aria-label="这次做什么" placeholder="比如，读两页书（可不填）" value="${escapeHtml(plan ?? '')}" />` : ''}
        <button id="t-train" ${again ? 'class="secondary"' : ''}>${action} ${minutes} 分钟</button>
        <p class="dim">锁屏继续计时，关闭应用会中断。</p>
        <div class="launch-options">
          <button id="quick-breathe">跟着呼吸</button>
          <button id="change-time" aria-expanded="false" aria-controls="durations">${unlocked === 1 ? '时长说明' : '调整时长'}</button>
        </div>
        <div id="durations" hidden>
          ${unlocked > 1 ? LADDER_LEVELS.slice(0, unlocked).map((min, i) =>
            `<button class="secondary" data-level="${i+1}" aria-pressed="${level === i+1}">${min} 分钟</button>`).join('') : ''}
          ${unlocked < LADDER_LEVELS.length && unlocked === level ? `<p class="dim">再完成 ${COMPLETIONS_TO_ADVANCE - count} 次 ${minutes} 分钟，就可以选 ${LADDER_LEVELS[level]} 分钟。</p>` : ''}
        </div>
      </div>
    </section>
    ${shouldShowUsageCard(getTodayUsageSec()) ? '<p class="dim closing">用了一阵子了，让眼睛休息一下吧。</p>' : ''}
    ${s.contract?.intensity === 'daily' ? `<p class="commitment">${escapeHtml(s.contract.text)}</p>` : ''}
    ${plans.length ? `<details class="card"><summary>今日计划 · ${plans.length} 条</summary>
      ${plans.map(p => `<p>${escapeHtml(p.trigger)}，${escapeHtml(p.action)}。</p>`).join('')}
    </details>` : ''}`;

  const task = root.querySelector<HTMLInputElement>('#task-input');
  const start = (): void => startSession(root, level, 'real', done, task?.value.trim() || '专注任务');
  task?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      start();
    }
  });
  root.querySelector('#t-train')!.addEventListener('click', start);
  root.querySelector('#quick-breathe')!.addEventListener('click', () => startSession(root, level, 'guided', done));
  const change = root.querySelector<HTMLButtonElement>('#change-time')!;
  const choices = root.querySelector<HTMLElement>('#durations')!;
  change.addEventListener('click', () => {
    choices.hidden = !choices.hidden;
    change.setAttribute('aria-expanded', String(!choices.hidden));
    if (!choices.hidden) choices.scrollIntoView({ block: 'nearest' });
  });
  const options = choices.querySelectorAll<HTMLButtonElement>('[data-level]');
  options.forEach(btn => btn.addEventListener('click', () => {
    level = Number(btn.dataset.level);
    options.forEach(option => option.setAttribute('aria-pressed', String(option === btn)));
    root.querySelector('#t-train')!.textContent = action + ' ' + LADDER_LEVELS[level - 1] + ' 分钟';
    change.click();
    change.focus();
  }));
  root.querySelector('#t-bedtime')?.addEventListener('click', () => renderBedtime(root, done));
}
