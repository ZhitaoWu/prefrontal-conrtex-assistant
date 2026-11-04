// 呼吸引导引擎：4-4-6 秒节律（吸-悬-呼），驱动音效回调与视觉回调
// 训练界面内无其他信息源（PRODUCT-SPEC §3.1 引导模式；总结论 C8：界面纪律）

export type BreathPhase = 'in' | 'hold' | 'out';

const PHASES: { phase: BreathPhase; sec: number }[] = [
  { phase: 'in', sec: 4 },
  { phase: 'hold', sec: 4 },
  { phase: 'out', sec: 6 },
];

export interface BreathGuide {
  start(): void;
  stop(): void;
}

export function createBreathGuide(
  onPhase: (phase: BreathPhase, phaseSec: number) => void,
  onTick?: (elapsedSec: number) => void,
): BreathGuide {
  let phaseIdx = 0;
  let phaseStart = 0;
  let elapsed = 0;
  let timer: number | null = null;

  const PHASE_MS = PHASES.map(p => p.sec * 1000);

  function loop(): void {
    const now = performance.now();
    const dur = PHASE_MS[phaseIdx]!;
    if (now - phaseStart >= dur) {
      phaseStart = now;
      phaseIdx = (phaseIdx + 1) % PHASES.length;
      onPhase(PHASES[phaseIdx]!.phase, PHASES[phaseIdx]!.sec);
    }
    elapsed = Math.floor((now - t0) / 1000);
    onTick?.(elapsed);
    timer = window.setTimeout(loop, 200);
  }

  let t0 = 0;

  return {
    start() {
      t0 = performance.now();
      phaseStart = t0;
      phaseIdx = 0;
      onPhase(PHASES[0]!.phase, PHASES[0]!.sec);
      loop();
    },
    stop() {
      if (timer != null) window.clearTimeout(timer);
      timer = null;
    },
  };
}
