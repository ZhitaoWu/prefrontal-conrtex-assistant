import { heading, rulePair, listenForTrials } from './practice';
// 冲动刹车：线索特异性 Go/No-Go 训练流程（PRODUCT-SPEC §3.2）
// 口径：冲动管理练习（不称"提升自控力"）。反馈固定中性，无连击无随机奖励（总结论 C8）。

import { generateGoNoGoTrials, scoreGoNoGo, nextStimMs, isGoNoGoScoreValid, MIN_GO_RESPONSE_RATE } from '../core/gonogo';
import { NEUTRAL_WORDS } from '../core/seed';
import type { GoNoGoResult } from '../core/types';
import { getState, commit } from './store-binding';
import { ensureCtx } from '../audio';
import { escapeHtml } from './escape';

const START_STIM_MS = 1000;

export function renderGoNoGo(root: HTMLElement, done: () => void): void {
  const cues = getState().cues.map(c => c.name);
  if (cues.length < 4) {
    root.innerHTML = `
      <div class="card">
        <p>需要至少 4 个线索才能开始（在"我的 → 冲动刹车线索"添加你最常刷的 App/游戏）。</p>
        <button class="secondary" id="back" data-back>返回</button>
      </div>`;
    root.querySelector('#back')!.addEventListener('click', done);
    return;
  }
  root.innerHTML = `
    <div class="card practice">
      ${heading('brake', '冲动刹车')}
      ${rulePair('普通词', '我的线索')}
      <p class="dim">线索：${escapeHtml(cues.join('、'))}</p>
      <p class="dim">点击屏幕或按空格作答。离开应用会结束练习。</p>
      <button class="mode-btn" data-n="60">60 试次 · 约 2 分钟</button>
      <button class="mode-btn secondary" data-n="100">100 试次 · 约 4 分钟</button>
      <div style="margin-top:12px"><button class="secondary" id="back" data-back>返回</button></div>
    </div>`;

  root.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => start(root, Number(btn.dataset.n), done));
  });
  root.querySelector('#back')!.addEventListener('click', done);
}

function start(root: HTMLElement, n: number, done: () => void): void {
  ensureCtx();
  const state = getState();
  const cues = state.cues.map(c => c.name);
  const trials = generateGoNoGoTrials(NEUTRAL_WORDS, cues, n, 0.25, Math.random);
  const responses: { trialIndex: number; rtMs: number | null }[] = [];
  const stimShownAt = { t: 0 };
  const previous = state.gonogo[state.gonogo.length - 1];
  const stimMs = previous?.nextStimMs ?? previous?.stimMs ?? START_STIM_MS;
  let cancelled = false;
  let finished = false;
  let currentListener: (() => void) | null = null;
  let stimulusTimer: number | undefined;
  let intervalTimer: number | undefined;

  // document 级监听 + AbortController：焦点在 body 时键盘也可作答；finish 时统一清理，不残留
  const ac = new AbortController();

  root.innerHTML = `
    <div class="train-fullscreen">
      <div class="dim" id="gng-progress"></div><progress max="${n}" value="0"></progress>
      <div class="gng-stim" id="gng-stim"></div>
      <p class="dim">普通词点一下，我的线索不按</p>
      <button class="secondary" id="gng-quit" data-back>结束</button>
    </div>`;

  const stimEl = root.querySelector<HTMLElement>('#gng-stim')!;
  const progressEl = root.querySelector<HTMLElement>('#gng-progress')!;
  root.querySelector('#gng-quit')!.addEventListener('click', () => {
    cancelled = true;
    finish();
  });

  listenForTrials(ac.signal, () => currentListener?.(), () => { cancelled = true; finish(); });

  let i = 0;
  function nextTrial(): void {
    if (cancelled) return;
    if (i >= trials.length) { finish(); return; }
    const t = trials[i]!;
    progressEl.textContent = `${i + 1} / ${trials.length}`;
    root.querySelector('progress')!.value = i+1;
    stimEl.textContent = t.word;
    stimEl.classList.toggle('cue', t.isNoGo);
    stimShownAt.t = performance.now();
    let answered = false;
    currentListener = () => {
      if (answered) return;
      answered = true;
      responses.push({ trialIndex: t.index, rtMs: Math.round(performance.now() - stimShownAt.t) });
    };

    stimulusTimer = window.setTimeout(() => {
      // 刺激窗口结束
      if (!answered) responses.push({ trialIndex: t.index, rtMs: null });
      currentListener = null;
      stimEl.textContent = '';
      const iti = 600 + Math.random() * 600;
      i++;
      intervalTimer = window.setTimeout(nextTrial, iti);
    }, stimMs);
  }
  nextTrial();

  function finish(): void {
    if (finished) return;
    finished = true;
    currentListener = null;
    if (stimulusTimer != null) window.clearTimeout(stimulusTimer);
    if (intervalTimer != null) window.clearTimeout(intervalTimer);
    ac.abort();   // 移除本会话的全部监听
    if (cancelled || responses.length < trials.length) {
      root.innerHTML = `
        <div class="card">
          <h2 style="margin:0 0 8px">本次未完成</h2>
          <p class="dim" style="margin:0 0 12px">没做完的练习不会记录——下次从头再来一轮就好。</p>
          <button id="gng-ok" data-back>好的</button>
        </div>`;
      root.querySelector('#gng-ok')!.addEventListener('click', done);
      return;
    }
    const score = scoreGoNoGo(responses, trials);
    if (!isGoNoGoScoreValid(score)) {
      root.innerHTML = `
        <div class="card">
          <h2 style="margin:0 0 8px">本次未形成有效测量</h2>
          <p class="dim" style="margin:0 0 12px">请至少回应 ${Math.round(MIN_GO_RESPONSE_RATE * 100)}% 的普通词。本轮不计分，难度保持不变。</p>
          <button id="gng-ok" data-back>好的</button>
        </div>`;
      root.querySelector('#gng-ok')!.addEventListener('click', done);
      return;
    }
    const nextDuration = nextStimMs(stimMs, score.nogoAccuracy);
    const result: GoNoGoResult = {
      date: Date.now(),
      nogoAccuracy: score.nogoAccuracy,
      goRtMs: score.goRtMs,
      falseAlarms: score.falseAlarms,
      omissions: score.omissions,
      stimMs,
      nextStimMs: nextDuration,
    };
    commit(s => ({ ...s, gonogo: [...s.gonogo, result] }));
    renderReport(root, result, done);
  }
}

function renderReport(root: HTMLElement, r: GoNoGoResult, done: () => void): void {
  root.innerHTML = `
    <div class="card practice report">
      ${heading('brake', '冲动刹车 · 完成')}
      <div class="score"><strong>${Math.round(r.nogoAccuracy * 100)}%</strong>看到线索时停住</div>
      <div class="metric-line">误按线索<b>${r.falseAlarms} 次</b></div>
      <div class="metric-line">普通词平均反应<b>${Math.round(r.goRtMs)} ms</b></div>
      <p class="dim">本次刺激 ${r.stimMs} ms · 下次建议 ${r.nextStimMs ?? r.stimMs} ms</p>
      <button id="gng-done" data-back>好的</button>
    </div>`;
  root.querySelector('#gng-done')!.addEventListener('click', done);
}
