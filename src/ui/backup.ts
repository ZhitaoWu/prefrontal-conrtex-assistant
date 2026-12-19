import { dayKey } from '../core/dates';
declare global {
  interface Window {
    FocusLadderFiles?: { saveJson: (name: string, contents: string) => void };
  }
}

export function downloadBackup(contents: string, original = false): void {
  const date = dayKey(Date.now());
  const name = `focusladder-${original ? 'original-' : ''}backup-${date}.json`;
  if (window.FocusLadderFiles) {
    window.FocusLadderFiles.saveJson(name, contents);
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 0);
}
