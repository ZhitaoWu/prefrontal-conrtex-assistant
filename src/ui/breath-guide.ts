// 呼吸引导引擎：驱动音效回调与视觉回调
// 默认节律 4-4-6（专注训练）；助眠节律 4-7-8（睡前模式，批次 4 使用）。
// 训练界面内无其他信息源（PRODUCT-SPEC §3.1 引导模式；总结论 C8：界面纪律）

export type BreathPhase = 'in' | 'hold' | 'out';

export interface BreathPhaseSpec {
  phase: BreathPhase;
  sec: number;
}

/** 默认节律：吸 4 - 屏 4 - 呼 6 */
export const FOCUS_PHASES: BreathPhaseSpec[] = [
  { phase: 'in', sec: 4 },
  { phase: 'hold', sec: 4 },
  { phase: 'out', sec: 6 },
];

/** 助眠节律：吸 4 - 屏 7 - 呼 8（4-7-8 放松呼吸） */
export const SLEEP_PHASES: BreathPhaseSpec[] = [
  { phase: 'in', sec: 4 },
  { phase: 'hold', sec: 7 },
  { phase: 'out', sec: 8 },
];

/** 相位引导文字：随相位淡入淡出展示 */
export const BREATH_PHASE_LABELS: Record<BreathPhase, string> = {
  in: '吸气…',
  hold: '屏住…',
  out: '缓慢呼气…',
};

export interface BreathGuide {
  start(): void;
  stop(): void;
  /** 暂停（如页面隐藏）：时间基准冻结，恢复后 elapsed 与相位连续，不归零 */
  pause(): void;
  resume(): void;
}

export function createBreathGuide(
  onPhase: (phase: BreathPhase, phaseSec: number) => void,
  onTick?: (elapsedSec: number) => void,
  phases: BreathPhaseSpec[] = FOCUS_PHASES,
): BreathGuide {
  let phaseIdx = 0;
  let phaseStart = 0;
  let baseT0 = 0;                    // elapsed 基准（start 时刻，随 pause/resume 平移）
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let started = false;
  let pausedAt = 0;

  const PHASE_MS = phases.map(p => p.sec * 1000);

  function loop(): void {
    if (stopped) return;
    const now = performance.now();
    const dur = PHASE_MS[phaseIdx]!;
    if (now - phaseStart >= dur) {
      phaseStart = now;
      phaseIdx = (phaseIdx + 1) % phases.length;
      onPhase(phases[phaseIdx]!.phase, phases[phaseIdx]!.sec);
    }
    onTick?.(Math.floor((now - baseT0) / 1000));
    if (!stopped) timer = setTimeout(loop, 200);
  }

  return {
    start() {
      started = true;
      stopped = false;
      baseT0 = performance.now();
      phaseStart = baseT0;
      phaseIdx = 0;
      onPhase(phases[0]!.phase, phases[0]!.sec);
      loop();
    },
    stop() {
      stopped = true;
      if (timer != null) clearTimeout(timer);
      timer = null;
    },
    pause() {
      if (!started || stopped) return;
      stopped = true;
      pausedAt = performance.now();
      if (timer != null) clearTimeout(timer);
      timer = null;
    },
    resume() {
      if (!started || !stopped) return;
      // 平移两个时间基准：跳过暂停期间，elapsed 与相位均连续、不归零
      const shift = performance.now() - pausedAt;
      baseT0 += shift;
      phaseStart += shift;
      stopped = false;
      loop();
    },
  };
}
