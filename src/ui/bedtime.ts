import { heading } from './practice';
import { guardFocus } from './focus-guard';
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

  function basisText(basis: typeof advice.basis): string {
    if (basis === 'floored') return '今晚按 21:30 安排就好';
    if (basis === 'default') return '记下昨晚的时间，调整今晚的建议';
    const yesterday = getState().bedtimeLogs.some(l => l.date === nightKey(now, -1) && l.actualLightsOut);
    return yesterday ? '比昨晚提前 10 分钟' : '比前晚提前 10 分钟';
  }
  root.innerHTML = `
    <section class="card bedtime-card">
      ${heading('moon', '睡前模式')}
      <p>今晚建议 <strong id="bt-advice-time">${advice.adviceHM}</strong> 放下手机</p>
      <div class="dim" id="bt-advice-basis">${basisText(advice.basis)}</div>
    </section>
    <section class="card bedtime-actions">
      <label for="bt-lights">昨晚熄灯</label>
      <div class="sleep-select">
        <select id="bt-lights">
          <option value="">昨晚熄灯时间…</option>
          ${lightsOptions()}
        </select>
        <span class="dim" id="bt-lights-saved"></span>
      </div>
      <label for="bt-onething">明日一事</label>
      <input id="bt-onething" placeholder="明早想先做什么？" value="${escapeHtml(tonight?.oneThing ?? '')}"/>
      <button class="secondary" id="bt-save">写好了，放下</button>
    </section>
    <div class="card">
      <b>睡前呼吸</b>
      <p class="dim">吸气 4 秒 · 屏息 7 秒 · 呼气 8 秒</p>
      <div class="choices">
        ${[3, 5, 10].map(m => `<button class="mode-btn bt-breath" data-m="${m}">${m} 分钟</button>`).join('')}
      </div>
    </div>

    <div style="text-align:center"><button class="secondary" id="bt-done" data-back>返回</button></div>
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
    const nextBasis = basisText(nextAdvice.basis);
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
  let activeSeconds = 0;
  let finished = false;

  root.innerHTML = `
    <div class="train-fullscreen">
      <div class="breath-circle" id="bt-circle"></div>
      <div class="phase-label" id="bt-phase"></div>
      <div class="train-timer" id="bt-timer">${minutes}:00</div>
      <p class="dim">灯光调暗，躺着也可以做。</p>
      <button id="bt-resume" hidden>继续呼吸</button>
      <button class="secondary" id="bt-quit" data-back>结束本次</button>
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
      phaseLabel.classList.remove('phase-fade');
      void phaseLabel.offsetWidth;
      phaseLabel.classList.add('phase-fade');
    },
    (elapsed) => {
      activeSeconds = Math.min(totalSec, elapsed);
      const remain = totalSec - elapsed;
      const m = Math.floor(Math.max(remain, 0) / 60);
      const sec = String(Math.max(remain, 0) % 60).padStart(2, '0');
      timerEl.textContent = `${m}:${sec}`;
      if (remain <= 0) finish();
    },
    SLEEP_PHASES, // 4-7-8 助眠节律
  );
  const resume = root.querySelector<HTMLButtonElement>('#bt-resume')!;
  const release = guardFocus(root, () => {
    guide.pause();
    resume.hidden = false;
    phaseLabel.hidden = true;
  });
  resume.onclick = () => {
    resume.hidden = true;
    phaseLabel.hidden = false;
    guide.resume();
  };
  guide.start();

  root.querySelector('#bt-quit')!.addEventListener('click', () => finish());

  function finish(): void {
    if (finished) return;
    finished = true;
    guide.stop();
    release();
    const winddownMin = Math.floor(activeSeconds / 60);
    if (winddownMin > 0) commit(st => {
      const key = nightKey(new Date());   // 同一夜统一键
      const logs = [...st.bedtimeLogs];
      const idx = logs.findIndex(l => l.date === key);
      const entry: BedtimeLog = idx >= 0 ? { ...logs[idx]!, winddownMin } : { date: key, winddownMin };
      if (idx >= 0) logs[idx] = entry; else logs.push(entry);
      return { ...st, bedtimeLogs: logs };
    });
    root.innerHTML = `
      <div class="card closing">
        <p style="font-size:20px; margin:8px 0">手机放到床够不着的地方吧。</p>
        <p class="dim" style="margin:0 0 12px">${winddownMin ? '已记录 ' + winddownMin + ' 分钟助眠练习。' : '本次不足 1 分钟，未计入记录。'}</p>
        <button id="bt-finish">晚安</button>
      </div>`;
    root.querySelector('#bt-finish')!.addEventListener('click', done);
  }
}

/** 今日页是否展示睡前模式卡片（21:00-次日 5:00） */
export function showBedtimeCardNow(): boolean {
  return isEveningNow(new Date());
}
