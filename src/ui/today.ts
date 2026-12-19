import { LADDER_LEVELS } from '../core/ladder';
import { isEveningNow } from '../core/bedtime';
import { dayKey, nightKey } from '../core/dates';
import { getState, todayKey } from './store-binding';
import { startSession } from './ladder';
import { renderBedtime } from './bedtime';
import { escapeHtml } from './escape';
import { getTodayUsageSec } from './usage';
import { shouldShowUsageCard } from '../core/usage';

// Keep the draft when checking another tab, but never persist it or carry it to the next day.
let draft: { day: string; value: string } | undefined;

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
  const today = todayKey();
  const saved = Number(localStorage.getItem('focusladder:minutes'));
  let minutes = Number.isInteger(saved) && saved > 0 && saved <= 120 ? saved : Number(LADDER_LEVELS[s.profile.ladderLevel - 1]);
  const presets = [2, 5, 10, 25, 45];
  const evening = isEveningNow(now);
  const completed = s.ladderSessions.filter(x => x.status === 'completed' && dayKey(x.startedAt) === today);
  const total = completed.reduce((sum, x) => sum + x.actualSec, 0);
  const previousNight = nightKey(now, -1);
  const plan = draft?.day === today ? draft.value : !evening && !completed.length ? s.bedtimeLogs.find(x => x.date === previousNight)?.oneThing : '';
  const plans = s.ifThenPlans.filter(p => p.active);
  const title = evening ? '今晚，慢慢放下手机' : completed.length ? '今天已完成 ' + Math.round(total / 60) + ' 分钟'
    : plan ? '从昨晚写下的事开始' : '先做一件小事';
  const again = completed.length > 0 || evening;
  const action = evening ? '专注' : again ? '再专注' : '开始专注';
  const done = (): void => { window.scrollTo(0, 0); renderToday(root); };
  root.innerHTML = `
    <section class="today-primary ${evening ? 'night' : ''}" id="today-primary" data-period="${period(now)}" aria-label="今日训练">
      <div class="today-art"><div class="home-kicker">${now.getMonth()+1} 月 ${now.getDate()} 日 · 周${'日一二三四五六'[now.getDay()]}</div>
      <h1>${title}</h1>
      <div class="vista" aria-hidden="true">
        <svg viewBox="0 0 360 128" preserveAspectRatio="none">
          <defs><linearGradient id="mist" x2="0" y2="1"><stop stop-color="#81aeba"/><stop offset="1" stop-color="#e6c6a1"/></linearGradient></defs>
          <circle cx="264" cy="52" r="40" fill="#ffd59b" opacity=".1"/><circle cx="264" cy="52" r="27" fill="#ffd59b" opacity=".14"/>
          ${evening ? '<path fill="#ffdfac" d="M267 34a18 18 0 1 0 14 29 20 20 0 0 1-14-29"/>' : '<circle cx="264" cy="52" r="18" fill="#ffce90"/>'}
          <path fill="url(#mist)" d="M0 94 60 74 85 81 160 55 193 71 266 63 360 69V128H0Z"/>
          <path fill="#58818c" d="M0 62 37 74 65 70 89 79 120 77 163 89 192 82 245 75 295 57 322 62 360 44V128H0Z"/>
          <path fill="#345a68" d="M0 45 45 65 80 67 124 86 165 91 217 98 273 85 323 73 360 76V128H0Z"/>
          <path fill="#183444" d="M0 87Q54 73 119 98T256 100L360 76V128H0Z"/>
          <path stroke="#ffdfad" stroke-width="1.7" fill="none" opacity=".85" d="M113 129Q116 117 180 114T203 103Q183 101 235 96"/>
          <path stroke="#ffe0b0" stroke-linecap="round" stroke-width="1.3" fill="none" d="M191 34q5-1 7 3 2-5 7-5m6-11q4-1 6 2 2-4 5-4"/>
        </svg>
      </div>
      </div>
      <div class="duration-picker">
        <div class="duration-readout"><label for="minute-range" class="duration-title">专注时长</label>
          <div class="stepper">
            <button id="shorter" aria-label="减少一分钟" ${minutes === 1 ? 'disabled' : ''}>−</button>
            <strong><output for="minute-range" id="minute-count">${minutes}</output> <small>分钟</small></strong>
            <button id="longer" aria-label="增加一分钟" ${minutes === 120 ? 'disabled' : ''}>+</button>
          </div>
        </div>
        <input type="range" id="minute-range" min="1" max="120" value="${minutes}" style="--progress:${(minutes-1)/119*100}%"/>
        <div class="duration-presets">${presets.map(m => `<button data-minutes="${m}" aria-pressed="${m === minutes}">${m} 分</button>`).join('')}</div>
      </div>
      <input id="task-input" enterkeyhint="go" aria-label="这次做什么" placeholder="这次想做什么？（选填）" value="${escapeHtml(plan ?? '')}" />
      <button id="t-train" ${again ? 'class="secondary"' : ''}>${action} ${minutes} 分钟</button>
      <p class="home-hint">切出应用或锁屏，计时暂停</p>
      <div class="launch-options">
        <button id="quick-breathe">跟着呼吸</button>
        ${evening ? '<button id="t-bedtime">睡前模式</button>' : ''}
      </div>
    </section>
    ${shouldShowUsageCard(getTodayUsageSec()) ? '<p class="dim closing">用了一阵子了，让眼睛休息一下吧。</p>' : ''}
    ${s.contract?.intensity === 'daily' ? `<p class="commitment">${escapeHtml(s.contract.text)}</p>` : ''}
    ${plans.length ? `<details class="card"><summary>今日计划 · ${plans.length} 条</summary>
      ${plans.map(p => `<p>${escapeHtml(p.trigger)}，${escapeHtml(p.action)}。</p>`).join('')}
    </details>` : ''}`;

  const task = root.querySelector<HTMLInputElement>('#task-input');
  const range = root.querySelector<HTMLInputElement>('#minute-range')!;
  const shorter = root.querySelector<HTMLButtonElement>('#shorter')!;
  const longer = root.querySelector<HTMLButtonElement>('#longer')!;
  shorter.onclick = () => select(minutes - 1);
  longer.onclick = () => select(minutes + 1);
  const choices = root.querySelectorAll<HTMLButtonElement>('[data-minutes]');
  function select(value: number): void {
    minutes = value;
    shorter.disabled = minutes === 1;
    longer.disabled = minutes === 120;
    range.value = String(minutes);
    range.style.setProperty('--progress', (minutes-1)/119*100 + '%');
    range.setAttribute('aria-valuetext', minutes + ' 分钟');
    root.querySelector('#minute-count')!.textContent = String(minutes);
    root.querySelector('#t-train')!.textContent = action + ' ' + minutes + ' 分钟';
    choices.forEach(btn => btn.setAttribute('aria-pressed', String(Number(btn.dataset.minutes) === minutes)));
    localStorage.setItem('focusladder:minutes', String(minutes));
  }
  range.addEventListener('input', () => select(range.valueAsNumber));
  choices.forEach(btn => btn.addEventListener('click', () => select(Number(btn.dataset.minutes))));
  const level = (): number => Math.max(1, LADDER_LEVELS.filter(m => m <= minutes).length);
  task?.addEventListener('input', () => { draft = { day: today, value: task.value }; });
  const start = (): void => {
    draft = undefined;
    startSession(root, level(), 'real', done, task?.value.trim() || '专注任务', minutes);
  };
  task?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      start();
    }
  });
  root.querySelector('#t-train')!.addEventListener('click', start);
  root.querySelector('#quick-breathe')!.addEventListener('click', () => startSession(root, level(), 'guided', done, undefined, minutes));
  root.querySelector('#t-bedtime')?.addEventListener('click', () => renderBedtime(root, done));
}
