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
    <div class="card">
      <h2 style="margin:0 0 8px">${opts.isBaseline ? '基线测量' : '今日状态测量'} · 90 秒</h2>
      <p class="dim" style="margin:0 0 8px">数字一个一个出现：<b>不是 3 → 按空格（或点击）；是 3 → 不按。</b></p>
      <p class="dim" style="margin:0 0 12px">这是状态测量，不是能力考试。分数波动是正常的，我们只看趋势。</p>
      <button id="sart-start">开始</button>
      <button class="secondary" id="sart-back">稍后再说</button>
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
      <div class="dim" id="sart-progress"></div>
      <div class="sart-digit" id="sart-digit"></div>
      <p class="dim">非 3 → 空格/点击 · 3 → 不按</p>
      <button class="secondary" id="sart-quit">结束</button>
    </div>`;

  const digitEl = root.querySelector<HTMLElement>('#sart-digit')!;
  const progressEl = root.querySelector<HTMLElement>('#sart-progress')!;
  root.querySelector('#sart-quit')!.addEventListener('click', () => { cancelled = true; finish(); });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); currentListener?.(); }
  }, { signal: ac.signal });
  document.addEventListener('pointerdown', () => currentListener?.(), { signal: ac.signal });

  let i = 0;
  let stimulusTimer: number | undefined;
  let intervalTimer: number | undefined;
  function nextTrial(): void {
    if (cancelled) return;
    if (i >= trials.length) { finish(); return; }
    const t = trials[i]!;
    progressEl.textContent = `${i + 1} / ${trials.length}`;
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
    if (responses.length < trials.length) {
      root.innerHTML = `
        <div class="card">
          <h2 style="margin:0 0 8px">本次未完成</h2>
          <p class="dim" style="margin:0 0 12px">测量需要完整做完才会记录。此次结果不会计入趋势，也不会占用今日测量机会。</p>
          <p class="dim" style="margin:0 0 12px">可以现在重新测量，也可以稍后再说。</p>
          <button id="sart-retry">重新测量</button>
          <button class="secondary" id="sart-skip">稍后再说</button>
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
      <div class="card">
        <h2 style="margin:0 0 8px">测量完成</h2>
        <ul>
          <li>状态分：<b>${result.score}</b>（0-100，只看趋势）</li>
          <li>对"3"误按（走神信号）：<b>${result.commissionErrors}</b> 次</li>
          <li>反应时波动：<b>${result.rtVariabilityMs} ms</b></li>
        </ul>
        <p class="dim">单一测量说明不了什么，连续 7 天的曲线才可以。</p>
        <button id="sart-ok">好的</button>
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
