import { heading } from './practice';
// 可选的首次自评，仅从趋势页进入。
import { renderSart, sartDoneToday } from './sart';
import { commit } from './store-binding';
import type { SelfRatings } from '../core/types';

export function renderBaseline(root: HTMLElement, finish: () => void): void {
  window.scrollTo(0, 0);
  const axes: { key: keyof SelfRatings; label: string; q: string }[] = [
    { key: 'focus', label: '专注', q: '最近，我能一段完整时间专注在一件事上' },
    { key: 'emotion', label: '情绪', q: '最近，我的情绪起伏平缓、可自我调节' },
    { key: 'learning', label: '学习', q: '最近，我吸收新内容又快又稳' },
  ];
  root.innerHTML = `
    <div class="card practice">
      ${heading('measure', '最近的状态', '1 完全不像我 · 5 非常像我')}
      ${axes.map(a => `
        <p style="margin:10px 0 4px">${a.q}</p>
        <div class="rating-row" data-axis="${a.key}">
          ${[1, 2, 3, 4, 5].map(n => `<button class="rate-btn secondary" aria-pressed="false" data-v="${n}">${n}</button>`).join('')}
        </div>`).join('')}
      <button id="ob-next" style="margin-top:14px" disabled>${sartDoneToday() ? '保存自评' : '保存并进入可选测量'}</button>
      <button class="secondary" id="back" data-back>返回</button>
    </div>`;
  root.querySelector('#back')!.addEventListener('click', finish);
  const picked: Partial<SelfRatings> = {};
  root.querySelectorAll<HTMLButtonElement>('.rate-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const axis = (btn.closest('.rating-row') as HTMLElement).dataset.axis as keyof SelfRatings;
      picked[axis] = Number(btn.dataset.v) as SelfRatings[keyof SelfRatings];
      btn.parentElement!.querySelectorAll('button').forEach(b => {
        b.classList.toggle('picked', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });

      const all = Object.keys(picked).length === 3;
      (root.querySelector('#ob-next') as HTMLButtonElement).disabled = !all;
    });
  });
  root.querySelector('#ob-next')!.addEventListener('click', () => {
    const ratings: SelfRatings = {
      focus: picked.focus ?? 3,
      emotion: picked.emotion ?? 3,
      learning: picked.learning ?? 3,
    };
    commit(s => ({ ...s, profile: { ...s.profile, baseline: {
      ...(s.profile.baseline?.sart != null ? { sart: s.profile.baseline.sart } : {}),
      selfRatings: ratings,
      at: Date.now(),
    } } }));
    if (sartDoneToday()) finish();
    else renderSart(root, { isBaseline: true, done: finish });
  });
}
