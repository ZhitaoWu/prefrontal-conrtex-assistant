/** 两种模式都只累计应用前台时间，离开应用不会把别的活动算作专注。 */
export function createTrainingClock(
  activeNow: () => number = () => performance.now(),
): { elapsedSec(): number; setVisible(visible: boolean): void } {
  let activeSince = activeNow();
  let accumulatedMs = 0;
  let visible = true;

  return {
    elapsedSec() {
      const elapsed = accumulatedMs + (visible ? activeNow() - activeSince : 0);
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
