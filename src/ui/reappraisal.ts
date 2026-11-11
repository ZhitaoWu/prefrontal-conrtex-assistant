import { escapeHtml } from './escape';
// 认知重评微练习（独立会话，与标签日记入口分离——2024-2026 证据：先标签后重评互相干扰）
// 三步引导：事实核查 → 另一种解释 → 48 小时后的视角

export function renderReappraisal(root: HTMLElement, done: () => void): void {
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">重评练习</h2>
      <p class="dim" style="margin:0 0 8px">用一个最近让你不舒服的情境来练。只写一句话就好。</p>
      <textarea id="ra-situation" rows="2" style="width:100%" placeholder="例如：今天刷了三小时视频，什么都没做"></textarea>
      <button id="ra-next" style="margin-top:8px">下一步</button>
      <div style="margin-top:8px"><button class="secondary" id="back">返回</button></div>
    </div>`;

  const situation = root.querySelector<HTMLTextAreaElement>('#ra-situation')!;
  root.querySelector('#ra-next')!.addEventListener('click', () => step2(root, situation.value.trim(), done));
  root.querySelector('#back')!.addEventListener('click', done);
}

function step2(root: HTMLElement, situation: string, done: () => void): void {
  const q = situation.length > 0 ? situation : '那件事';
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">第一步 · 事实核查</h2>
      <p class="dim" style="margin:0 0 8px">"${escapeHtml(q)}"——这里面，哪些是<b>事实</b>，哪些是<b>解读</b>？</p>
      <textarea id="ra-facts" rows="3" style="width:100%" placeholder="事实：……&#10;解读：……"></textarea>
      <button id="ra-next" style="margin-top:8px">下一步</button>
    </div>`;
  root.querySelector('#ra-next')!.addEventListener('click', () => step3(root, q, done));
}

function step3(root: HTMLElement, situation: string, done: () => void): void {
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">第二步 · 另一种解释</h2>
      <p class="dim" style="margin:0 0 8px">如果是你最好的朋友遇到"${escapeHtml(situation)}"，你会怎么向他解释这件事？</p>
      <textarea id="ra-alt" rows="3" style="width:100%" placeholder="我可能会对朋友说……"></textarea>
      <button id="ra-next" style="margin-top:8px">下一步</button>
    </div>`;
  root.querySelector('#ra-next')!.addEventListener('click', () => step4(root, situation, done));
}

function step4(root: HTMLElement, situation: string, done: () => void): void {
  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 8px">第三步 · 48 小时后</h2>
      <p class="dim" style="margin:0 0 8px">想象 48 小时后再看"${escapeHtml(situation)}"，它还会一样重吗？那时你更在意什么？</p>
      <textarea id="ra-future" rows="3" style="width:100%" placeholder="48 小时后我大概会觉得……"></textarea>
      <button id="ra-done" style="margin-top:8px">完成</button>
    </div>`;
  root.querySelector('#ra-done')!.addEventListener('click', () => {
    // 收尾自评：换镜头后的即时体验（体验元素，不落库——过程指标是完成本身）
    root.innerHTML = `
      <div class="card closing">
        <p>重评不是骗自己"没事"，而是把解释的镜头换一个角度。</p>
        <p class="dim" style="margin:12px 0 6px">换过镜头之后，那件事的紧绷感松了一些吗？</p>
        <div class="rating-row">
          <button class="secondary" id="ra-f1">松了不少</button>
          <button class="secondary" id="ra-f2">有一点</button>
          <button class="secondary" id="ra-f3">还没有</button>
        </div>
        <p class="dim" id="ra-finish-note" style="margin:12px 0 0"></p>
        <button id="ra-finish" style="display:none">好的</button>
      </div>`;
    const responses: Record<string, string> = {
      ra_f1: '很好——把这次记在心里：解释是可以换的。',
      ra_f2: '一点也是进展。镜头多换几次会越来越顺手。',
      ra_f3: '没关系。重评是一项技能，练几次才顺手是正常的。',
    };
    for (const id of ['ra-f1', 'ra-f2', 'ra-f3']) {
      root.querySelector(`#${id}`)!.addEventListener('click', () => {
        root.querySelector<HTMLElement>('#ra-finish-note')!.textContent =
          responses[id.replace('-', '_')]!;
        (root.querySelector('#ra-finish') as HTMLElement).style.display = 'inline-block';
      });
    }
    root.querySelector('#ra-finish')!.addEventListener('click', done);
  });
}
