// 训练 tab：专注阶梯 + 冲动刹车 + 睡前模式入口（PRODUCT-SPEC §2 训练层）
import { renderLadder } from './ladder';
import { renderGoNoGo } from './gonogo';
import { renderBedtime } from './bedtime';
import { getState } from './store-binding';
import { LADDER_LEVELS } from '../core/ladder';

export function renderTrain(root: HTMLElement): void {
  const s = getState();
  const gonogoCount = s.gonogo.length;

  root.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 4px">专注阶梯 <span class="dim">· 主线</span></h2>
      <p class="dim" style="margin:0 0 10px">冥想式呼吸锚定或真实学习任务，从 ${LADDER_LEVELS[s.profile.ladderLevel - 1]} 分钟的当前档开始，
      完成次数够了就解锁下一档。走神了拉回来——这个动作本身就是训练。</p>
      <button class="mode-btn" id="go-ladder">进入专注阶梯</button>
    </div>
    <div class="card">
      <h2 style="margin:0 0 4px">冲动刹车 <span class="dim">· 冲动管理练习</span></h2>
      <p class="dim" style="margin:0 0 10px">看到自己的成瘾线索，练习"停住"。每次不超过 10 分钟。${gonogoCount > 0 ? `已练 ${gonogoCount} 次。` : ''}</p>
      <button class="mode-btn" id="go-gonogo">开始冲动刹车</button>
    </div>
    <div class="card bedtime-card">
      <h2 style="margin:0 0 4px">睡前模式 <span class="dim" style="color:rgba(214,228,240,0.7)">· 助眠与放下手机</span></h2>
      <p class="dim" style="margin:0 0 10px; color:rgba(214,228,240,0.72)">递进式熄灯建议 + 明日一事 + 4-7-8 助眠呼吸。睡前是一天里最容易刷停不下来的时段。</p>
      <button class="mode-btn" id="go-bedtime">进入睡前模式</button>
    </div>`;

  const main = root;
  const backToTrainHome = (): void => {
    main.innerHTML = '';
    renderTrain(main);
  };
  root.querySelector('#go-ladder')!.addEventListener('click', () => {
    main.innerHTML = '';
    renderLadder(main, backToTrainHome);
  });
  root.querySelector('#go-gonogo')!.addEventListener('click', () => {
    main.innerHTML = '';
    renderGoNoGo(main, backToTrainHome);
  });
  root.querySelector('#go-bedtime')!.addEventListener('click', () => {
    main.innerHTML = '';
    renderBedtime(main, backToTrainHome);
  });
}
