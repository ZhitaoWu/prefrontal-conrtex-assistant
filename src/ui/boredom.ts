import { guardFocus } from './focus-guard';
import { heading } from './practice';
import { createTrainingClock } from '../core/training-clock';
// 无聊耐受（留白练习）：刻意低刺激训练（PRODUCT-SPEC §3.3）
// "越切换越无聊"（Inzlicht 2024）——留白本身就是训练，前后自评不适感观察耐受变化。

import { startAmbientNoise, stopAmbientNoise, ensureCtx } from '../audio';

const OPTIONS = [60, 120, 180];

export function renderBoredom(root: HTMLElement, done: () => void): void {
  root.innerHTML = `
    <div class="card practice">
      ${heading('air', '留白练习', '给自己一小段什么也不做的时间')}
      <label class="form-row">此刻的不适感
        <select id="b-before">
          <option value="0">0 · 很平静</option>
          <option value="3">3</option>
          <option value="5">5 · 中等</option>
          <option value="7">7</option>
          <option value="10">10 · 非常不适</option>
        </select>
      </label>
      <label class="form-row">轻柔环境音 <input type="checkbox" id="noise"/></label>
      <div class="choices">
        ${OPTIONS.map(s => `<button class="mode-btn" data-s="${s}">${s} 秒</button>`).join('')}
      </div>
      <div style="margin-top:8px"><button class="secondary" id="back" data-back>返回</button></div>
    </div>`;

  root.querySelector('#back')!.addEventListener('click', done);
  root.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      startBlank(root, Number(btn.dataset.s), Number((root.querySelector('#b-before') as HTMLSelectElement).value), done);
    });
  });
}

function startBlank(root: HTMLElement, sec: number, before: number, done: () => void): void {
  const sound = root.querySelector<HTMLInputElement>('#noise')!.checked;
  if (sound) { ensureCtx(); startAmbientNoise(); }
  const clock = createTrainingClock();
  root.innerHTML = `
    <div class="train-fullscreen">
      <div class="train-timer" id="blank-timer">${sec}</div>
      <p class="dim">什么都不做。就这么多。</p>
      <button id="blank-resume" hidden>继续留白</button>
      <button class="secondary" id="blank-quit" data-back>结束本次</button>
    </div>`;
  const resume = root.querySelector<HTMLButtonElement>('#blank-resume')!;
  const release = guardFocus(root, () => {
    clock.setVisible(false);
    stopAmbientNoise();
    resume.hidden = false;
  });
  resume.onclick = () => {
    clock.setVisible(true);
    if (sound) startAmbientNoise();
    resume.hidden = true;
  };
  let finished = false;
  const timer = window.setInterval(() => {
    if (!resume.hidden) return;
    const n = sec - Math.floor(clock.elapsedSec());
    const el = root.querySelector<HTMLElement>('#blank-timer');
    if (el != null) el.textContent = String(Math.max(n, 0));
    if (n <= 0) {
      window.clearInterval(timer);
      finished = true;
      release();
      stopAmbientNoise();
      root.innerHTML = `
        <div class="card closing">
          <p>结束了。现在的不适感（0-10）：</p>
          <div class="rating-row">
            ${[0, 2, 4, 6, 8, 10].map(v => `<button class="rate-btn secondary" data-v="${v}">${v}</button>`).join('')}
          </div>
          <p class="dim" style="margin-top:8px" id="b-result"></p>
          <button id="b-done" data-back >返回</button>
        </div>`;
      root.querySelectorAll<HTMLButtonElement>('.rate-btn').forEach(b => {
        b.addEventListener('click', () => {
          root.querySelector<HTMLElement>('#b-result')!.textContent =
            `开始 ${before} → 现在 ${b.dataset.v}。`;
          root.querySelectorAll('.rate-btn').forEach(btn => btn.setAttribute('aria-pressed', String(btn === b)));
        });
      });
      root.querySelector('#b-done')!.addEventListener('click', done);
    }
  }, 1000);
  root.querySelector('#blank-quit')!.addEventListener('click', () => {
    if (finished) return;
    finished = true;
    release();
    window.clearInterval(timer);
    stopAmbientNoise();
    root.innerHTML = `
      <div class="card">
        <h2 style="margin:0 0 8px">本次已结束</h2>
        <p class="dim" style="margin:0 0 12px">这次练习未完成，也没有记录评分。</p>
        <button id="blank-done" data-back>返回</button>
      </div>`;
    root.querySelector('#blank-done')!.addEventListener('click', done);
  });
}
