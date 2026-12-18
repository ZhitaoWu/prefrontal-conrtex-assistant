import type { LadderMode } from './types';

/** 引导累计前台时间；实战累计自然经过时间，返回前台时可校准系统休眠后的进度。 */
export function createTrainingClock(
  mode: LadderMode,
  wallNow: () => number = Date.now,
  activeNow: () => number = () => performance.now(),
): { elapsedSec(): number; setVisible(visible: boolean): void } {
  const startedAt = wallNow();
  let activeSince = activeNow();
  let accumulatedMs = 0;
  let visible = true;

  return {
    elapsedSec() {
      const elapsed = mode === 'real'
        ? wallNow() - startedAt
        : accumulatedMs + (visible ? activeNow() - activeSince : 0);
      return Math.max(0, elapsed / 1000);
    },
    setVisible(next) {
      if (visible === next) return;
      if (visible) accumulatedMs += Math.max(0, activeNow() - activeSince);
      else activeSince = activeNow();
      visible = next;
    },
  };
}
