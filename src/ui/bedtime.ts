// 睡前场景模式（PRODUCT-SPEC 迭代批次 4；总结论 C10：睡前是 84.8% 人群的刚需锚点）
// 三件事：递进式入睡建议（提前 10 分钟，渐进而非一步到位）→ 明日一事（清空大脑）→ 4-7-8 助眠呼吸。
import { bedtimeAdvice, isEveningNow } from '../core/bedtime';
import { nightKey } from '../core/dates';
import { createBreathGuide, BREATH_PHASE_LABELS, SLEEP_PHASES } from './breath-guide';
import { getState, commit } from './store-binding';
import { breathCue, ensureCtx } from '../audio';
import { escapeHtml } from './escape';
import type { BedtimeLog } from '../core/types';

export function renderBedtime(root: HTMLElement, done: () => void): void {
  const s = getState();
  const now = new Date();
  const advice = bedtimeAdvice(s.bedtimeLogs, now);
  const tonight = s.bedtimeLogs.find(l => l.date === nightKey(now));

  const basisText = advice.basis === 'progressive'
    ? '比昨晚提前 10 分钟，渐进可持续'
    : advice.basis === 'floored'
      ? '不早于 21:30——过度提前反而容易失败'
      : '从今晚开始，建立你的熄灯节奏';

  root.innerHTML = `
    <div class="card bedtime-card">
      <b>🌙 睡前模式</b>
      <p style="margin:8px 0 4px; font-size:22px; font-weight:600">今晚建议 <span id="bt-advice-time" style="color:#9fc2e2">${advice.adviceHM}</span> 放下手机</p>
      <p class="dim" id="bt-advice-basis" style="margin:0 0 4px">${basisText}</p>
    </div>

    <div class="card">
      <b>记录昨晚</b>
      <p class="dim" style="margin:6px 0 8px">昨晚实际几点熄灯？记录它，建议才会跟着你走。</p>
      <div style="display:flex; gap:8px; align-items:center">
        <select id="bt-lights">
          <option value="">昨晚熄灯时间…</option>
          ${lightsOptions()}
        </select>
        <span class="dim" id="bt-lights-saved"></span>
      </div>
    </div>

    <div class="card">
      <b>明日一事</b>
      <p class="dim" style="margin:6px 0 8px">把明天最重要的一件事写在这里，然后把它从脑子里放出去——睡前反刍是入睡的头号敌人。</p>
      <input id="bt-onething" placeholder="明天，我最重要的一件事是……" style="width:100%" value="${escapeHtml(tonight?.oneThing ?? '')}"/>
      <button class="secondary" id="bt-save" style="margin-top:8px">写好了，放下</button>
    </div>

    <div class="card">
      <b>4-7-8 助眠呼吸</b>
      <p class="dim" style="margin:6px 0 8px">吸 4 秒、屏 7 秒、缓呼 8 秒。几轮之后身体通常会放松下来，困意更容易到来。</p>
      <div>
        ${[3, 5, 10].map(m => `<button class="mode-btn bt-breath" data-m="${m}">${m} 分钟</button>`).join('')}
      </div>
    </div>

    <div style="text-align:center"><button class="secondary" id="bt-done">返回</button></div>
  `;

  // 昨晚熄灯记录
  const lightsSel = root.querySelector<HTMLSelectElement>('#bt-lights')!;
  const yesterdayKey = nightKey(now, -1);   // 昨晚（夜归属语义，DST 安全）
  const yLog = s.bedtimeLogs.find(l => l.date === yesterdayKey);
  if (yLog?.actualLightsOut != null) {
    lightsSel.value = yLog.actualLightsOut;
    root.querySelector<HTMLElement>('#bt-lights-saved')!.textContent = '已记录';
  }
  lightsSel.addEventListener('change', () => {
    if (lightsSel.value === '') return;
    commit(st => {
      const logs = [...st.bedtimeLogs];
      const idx = logs.findIndex(l => l.date === yesterdayKey);
      const entry: BedtimeLog = idx >= 0
        ? { ...logs[idx]!, actualLightsOut: lightsSel.value }
        : { date: yesterdayKey, actualLightsOut: lightsSel.value };
      if (idx >= 0) logs[idx] = entry; else logs.push(entry);
      return { ...st, bedtimeLogs: logs };
    });
    const nextAdvice = bedtimeAdvice(getState().bedtimeLogs, now);
    const nextBasis = nextAdvice.basis === 'progressive'
      ? '比昨晚提前 10 分钟，渐进可持续'
      : nextAdvice.basis === 'floored'
        ? '不早于 21:30——过度提前反而容易失败'
        : '从今晚开始，建立你的熄灯节奏';
    root.querySelector<HTMLElement>('#bt-advice-time')!.textContent = nextAdvice.adviceHM;
    root.querySelector<HTMLElement>('#bt-advice-basis')!.textContent = nextBasis;
    root.querySelector<HTMLElement>('#bt-lights-saved')!.textContent = '已记录';
  });

  // 明日一事
  root.querySelector('#bt-save')!.addEventListener('click', () => {
    const text = (root.querySelector('#bt-onething') as HTMLInputElement).value.trim();
    commit(st => {
      const key = nightKey(new Date());   // 同一夜统一键
      const logs = [...st.bedtimeLogs];
      const idx = logs.findIndex(l => l.date === key);
      const entry: BedtimeLog = idx >= 0 ? { ...logs[idx]!, oneThing: text || undefined } : { date: key, oneThing: text || undefined };
      if (idx >= 0) logs[idx] = entry; else logs.push(entry);
      return { ...st, bedtimeLogs: logs };
    });
    const btn = root.querySelector<HTMLElement>('#bt-save')!;
    btn.textContent = '已放下 ✓';
    window.setTimeout(() => { btn.textContent = '写好了，放下'; }, 1600);
  });

  // 助眠呼吸
  root.querySelectorAll<HTMLButtonElement>('.bt-breath').forEach(btn => {
    btn.addEventListener('click', () => startBreath(root, Number(btn.dataset.m), done));
  });

  root.querySelector('#bt-done')!.addEventListener('click', done);
}

function lightsOptions(): string {
  const out: string[] = [];
  // 21:00 → 次日 01:30，半小时粒度
  for (let m = 21 * 60; m <= 24 * 60 + 90; m += 30) {
    const wrapped = m % 1440;
    const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
    const mm = String(wrapped % 60).padStart(2, '0');
    out.push(`<option value="${h}:${mm}">${h}:${mm}${m >= 1440 ? '（凌晨）' : ''}</option>`);
  }
  return out.join('');
}

function startBreath(root: HTMLElement, minutes: number, done: () => void): void {
  ensureCtx();
  const totalSec = minutes * 60;
  const startedAt = Date.now();
  let finished = false;

  root.innerHTML = `
    <div class="train-fullscreen">
      <div class="breath-circle" id="bt-circle"></div>
      <div class="phase-label" id="bt-phase"></div>
      <div class="train-timer" id="bt-timer">${minutes}:00</div>
      <p class="dim">灯光调暗，躺着也可以做。</p>
      <button class="secondary" id="bt-quit">结束本次</button>
    </div>`;

  const circle = root.querySelector<HTMLElement>('#bt-circle')!;
  const timerEl = root.querySelector<HTMLElement>('#bt-timer')!;
  const phaseLabel = root.querySelector<HTMLElement>('#bt-phase')!;

  const guide = createBreathGuide(
    (phase, phaseSec) => {
      breathCue(phase);
      circle.style.transition = `transform ${phaseSec}s ease-in-out`;
      circle.style.transform = phase === 'in' ? 'scale(1.5)' : phase === 'hold' ? 'scale(1.5)' : 'scale(0.9)';
      phaseLabel.textContent = BREATH_PHASE_LABELS[phase];
      phaseLabel.style.animationDuration = `${phaseSec}s`;
      phaseLabel.classList.remove('phase-fade');
      void phaseLabel.offsetWidth;
      phaseLabel.classList.add('phase-fade');
    },
    (elapsed) => {
      const remain = totalSec - elapsed;
      const m = Math.floor(Math.max(remain, 0) / 60);
      const sec = String(Math.max(remain, 0) % 60).padStart(2, '0');
      timerEl.textContent = `${m}:${sec}`;
      if (remain <= 0) finish();
    },
    SLEEP_PHASES, // 4-7-8 助眠节律
  );
  guide.start();

  root.querySelector('#bt-quit')!.addEventListener('click', () => finish());

  function finish(): void {
    if (finished) return;
    finished = true;
    guide.stop();
    const winddownMin = Math.max(1, Math.round((Date.now() - startedAt) / 60_000));
    commit(st => {
      const key = nightKey(new Date());   // 同一夜统一键
      const logs = [...st.bedtimeLogs];
      const idx = logs.findIndex(l => l.date === key);
      const entry: BedtimeLog = idx >= 0 ? { ...logs[idx]!, winddownMin } : { date: key, winddownMin };
      if (idx >= 0) logs[idx] = entry; else logs.push(entry);
      return { ...st, bedtimeLogs: logs };
    });
    root.innerHTML = `
      <div class="card closing">
        <p style="font-size:20px; margin:8px 0">呼吸结束。手机放到床够不着的地方吧——这是今晚最重要的一步。</p>
        <p class="dim" style="margin:0 0 12px">已记录 ${winddownMin} 分钟助眠练习。晚安。</p>
        <button id="bt-finish">晚安</button>
      </div>`;
    root.querySelector('#bt-finish')!.addEventListener('click', done);
  }
}

/** 今日页是否展示睡前模式卡片（21:00-次日 5:00） */
export function showBedtimeCardNow(): boolean {
  return isEveningNow(new Date());
}
