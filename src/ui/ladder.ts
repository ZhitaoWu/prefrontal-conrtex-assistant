import { heading, clockFace, setClock } from './practice';
import { guardFocus, pinButton } from './focus-guard';
// 专注阶梯训练流程（PRODUCT-SPEC §3.1）
// 引导模式 = 冥想式持续注意（呼吸锚定）；实战模式 = 真实学习任务计时。
// 中途退出仅记 abandoned，永不清零（总结论 C7）。

import { LADDER_LEVELS, canAdvance, summarizeSessions } from '../core/ladder';
import type { LadderMode, LadderSession } from '../core/types';
import { getState, commit, uid } from './store-binding';
import { createBreathGuide, BREATH_PHASE_LABELS } from './breath-guide';
import { breathCue, softChime, ensureCtx } from '../audio';
import { escapeHtml } from './escape';
import { deriveFeedbackStage, effectiveStage, earliestActivityTs, shouldPlayChime } from '../core/reward';
import { createTrainingClock } from '../core/training-clock';

export function renderLadder(root: HTMLElement, done: () => void, selectedLevel?: number): void {
  if (selectedLevel != null && selectedLevel >= 1 && selectedLevel <= LADDER_LEVELS.length) {
    renderModeSelect(root, selectedLevel, done);
    return;
  }
  renderLevelSelect(root, done);
}

function renderLevelSelect(root: HTMLElement, done: () => void): void {
  const s = getState();
  const current = s.profile.ladderLevel;
  const atLevel = summarizeSessions(
    s.ladderSessions.filter(x => x.level === current && x.status === 'completed'),
  ).completed;


  root.innerHTML = `
    <div class="card practice">
      ${heading('focus', '专注阶梯', '选择这次想专注的时间')}
      <div class="ladder-list">${LADDER_LEVELS.map((min, i) => {
        const lv = i + 1;
        const isCurrent = lv === current;
        return `<button class="level-btn${isCurrent ? ' current' : ''}" data-level="${lv}" aria-label="第 ${lv} 档 · ${min} 分钟${isCurrent ? ' · 当前' : ''}">
          <span>第 ${lv} 档</span><b>${min} 分钟</b>
        </button>`;
      }).join('')}</div>
      <p class="dim">当前档位 · ${LADDER_LEVELS[current - 1]} 分钟档${atLevel ? '，已完成 ' + atLevel + ' 次' : ''}${canAdvance(atLevel) && current < LADDER_LEVELS.length ? '，可以试试下一档' : ''}</p>
      <button class="secondary" id="back" data-back>返回</button>
    </div>`;

  root.querySelector('#back')!.addEventListener('click', done);
  root.querySelectorAll<HTMLButtonElement>('.level-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lv = Number(btn.dataset.level);
      renderModeSelect(root, lv, done);
    });
  });
}

function renderModeSelect(root: HTMLElement, level: number, done: () => void): void {
  root.innerHTML = `
    <div class="card practice">
      ${heading('focus', LADDER_LEVELS[level - 1] + ' 分钟', '切出应用或锁屏会暂停')}
      <button id="mode-real" class="mode-btn">做一件事</button>
      <button id="mode-guided" class="mode-btn secondary">跟着呼吸</button>
      <button class="secondary" id="back" data-back>返回档位</button>
    </div>`;

  root.querySelector('#mode-guided')!.addEventListener('click', () => startSession(root, level, 'guided', done));
  root.querySelector('#mode-real')!.addEventListener('click', () => renderTaskInput(root, level, done));
  root.querySelector('#back')!.addEventListener('click', () => renderLevelSelect(root, done));
}

function renderTaskInput(root: HTMLElement, level: number, done: () => void): void {
  root.innerHTML = `
    <div class="card practice">
      ${heading('note', '这次想做什么？', LADDER_LEVELS[level - 1] + ' 分钟')}
      <input id="task-input" aria-label="这次想做什么" enterkeyhint="go" placeholder="比如，读两页书（选填）" />
      <div class="actions">
        <button id="start">开始</button>
        <button class="secondary" id="back" data-back>返回</button>
      </div>
    </div>`;
  const input = root.querySelector<HTMLInputElement>('#task-input')!;
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) root.querySelector<HTMLButtonElement>('#start')!.click(); };
  root.querySelector('#start')!.addEventListener('click', () => {
    startSession(root, level, 'real', done, input.value.trim() || '专注任务');
  });
  root.querySelector('#back')!.addEventListener('click', () => renderModeSelect(root, level, done));
}

export function startSession(root: HTMLElement, level: number, mode: LadderMode, done: () => void, taskNote?: string, customMinutes?: number): void {
  ensureCtx();
  const plannedSec = (customMinutes ?? LADDER_LEVELS[level - 1]!) * 60;
  const startedAt = Date.now();
  const clock = createTrainingClock();
  localStorage.setItem('focusladder:minutes', String(plannedSec / 60));
  let paused = document.hidden;
  clock.setVisible(!paused);
  let finished = false;
  let realTimer: ReturnType<typeof setInterval> | null = null;

  root.innerHTML = `
    <div class="train-fullscreen">
      ${mode === 'guided' ? '<div class="breath-circle" id="breath-circle"></div>' : ''}
      ${mode === 'real' ? clockFace('timer', plannedSec / 60 + ':00') : '<div class="train-timer" id="timer"></div>'}
      ${mode === 'guided' ? '<div class="phase-label" id="phase-label"></div>' : ''}
      ${mode === 'real' ? `<div class="dim" id="task-show">${escapeHtml(taskNote ?? '')}</div>` : ''}
      <p class="dim" id="train-hint">${mode === 'guided' ? '跟随呼吸，走神了再轻轻回来。' : '一次只做眼前这件事。'}</p>
      ${pinButton}
      <button class="secondary" id="quit" data-back>提前结束</button>
      <div class="resume-panel" id="resume-panel" ${paused ? '' : 'hidden'} role="status" aria-live="polite">
        <span class="resume-mark" aria-hidden="true"></span>
        <h2>已暂停</h2>
        <p>还剩 <b id="left">${plannedSec/60}:00</b>，离开时没有计时。</p>
        <button id="resume-session">回到专注</button>
        <button class="secondary" id="leave-session" data-back>提前结束</button>
      </div>
    </div>`;

  const timerEl = root.querySelector<HTMLElement>('#timer')!;
  const circle = root.querySelector<HTMLElement>('#breath-circle');
  const phaseLabel = root.querySelector<HTMLElement>('#phase-label');

  const guide = mode === 'guided' ? createBreathGuide(
    (phase, phaseSec) => {
      breathCue(phase);
      if (circle != null) {
        circle.style.transition = `transform ${phaseSec}s ease-in-out, opacity ${phaseSec}s`;
        if (phase === 'in') circle.style.transform = 'scale(1.6)';
        else if (phase === 'hold') circle.style.transform = 'scale(1.6)';
        else circle.style.transform = 'scale(0.9)';
      }
      if (phaseLabel != null) {
        phaseLabel.textContent = BREATH_PHASE_LABELS[phase];
        phaseLabel.classList.remove('phase-fade');
        void phaseLabel.offsetWidth; // 重触发淡入动画
        phaseLabel.classList.add('phase-fade');
      }
    },
    () => updateTimer(),
  ) : null;

  function updateTimer(): void {
    if (finished || document.hidden || paused) return;
    const remain = Math.max(0, plannedSec - Math.floor(clock.elapsedSec()));
    if (remain === 0) { finish(true); return; }
    setClock(timerEl, remain, plannedSec);
  }

  root.querySelector('#leave-session')!.addEventListener('click', () => root.querySelector<HTMLButtonElement>('#quit')!.click());
  const panel = root.querySelector<HTMLElement>('#resume-panel')!;
  const resume = root.querySelector<HTMLButtonElement>('#resume-session')!;
  function showPause(value: boolean): void {
    panel.hidden = !value;
    root.querySelectorAll<HTMLElement>('#quit, #pin-app').forEach(button => { button.inert = value; });
    if (value) resume.focus();
  }
  showPause(paused);
  const pause = (): void => {
    if (finished || paused) return;
    if (clock.elapsedSec() >= plannedSec) { finish(true); return; }
    paused = true;
    clock.setVisible(false);
    guide?.pause();
    root.querySelector('#left')!.textContent = timerEl.textContent;
    showPause(true);
  };
  const release = guardFocus(root, pause);
  resume.addEventListener('click', () => {
    if (finished || document.hidden) return;
    paused = false;
    showPause(false);
    clock.setVisible(true);
    guide?.resume();
    updateTimer();
  });

  if (guide != null) {
    guide.start();
    if (document.hidden) guide.pause();
  } else {
    realTimer = setInterval(updateTimer, 200);
    updateTimer();
  }

  root.querySelector('#quit')!.addEventListener('click', () => {
    if (finished) return;
    if (window.confirm('要提前结束吗？已用时间会保留。')) {
      finish(clock.elapsedSec() >= plannedSec);
    }
  });

  function finish(completed: boolean): void {
    if (finished) return;
    finished = true;
    guide?.stop();
    if (realTimer != null) clearInterval(realTimer);
    release();
    const actualSec = completed ? plannedSec : Math.min(plannedSec, Math.floor(clock.elapsedSec()));
    const session: LadderSession = {
      id: uid(),
      mode,
      level,
      plannedSec,
      actualSec,
      status: completed ? 'completed' : 'abandoned',
      taskNote,
      startedAt,
      endedAt: Date.now(),
    };
    // 会话立即落库（评分后补更新）——即使闭合仪式期间用户切走，完成的训练也不丢失
    const stage = effectiveStage(
      deriveFeedbackStage(earliestActivityTs(getState()), Date.now()),
      getState().profile.feedbackOverride,
    );
    commit(s => ({
      ...s,
      ladderSessions: [...s.ladderSessions, session],
      profile: { ...s.profile, ladderLevel: session.level },
    }));
    if (completed && shouldPlayChime(stage)) softChime();   // 奖励递减：仅 rich 阶段播完成音
    renderClosingRitual(root, session, stage, done);
  }
}

// 记录已保存，评分随时可跳过。
function renderClosingRitual(root: HTMLElement, session: LadderSession, stage: 'rich' | 'fading' | 'quiet', done: () => void): void {
  const completed = session.status === 'completed';
  const min = Math.floor(session.actualSec / 60);
  const sec = session.actualSec % 60;
  const duration = (min ? min + ' 分钟' : '') + (sec || !min ? sec + ' 秒' : '');
  root.innerHTML = `
    <section class="card closing focus-end">
      <div class="end-emblem" aria-hidden="true">${completed ? '✓' : 'Ⅱ'}</div>
      <div class="dim">${completed ? '本次已完成' : '已提前结束'} · 记录已保存</div>
      <h2>专注了 ${duration}</h2>
      <p>${stage === 'quiet' ? '留意一下此刻的感受。' : '放松一下肩膀，看看远处。'}</p>
      <button id="finish" data-back>结束</button>
      <div id="rating">
        <p class="dim">这次有多专注？（选填）</p>
        <div class="rating-row">
          ${[1, 2, 3, 4, 5].map(n => `<button class="rate-btn secondary" data-rate="${n}">${n}</button>`).join('')}
        </div>
      </div>
    </section>`;
  root.querySelector('#finish')!.addEventListener('click', done);
  root.querySelectorAll<HTMLButtonElement>('.rate-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const rating = Number(btn.dataset.rate) as 1 | 2 | 3 | 4 | 5;
      commit(s => ({
        ...s,
        ladderSessions: s.ladderSessions.map(x => x.id === session.id ? { ...x, rating } : x),
      }));
      done();
    });
  });
}
