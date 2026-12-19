import { heading, rulePair, listenForTrials } from './practice';
// 每日 90 秒 SART 状态测量（PRODUCT-SPEC §3.6）
// 定位文案已内建："这是状态测量，不是能力考试"（总结论 C9：测量与训练分离）。

import { generateSartTrials, scoreSart } from '../core/sart';
import { dayKey } from '../core/dates';
import type { SartResult } from '../core/types';
import { getState, commit } from './store-binding';
import { ensureCtx } from '../audio';

const N_TRIALS = 78;        // ≈90 秒
const NOGO_DIGIT = 3;
const NOGO_RATIO = 0.11;
const STIM_MS = 1000;
const ISI_MS = 150;

export function renderSart(root: HTMLElement, opts: { isBaseline?: boolean; done: (r: SartResult | null) => void }): void {
  root.innerHTML = `
    <div class="card practice">
      ${heading('measure', (opts.isBaseline ? '基线测量' : '今日状态测量') + ' · 90 秒')}
      ${rulePair('其他数字', '3')}
      <p class="dim">点击屏幕或按空格作答。离开应用会结束测量。</p>
      <button id="sart-start">开始</button>
      <button class="secondary" id="sart-back" data-back>稍后再说</button>
    </div>`;
  root.querySelector('#sart-back')!.addEventListener('click', () => opts.done(null));
  root.querySelector('#sart-start')!.addEventListener('click', () => run(root, opts));
}

function run(root: HTMLElement, opts: { isBaseline?: boolean; done: (r: SartResult | null) => void }): void {
  ensureCtx();
  const trials = generateSartTrials(N_TRIALS, NOGO_DIGIT, NOGO_RATIO, Math.random);
  const responses: { trialIndex: number; rtMs: number | null }[] = [];
  let cancelled = false;
  let currentListener: (() => void) | null = null;
  let shownAt = 0;

  // document 级监听 + AbortController：焦点在 body 时键盘也可作答；finish 时统一清理，不残留
  const ac = new AbortController();

  root.innerHTML = `
    <div class="train-fullscreen">
      <div class="dim" id="sart-progress"></div><progress max="78" value="0"></progress>
      <div class="sart-digit" id="sart-digit"></div>
      <p class="dim">看到 3 停一下，其他数字点一下</p>
      <button class="secondary" id="sart-quit" data-back>结束</button>
    </div>`;

  const digitEl = root.querySelector<HTMLElement>('#sart-digit')!;
  const progressEl = root.querySelector<HTMLElement>('#sart-progress')!;
  root.querySelector('#sart-quit')!.addEventListener('click', () => { cancelled = true; finish(); });

  listenForTrials(ac.signal, () => currentListener?.(), () => { cancelled = true; finish(); });

  let i = 0;
  let stimulusTimer: number | undefined;
  let intervalTimer: number | undefined;
  function nextTrial(): void {
    if (cancelled) return;
    if (i >= trials.length) { finish(); return; }
    const t = trials[i]!;
    progressEl.textContent = `${i + 1} / ${trials.length}`;
    root.querySelector('progress')!.value = i+1;
    digitEl.textContent = String(t.digit);
    digitEl.classList.toggle('nogo', t.isNoGo);
    shownAt = performance.now();
    let answered = false;
    currentListener = () => {
      if (answered) return;
      answered = true;
      responses.push({ trialIndex: t.index, rtMs: Math.round(performance.now() - shownAt) });
    };
    stimulusTimer = window.setTimeout(() => {
      if (!answered) responses.push({ trialIndex: t.index, rtMs: null });
      currentListener = null;
      digitEl.textContent = '';
      i++;
      intervalTimer = window.setTimeout(nextTrial, ISI_MS);
    }, STIM_MS);
  }
  nextTrial();

  function finish(): void {
    currentListener = null;
    if (stimulusTimer != null) window.clearTimeout(stimulusTimer);
    if (intervalTimer != null) window.clearTimeout(intervalTimer);
    ac.abort();   // 移除本会话的全部监听
    // 只有完整完成所有试次才保存，避免半程分数混入每日趋势。
    if (cancelled || responses.length < trials.length || !responses.some(r => r.rtMs !== null)) {
      root.innerHTML = `
        <div class="card">
          <h2 style="margin:0 0 8px">本次未完成</h2>
          <p class="dim" style="margin:0 0 12px">中途离开或全程没有作答，不会保存分数。今天还可以重新测量。</p>
          <button id="sart-retry">重新测量</button>
          <button class="secondary" id="sart-skip" data-back>稍后再说</button>
        </div>`;
      root.querySelector('#sart-retry')!.addEventListener('click', () => run(root, opts));
      root.querySelector('#sart-skip')!.addEventListener('click', () => opts.done(null));
      return;
    }
    const sc = scoreSart(responses, trials.slice(0, responses.length), NOGO_DIGIT);
    const result: SartResult = {
      date: Date.now(),
      commissionErrors: sc.commissionErrors,
      omissions: sc.omissions,
      goRtMs: Math.round(sc.goRtMs),
      rtVariabilityMs: Math.round(sc.rtVariabilityMs),
      score: sc.score,
    };
    if (opts.isBaseline) {
      commit(s => ({ ...s, profile: { ...s.profile, baseline: { sart: result, selfRatings: s.profile.baseline?.selfRatings ?? { focus: 3, emotion: 3, learning: 3 }, at: Date.now() } } }));
    } else {
      commit(s => ({ ...s, sart: [...s.sart, result] }));
    }
    root.innerHTML = `
      <div class="card practice report">
        ${heading('measure', '测量完成')}
        <div class="score"><strong>${result.score}</strong>状态分 · 满分 100</div>
        <div class="metric-line">看到 3 时误按<b>${result.commissionErrors} 次</b></div>
        <div class="metric-line">漏按其他数字<b>${result.omissions} 次</b></div>
        <div class="metric-line">反应时间波动<b>${result.rtVariabilityMs} ms</b></div>
        <p class="dim">分数只反映本次测量表现。</p>
        <button id="sart-ok" data-back>好的</button>
      </div>`;
    root.querySelector('#sart-ok')!.addEventListener('click', () => opts.done(result));
  }
}

/** 今日是否已测量（用于今日页入口状态） */
export function sartDoneToday(): boolean {
  const today = dayKey(Date.now());
  const baseline = getState().profile.baseline?.sart;
  return (baseline != null && dayKey(baseline.date) === today)
    || getState().sart.some(r => dayKey(r.date) === today);
}
