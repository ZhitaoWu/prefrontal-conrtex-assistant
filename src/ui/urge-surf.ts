// 冲动冲浪（全局入口："我现在就想刷"）——总结论 C6：在提示与行为之间插入觉察间隙
// One Sec 式干预的产品化：不是禁止刷，是恢复选择权。90 秒呼吸 + 冲动升降觉察。

import type { UrgeSurf } from '../core/types';
import { commit } from './store-binding';
import { createBreathGuide, BREATH_PHASE_LABELS } from './breath-guide';
import { breathCue, ensureCtx } from '../audio';

export function mountUrgeSurfButton(root: HTMLElement): void {
  const btn = document.createElement('button');
  btn.id = 'urge-fab';
  btn.textContent = '我现在就想刷';
  btn.addEventListener('click', () => openUrgeSurf());
  root.appendChild(btn);
}

/** 冲浪会话句柄：供退出路径停止引导 */
let activeGuide: { stop(): void } | null = null;

export function openUrgeSurf(): void {
  const restoreTarget = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const overlay = document.createElement('div');
  overlay.id = 'urge-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', '冲动冲浪练习');
  overlay.innerHTML = `
    <div class="card urge-card">
      <p>冲动来了。先别动——它像浪，会升起，也会落下去。</p>
      <p class="dim">此刻的冲动有多强（0-10）？</p>
      <div class="rating-row">
        ${[2, 4, 6, 8, 10].map(v => `<button class="rate-btn secondary" data-v="${v}">${v}</button>`).join('')}
      </div>
      <button class="secondary" id="urge-cancel" style="margin-top:10px">先退出</button>
    </div>`;
  document.body.appendChild(overlay);

  const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close(); };
  const onTrapFocus = (e: KeyboardEvent): void => {
    if (e.key !== 'Tab') return;
    const focusable = [...overlay.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (first == null || last == null) return;
    if (e.shiftKey && (document.activeElement === first || !overlay.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !overlay.contains(document.activeElement))) {
      e.preventDefault();
      first.focus();
    }
  };
  document.addEventListener('keydown', onKey);
  document.addEventListener('keydown', onTrapFocus);
  function close(): void {
    activeGuide?.stop();
    activeGuide = null;
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('keydown', onTrapFocus);
    overlay.remove();
    if (restoreTarget?.isConnected) restoreTarget.focus();
  }
  overlay.querySelector('#urge-cancel')!.addEventListener('click', close);

  overlay.querySelectorAll<HTMLButtonElement>('.rate-btn').forEach(b => {
    b.addEventListener('click', () => startSurf(overlay, Number(b.dataset.v), close));
  });
  overlay.querySelector<HTMLButtonElement>('.rate-btn')?.focus();
}

function startSurf(overlay: HTMLElement, before: number, close: () => void): void {
  ensureCtx();
  overlay.innerHTML = `
    <div class="card urge-card">
      <div class="breath-circle small" id="surf-circle"></div>
      <div class="train-timer" id="surf-timer">90</div>
      <div class="phase-label urge" id="surf-phase"></div>
      <p class="dim">跟着呼吸。看着那股冲动——它现在在哪里？有多强？只是看着。</p>
      <button class="secondary" id="surf-quit" style="margin-top:10px">结束</button>
    </div>`;

  const circle = overlay.querySelector<HTMLElement>('#surf-circle')!;
  const timerEl = overlay.querySelector<HTMLElement>('#surf-timer')!;
  const phaseLabel = overlay.querySelector<HTMLElement>('#surf-phase')!;
  const guide = createBreathGuide(
    (phase, phaseSec) => {
      breathCue(phase);
      circle.style.transition = `transform ${phaseSec}s ease-in-out`;
      circle.style.transform = phase === 'in' ? 'scale(1.5)' : phase === 'hold' ? 'scale(1.5)' : 'scale(0.9)';
      if (phaseLabel != null) {
        phaseLabel.textContent = BREATH_PHASE_LABELS[phase];
        phaseLabel.style.animationDuration = `${phaseSec}s`;
        phaseLabel.classList.remove('phase-fade');
        void phaseLabel.offsetWidth;
        phaseLabel.classList.add('phase-fade');
      }
    },
    (elapsed) => {
      const remain = 90 - elapsed;
      timerEl.textContent = String(Math.max(remain, 0));
      if (remain <= 0) {
        guide.stop();
        activeGuide = null;
        finish(overlay, before, close);
      }
    },
  );
  activeGuide = guide;
  guide.start();

  // 提前结束：同样完成后测（冲动可能已经变化），记录真实结果
  overlay.querySelector('#surf-quit')!.addEventListener('click', () => {
    guide.stop();
    activeGuide = null;
    finish(overlay, before, close);
  });
  overlay.querySelector<HTMLButtonElement>('#surf-quit')!.focus();
}

function finish(overlay: HTMLElement, before: number, close: () => void): void {
  overlay.innerHTML = `
    <div class="card urge-card">
      <p>浪头过去了。现在的冲动（0-10）？</p>
      <div class="rating-row">
        ${[0, 2, 4, 6, 8, 10].map(v => `<button class="rate-btn secondary" data-v="${v}">${v}</button>`).join('')}
      </div>
      <p class="dim" style="margin-top:8px">无论数字是多少——你刚刚在冲动和行动之间放进去了一个选择。这就是要练的。</p>
    </div>`;
  overlay.querySelectorAll<HTMLButtonElement>('.rate-btn').forEach(b => {
    b.addEventListener('click', () => {
      const rec: UrgeSurf = { ts: Date.now(), urgeBefore: before, urgeAfter: Number(b.dataset.v) };
      commit(s => ({ ...s, urgeSurfs: [...s.urgeSurfs, rec] }));
      close();
    });
  });
  overlay.querySelector<HTMLButtonElement>('.rate-btn')?.focus();
}
