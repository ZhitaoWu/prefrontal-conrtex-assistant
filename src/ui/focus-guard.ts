// 系统固定由 Android 弹窗确认；没有原生桥时只启用离屏暂停。
const controls = (window as Window & { FocusControls?: {
  active(value: boolean): void; pinned(): boolean; requestPin(): void;
} }).FocusControls;

export const pinButton = controls ? `
  <button id="pin-app" class="secondary">固定应用</button>
  <small id="pin-status" class="dim" role="status">固定后，需先解除才能切换应用</small>` : '';

export function guardFocus(root: HTMLElement, pause: () => void): () => void {
  const pin = root.querySelector<HTMLButtonElement>('#pin-app');
  const status = root.querySelector<HTMLElement>('#pin-status');
  let requested = false;
  let timer: number | undefined;
  function syncPin(): void {
    if (!pin || !status || !controls) return;
    pin.disabled = controls.pinned();
    pin.textContent = pin.disabled ? '已固定' : '固定应用';
    status.textContent = pin.disabled ? '请按系统提示解除固定' : requested
      ? '未固定？请检查系统安全设置中的应用固定' : '固定后，需先解除才能切换应用';
  }
  pin?.addEventListener('click', () => {
    requested = true;
    controls?.requestPin();
    window.clearTimeout(timer);
    timer = window.setTimeout(syncPin, 1200);
  });
  controls?.active(true);
  syncPin();
  const onVis = (): void => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('pagehide', pause);
  window.addEventListener('focusladder:pause', pause);
  window.addEventListener('focusladder:resume', syncPin);
  window.addEventListener('focus', syncPin);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('pagehide', pause);
    window.removeEventListener('focusladder:pause', pause);
    window.removeEventListener('focusladder:resume', syncPin);
    window.removeEventListener('focus', syncPin);
    controls?.active(false);
  };
}
