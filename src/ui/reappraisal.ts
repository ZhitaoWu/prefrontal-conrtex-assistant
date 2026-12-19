import { escapeHtml } from './escape';
import { heading } from './practice';

// Keep answers in the current exercise only, including when stepping back.
export function renderReappraisal(root: HTMLElement, done: () => void): void {
  const steps = [
    ['situation', '发生了什么？', '写下一件最近让你不舒服的事。', '比如，刷了很久视频，没读完书'],
    ['facts', '把事实和想法分开', '哪些是发生的事，哪些是你的解读？', '事实：……&#10;我的想法：……'],
    ['alt', '如果是朋友遇到了呢？', '你会怎样跟朋友解释这件事？', '我可能会说……'],
    ['future', '两天后再看', '到那时，你最在意的会是什么？', '两天后，我可能会觉得……'],
  ] as const;
  const answers: string[] = [];
  function show(index: number): void {
    const [id, title, prompt, example] = steps[index]!;
    const last = index === steps.length - 1;
    root.innerHTML = `
      <section class="card practice">
        ${heading('heart', '换个角度想', (index + 1) + ' / ' + steps.length)}
        <progress max="4" value="${index + 1}"></progress>
        ${index && answers[0]?.trim() ? `<blockquote>${escapeHtml(answers[0])}</blockquote>` : ''}
        <h3><label for="ra-${id}">${title}</label></h3>
        <p class="dim">${prompt}</p>
        <textarea rows="4" id="ra-${id}" placeholder="${example}"></textarea>
        <small class="dim">可以只在心里想。退出后不保留文字。</small>
        <div class="actions">
          <button class="secondary" id="back" data-back>${index ? '上一步' : '返回'}</button>
          <button id="${last ? 'ra-done' : 'ra-next'}">${last ? '完成' : '下一步'}</button>
        </div>
      </section>`;
    window.scrollTo(0, 0);
    const input = root.querySelector('textarea')!;
    input.value = answers[index] ?? '';
    input.oninput = () => { answers[index] = input.value; };
    root.querySelector('#back')!.addEventListener('click', () => index ? show(index - 1) : done());
    root.querySelector('#ra-next, #ra-done')!.addEventListener('click', () => last ? reflect() : show(index + 1));
  }
  function reflect(): void {
    root.innerHTML = `<section class="card practice">
      ${heading('heart', '现在感觉怎么样？')}
      <p>那件事带来的紧绷感，有变化吗？</p>
      <div class="choices">${['松了不少', '有一点', '还没有'].map((label, i) => `<button id="ra-f${i+1}" class="secondary" aria-pressed="false">${label}</button>`).join('')}</div>
      <p class="dim" id="ra-finish-note" role="status"></p>
      <div class="actions"><button class="secondary" id="back" data-back>上一步</button><button id="ra-finish">结束</button></div>
    </section>`;
    const feedback = ['记住刚才对自己有帮助的那句话。', '先停在这里，给自己一点时间。', '不必急着改变感受，先休息一下。'];
    const buttons = root.querySelectorAll<HTMLButtonElement>('.choices button');
    buttons.forEach((btn, i) => btn.onclick = () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(btn === item)));
      root.querySelector('#ra-finish-note')!.textContent = feedback[i]!;
    });
    root.querySelector('#back')!.addEventListener('click', () => show(steps.length-1));
    root.querySelector('#ra-finish')!.addEventListener('click', done);
  }
  show(0);
}
