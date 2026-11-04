// 首次引导：科学依据精简版 → 三轴自评基线 → SART 基线测量（PRODUCT-SPEC §3.8/§3.6）
import { SCIENCE_SECTIONS, renderScience } from './science';
import { renderSart } from './sart';
import { commit } from './store-binding';
import type { SelfRatings } from '../core/types';

export function renderOnboarding(root: HTMLElement, finish: () => void): void {
  step1(root, finish);
}

function step1(root: HTMLElement, finish: () => void): void {
  const brief = SCIENCE_SECTIONS.slice(0, 2).concat(SCIENCE_SECTIONS[SCIENCE_SECTIONS.length - 1]!);
  root.innerHTML = `
    <div>
      <div class="card">
        <h1 style="margin:0 0 4px; font-size:22px">专注阶梯</h1>
        <p class="dim" style="margin:0 0 12px">前额叶渐进训练 · 专注力 / 学习力 / 情绪调节</p>
      </div>
      ${brief.map(sec => `
        <div class="card">
          <b>${sec.title}</b> <span class="dim">· ${sec.strength}</span>
          <p class="dim" style="margin:6px 0 0">${sec.body}</p>
        </div>`).join('')}
      <div class="card">
        <p class="dim">预期：两周可能感到变化，八周一个完整周期，巩固以月计。没有"7 天重置"。
        本产品不诊断、不治疗任何疾病；持续强烈困扰请寻求专业帮助。</p>
        <button id="ob-next">下一步 · 建立基线</button>
        <button class="secondary" id="ob-science">看完整依据</button>
      </div>
    </div>`;
  root.querySelector('#ob-next')!.addEventListener('click', () => step2(root, finish));
  root.querySelector('#ob-science')!.addEventListener('click', () => {
    const prev = root.innerHTML;
    root.innerHTML = '';
    renderScience(root, () => { root.innerHTML = prev; bindBack(); });
    function bindBack(): void {
      // 恢复后重新绑定（简单起见直接重渲染 step1）
    }
    // renderScience 的 done 回调恢复到 step1
    root.querySelector('#science-back')!.addEventListener('click', () => step1(root, finish));
  });
}

function step2(root: HTMLElement, finish: () => void): void {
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
      <button id="ob-next" style="margin-top:14px" disabled>下一步 · 基线测量（90 秒）</button>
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
    commit(s => ({ ...s, profile: { ...s.profile, baseline: { sart: s.profile.baseline?.sart ?? {
      date: 0, commissionErrors: 0, omissions: 0, goRtMs: 0, rtVariabilityMs: 0, score: 0,
    }, selfRatings: ratings, at: Date.now() } } }));
    step3(root, finish);
  });
}

function step3(root: HTMLElement, finish: () => void): void {
  root.innerHTML = '';
  renderSart(root, {
    isBaseline: true,
    done: () => {
      root.innerHTML = `
        <div class="card closing">
          <h2 style="margin:0 0 8px">基线已建立</h2>
          <p class="dim">从今天起：地基勾选 → 90 秒测量 → 一次训练。总共 10-20 分钟。做完就离开屏幕——这也是训练的一部分。</p>
          <button id="ob-done">开始使用</button>
        </div>`;
      root.querySelector('#ob-done')!.addEventListener('click', finish);
    },
  });
}
