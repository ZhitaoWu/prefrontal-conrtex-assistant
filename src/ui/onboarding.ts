// 可选的首次自评，仅从趋势页进入。
import { renderSart, sartDoneToday } from './sart';
import { commit } from './store-binding';
import type { SelfRatings } from '../core/types';

export function renderBaseline(root: HTMLElement, finish: () => void): void {
  const axes: { key: keyof SelfRatings; label: string; q: string }[] = [
    { key: 'focus', label: '专注', q: '最近，我能一段完整时间专注在一件事上' },
    { key: 'emotion', label: '情绪', q: '最近，我的情绪起伏平缓、可自我调节' },
    { key: 'learning', label: '学习', q: '最近，我吸收新内容又快又稳' },
  ];
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">先看看现在的自己（1=完全不像，5=非常像）</h2>
      ${axes.map(a => `
        <p style="margin:10px 0 4px">"${a.q}"</p>
        <div class="rating-row" data-axis="${a.key}">
          ${[1, 2, 3, 4, 5].map(n => `<button class="rate-btn secondary" data-v="${n}">${n}</button>`).join('')}
        </div>`).join('')}
      <button id="ob-next" style="margin-top:14px" disabled>${sartDoneToday() ? '保存自评' : '保存并进入可选测量'}</button>
    </div>`;

  const picked: Partial<SelfRatings> = {};
  root.querySelectorAll<HTMLButtonElement>('.rate-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const axis = (btn.closest('.rating-row') as HTMLElement).dataset.axis as keyof SelfRatings;
      picked[axis] = Number(btn.dataset.v) as SelfRatings[keyof SelfRatings];
      btn.parentElement!.querySelectorAll('button').forEach(b => b.classList.remove('picked'));
      btn.classList.add('picked');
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
