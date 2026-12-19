import { icon, type IconName } from './icons';

/** A shared trail marker for the small exercises. Headings and captions are static UI strings. */
export function heading(mark: IconName, title: string, caption = ''): string {
  return `<div class="practice-heading"><span class="action-icon">${icon(mark)}</span>
    <div><h2>${title}</h2>${caption ? `<div class="dim">${caption}</div>` : ''}</div></div>`;
}

export function clockFace(id: string, value: string): string {
  return `<div class="clock-face">
    <svg viewBox="0 0 240 240" aria-hidden="true" fill="none">
      <circle cx="120" cy="120" r="110" stroke="#ffffff24" stroke-width="4"/>
      <circle cx="120" cy="120" r="110" pathLength="100" stroke="#f4c88d" stroke-width="4" stroke-linecap="round" stroke-dasharray="100" transform="rotate(-90 120 120)" class="remaining"/>
      <circle cx="120" cy="120" r="99" pathLength="120" stroke="#ffffff55" stroke-width="3" stroke-dasharray=".24 1.76"/>
    </svg>
    <div class="train-timer" id="${id}">${value}</div>
  </div>`;
}

export function setClock(timer: HTMLElement, seconds: number, total: number): void {
  const label = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  if (timer.textContent === label) return;
  timer.textContent = label;
  timer.parentElement?.querySelector('.remaining')?.setAttribute('stroke-dashoffset', String(100 - 100 * seconds / total));
}

export function rulePair(go: string, stop: string): string {
  return `<div class="rule-pair"><div><b>${go}</b>点一下</div><div><b>${stop}</b>不按</div></div>`;
}

/** Keep taps on controls and held space keys out of reaction times. */
export function listenForTrials(signal: AbortSignal, answer: () => void, interrupt: () => void): void {
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || (e.target instanceof Element && e.target.closest('button'))) return;
    e.preventDefault();
    if (!e.repeat) answer();
  }, { signal });
  document.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0 && !(e.target instanceof Element && e.target.closest('button'))) answer();
  }, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); }, { signal });
  window.addEventListener('focusladder:pause', interrupt, { signal });
  window.addEventListener('pagehide', interrupt, { signal });
}
