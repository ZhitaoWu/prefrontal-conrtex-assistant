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
}

export function createBreathGuide(
  onPhase: (phase: BreathPhase, phaseSec: number) => void,
  onTick?: (elapsedSec: number) => void,
  phases: BreathPhaseSpec[] = FOCUS_PHASES,
): BreathGuide {
  let phaseIdx = 0;
  let phaseStart = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const PHASE_MS = phases.map(p => p.sec * 1000);

  function loop(t0: number): void {
    if (stopped) return;
    const now = performance.now();
    const dur = PHASE_MS[phaseIdx]!;
    if (now - phaseStart >= dur) {
      phaseStart = now;
      phaseIdx = (phaseIdx + 1) % phases.length;
      onPhase(phases[phaseIdx]!.phase, phases[phaseIdx]!.sec);
    }
    onTick?.(Math.floor((now - t0) / 1000));
    timer = setTimeout(() => loop(t0), 200);
  }

  return {
    start() {
      stopped = false;
      const t0 = performance.now();
      phaseStart = t0;
      phaseIdx = 0;
      onPhase(phases[0]!.phase, phases[0]!.sec);
      loop(t0);
    },
    stop() {
      stopped = true;
      if (timer != null) clearTimeout(timer);
      timer = null;
    },
  };
}
