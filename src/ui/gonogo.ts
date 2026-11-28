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
        <p>需要至少 4 个线索才能开始（在"我的 → 线索库"添加你最常刷的 App/游戏）。</p>
        <button class="secondary" id="back">返回</button>
      </div>`;
    root.querySelector('#back')!.addEventListener('click', done);
    return;
  }
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">冲动刹车</h2>
      <p class="dim" style="margin:0 0 8px">看到<b>中性词</b>，按空格（或点击屏幕）。</p>
      <p class="dim" style="margin:0 0 8px">看到<b>你自己的线索</b>（${escapeHtml(cues.slice(0, 3).join('、'))}…）——<b>不按</b>，看着它过去。</p>
      <p class="dim" style="margin:0 0 12px">这是一项冲动管理练习：练习"看到想刷的东西，停住"。</p>
      <button class="mode-btn" data-n="60">60 试次 · 约 2 分钟</button>
      <button class="mode-btn" data-n="100">100 试次 · 约 4 分钟</button>
      <div style="margin-top:12px"><button class="secondary" id="back">返回</button></div>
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
  let stimMs = previous?.nextStimMs ?? previous?.stimMs ?? START_STIM_MS;
  let cancelled = false;
  let finished = false;
  let currentListener: (() => void) | null = null;
  let stimulusTimer: number | undefined;
  let intervalTimer: number | undefined;

  // document 级监听 + AbortController：焦点在 body 时键盘也可作答；finish 时统一清理，不残留
  const ac = new AbortController();

  root.innerHTML = `
    <div class="train-fullscreen">
      <div class="dim" id="gng-progress"></div>
      <div class="gng-stim" id="gng-stim"></div>
      <p class="dim">中性词 → 按空格/点击；你的线索 → 不按</p>
      <button class="secondary" id="gng-quit">结束</button>
    </div>`;

  const stimEl = root.querySelector<HTMLElement>('#gng-stim')!;
  const progressEl = root.querySelector<HTMLElement>('#gng-progress')!;
  root.querySelector('#gng-quit')!.addEventListener('click', () => {
    cancelled = true;
    finish();
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); currentListener?.(); }
  }, { signal: ac.signal });
  document.addEventListener('pointerdown', () => currentListener?.(), { signal: ac.signal });

  let i = 0;
  function nextTrial(): void {
    if (cancelled) return;
    if (i >= trials.length) { finish(); return; }
    const t = trials[i]!;
    progressEl.textContent = `${i + 1} / ${trials.length}`;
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
    // 中途退出且完成不足 80%：不计入练习曲线，也不更新自适应难度（残缺数据的准确率会拉偏 stimMs）
    if (responses.length < trials.length * 0.8) {
      root.innerHTML = `
        <div class="card">
          <h2 style="margin:0 0 8px">本次未完成</h2>
          <p class="dim" style="margin:0 0 12px">没做完的练习不会记录——下次从头再来一轮就好。</p>
          <button id="gng-ok">好的</button>
        </div>`;
      root.querySelector('#gng-ok')!.addEventListener('click', done);
      return;
    }
    const score = scoreGoNoGo(responses, trials);
    if (!isGoNoGoScoreValid(score)) {
      root.innerHTML = `
        <div class="card">
          <h2 style="margin:0 0 8px">本次未形成有效测量</h2>
          <p class="dim" style="margin:0 0 12px">本练习需要至少对 ${Math.round(MIN_GO_RESPONSE_RATE * 100)}% 的中性词作出反应，才能计算停住比例和调整下一轮时长。本次没有保存结果，也没有改变难度。</p>
          <button id="gng-ok">好的</button>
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
    <div class="card">
      <h2 style="margin:0 0 8px">冲动刹车 · 完成</h2>
      <ul>
        <li>看到线索时停住的比例：<b>${Math.round(r.nogoAccuracy * 100)}%</b></li>
        <li>误按线索次数：<b>${r.falseAlarms}</b></li>
        <li>中性词平均反应：<b>${Math.round(r.goRtMs)} ms</b></li>
        <li>本次刺激 ${r.stimMs} ms · 下次建议 ${r.nextStimMs ?? r.stimMs} ms</li>
      </ul>
      <p class="dim">练习曲线只反映状态，不是能力考试。真正的指标在真实生活里：
      下次冲动来临时，你能不能先停一下。</p>
      <button id="gng-done">好的</button>
    </div>`;
  root.querySelector('#gng-done')!.addEventListener('click', done);
}
