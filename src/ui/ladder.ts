// 专注阶梯训练流程（PRODUCT-SPEC §3.1）
// 引导模式 = 冥想式持续注意（呼吸锚定）；实战模式 = 真实学习任务计时。
// 中途退出仅记 abandoned，永不清零（总结论 C7）。

import { LADDER_LEVELS, COMPLETIONS_TO_ADVANCE, canAdvance, recommendNext, summarizeSessions } from '../core/ladder';
import type { LadderMode, LadderSession } from '../core/types';
import { getState, commit, uid } from './store-binding';
import { createBreathGuide, BREATH_PHASE_LABELS } from './breath-guide';
import { breathCue, softChime, ensureCtx } from '../audio';
import { escapeHtml } from './escape';
import { deriveFeedbackStage, effectiveStage, earliestActivityTs, shouldPlayChime } from '../core/reward';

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
  const rec = recommendNext(current, atLevel);

  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 4px">专注阶梯</h2>
      <p class="dim" style="margin:0 0 12px">从你现在的状态出发，渐进延长。研究测得单一屏幕平均停留时长约 47 秒（中位数 40 秒），
      从 2 分钟起步不是退让，是科学。</p>
      <div class="ladder-list">${LADDER_LEVELS.map((min, i) => {
        const lv = i + 1;
        const unlocked = lv <= Math.max(current, rec);
        const isCurrent = lv === current;
        return `<button class="level-btn${isCurrent ? ' current' : ''}" data-level="${lv}" ${unlocked ? '' : 'disabled'}>
          第 ${lv} 档 · ${min} 分钟${isCurrent ? ' · 当前' : ''}
        </button>`;
      }).join('')}</div>
      ${atLevel > 0 ? `<p class="dim">当前档已完成 ${atLevel}/${COMPLETIONS_TO_ADVANCE} 次${canAdvance(atLevel) ? ' —— 可以升档了（你的选择，不强制）' : ''}</p>` : ''}
    </div>`;

  root.querySelectorAll<HTMLButtonElement>('.level-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const lv = Number(btn.dataset.level);
      renderModeSelect(root, lv, done);
    });
  });
}

function renderModeSelect(root: HTMLElement, level: number, done: () => void): void {
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">第 ${level} 档 · ${LADDER_LEVELS[level - 1]} 分钟</h2>
      <p class="dim" style="margin:0 0 12px">两种模式都可以积累完成次数：</p>
      <button id="mode-guided" class="mode-btn">引导模式 · 呼吸锚定</button>
      <p class="dim" style="margin:4px 0 12px">跟随呼吸节律练习"走神了就轻轻拉回来"——这本身就是训练。</p>
      <button id="mode-real" class="mode-btn">实战模式 · 真实任务</button>
      <p class="dim" style="margin:4px 0 12px">宣告一个真实的学习/阅读任务，界面退为极简计时器。</p>
      <button class="secondary" id="back">返回档位</button>
    </div>`;

  root.querySelector('#mode-guided')!.addEventListener('click', () => startSession(root, level, 'guided', done));
  root.querySelector('#mode-real')!.addEventListener('click', () => renderTaskInput(root, level, done));
  root.querySelector('#back')!.addEventListener('click', () => renderLevelSelect(root, done));
}

function renderTaskInput(root: HTMLElement, level: number, done: () => void): void {
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">宣告你的任务</h2>
      <p class="dim" style="margin:0 0 8px">接下来 ${LADDER_LEVELS[level - 1]} 分钟，我做什么？</p>
      <input id="task-input" placeholder="例如：精读《xx》第 3 章 / 写周报初稿" style="width:100%" />
      <div style="margin-top:12px">
        <button id="start">开始</button>
        <button class="secondary" id="back">返回</button>
      </div>
    </div>`;
  const input = root.querySelector<HTMLInputElement>('#task-input')!;
  input.focus();
  root.querySelector('#start')!.addEventListener('click', () => {
    startSession(root, level, 'real', done, input.value.trim() || '专注任务');
  });
  root.querySelector('#back')!.addEventListener('click', () => renderModeSelect(root, level, done));
}

function startSession(root: HTMLElement, level: number, mode: LadderMode, done: () => void, taskNote?: string): void {
  ensureCtx();
  const plannedSec = LADDER_LEVELS[level - 1]! * 60;
  const startedAt = Date.now();
  let elapsedMs = 0;
  let lastResume = performance.now();
  let finished = false;

  root.innerHTML = `
    <div class="train-fullscreen">
      ${mode === 'guided' ? '<div class="breath-circle" id="breath-circle"></div>' : ''}
      <div class="train-timer" id="timer">${LADDER_LEVELS[level - 1]}:00</div>
      ${mode === 'guided' ? '<div class="phase-label" id="phase-label"></div>' : ''}
      ${mode === 'real' ? `<div class="dim" id="task-show">${escapeHtml(taskNote ?? '')}</div>` : ''}
      <p class="dim" id="train-hint">${mode === 'guided' ? '跟随呼吸。走神了，知道了，轻轻回来。' : '去做你宣告的事，这里只负责计时。'}</p>
      <button class="secondary" id="quit">提前结束</button>
    </div>`;

  const timerEl = root.querySelector<HTMLElement>('#timer')!;
  const circle = root.querySelector<HTMLElement>('#breath-circle');
  const phaseLabel = root.querySelector<HTMLElement>('#phase-label');

  const guide = createBreathGuide(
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
        phaseLabel.style.animationDuration = `${phaseSec}s`;
        phaseLabel.classList.remove('phase-fade');
        void phaseLabel.offsetWidth; // 重触发淡入动画
        phaseLabel.classList.add('phase-fade');
      }
    },
    (elapsedSec) => {
      const remain = plannedSec - elapsedSec;
      if (remain <= 0) { finish(true); return; }
      const m = Math.floor(remain / 60);
      const sec = String(remain % 60).padStart(2, '0');
      timerEl.textContent = `${m}:${sec}`;
    },
  );

  // 页面隐藏时暂停累计（离屏倾向；performance.now 基准；恢复用平移不归零）
  const onVis = (): void => {
    if (document.hidden) {
      elapsedMs += performance.now() - lastResume;
      guide.pause();
    } else {
      lastResume = performance.now();
      guide.resume();
    }
  };
  document.addEventListener('visibilitychange', onVis);

  guide.start();

  root.querySelector('#quit')!.addEventListener('click', () => {
    if (finished) return;
    if (window.confirm('提前结束将记录为一次未完成（不会清零任何记录）。确定？')) {
      finish(false);
    }
  });

  function finish(completed: boolean): void {
    if (finished) return;
    finished = true;
    guide.stop();
    document.removeEventListener('visibilitychange', onVis);
    const actualSec = Math.round((elapsedMs + (performance.now() - lastResume)) / 1000);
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

/** 闭合仪式：10 秒静默 + 自评，减少注意力残留（PRODUCT-SPEC §3.1）
 *  奖励递减（总结论 C7）：quiet 阶段的收尾从外部评分转向内在觉察引导 */
function renderClosingRitual(root: HTMLElement, session: LadderSession, stage: 'rich' | 'fading' | 'quiet', done: () => void): void {
  const quietHint = stage === 'quiet'
    ? '<p class="dim" style="text-align:center; margin:0">注意此刻的感觉——比开始时更平静还是更紧绷？这就是训练给你的东西。</p>'
    : '';
  root.innerHTML = `
    <div class="card closing">
      <p class="dim" style="text-align:center">停一下，什么都不用做。</p>
      ${quietHint}
      <div class="train-timer" id="count">10</div>
      <div id="rating" style="display:none; text-align:center">
        <p>这一次的专注质量怎么样？</p>
        <div class="rating-row">
          ${[1, 2, 3, 4, 5].map(n => `<button class="rate-btn secondary" data-rate="${n}">${n}</button>`).join('')}
        </div>
      </div>
    </div>`;

  let n = 10;
  const timer = window.setInterval(() => {
    n--;
    const count = root.querySelector<HTMLElement>('#count');
    if (count == null) { window.clearInterval(timer); return; }   // 视图已销毁（切走）：停止倒计时
    count.textContent = String(Math.max(n, 0));
    if (n <= 0) {
      window.clearInterval(timer);
      const rating = root.querySelector<HTMLElement>('#rating');
      if (rating == null) return;
      count.style.display = 'none';
      rating.style.display = 'block';
    }
  }, 1000);

  root.querySelectorAll<HTMLButtonElement>('.rate-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const rating = Number(btn.dataset.rate) as 1 | 2 | 3 | 4 | 5;
      commit(s => ({
        ...s,
        ladderSessions: s.ladderSessions.map(x => x.id === session.id ? { ...x, rating } : x),
      }));
      window.clearInterval(timer);
      done();
    });
  });
}
