export type IconName = 'today' | 'train' | 'trends' | 'mine' | 'brand' | 'focus' | 'brake' | 'moon' | 'note' | 'heart' | 'air' | 'measure' | 'sleep' | 'data' | 'settings' | 'plan';

const paths: Record<IconName, string> = {
  today: '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
  train: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  trends: '<path d="M3 19h18M5 15l4-5 4 3 6-8"/><path d="M15 5h4v4"/>',
  mine: '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3-6 8-6s8 2 8 6"/>',
  brand: '<path d="M5 19v-7M12 16V8M19 13V4" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="19" cy="4" r="2" fill="#e5b47f"/>',
  focus: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M22 12h-3M12 22v-3M2 12h3"/>',
  brake: '<path d="M5 12V8a2 2 0 0 1 4 0v3M9 10V5a2 2 0 0 1 4 0v6M13 10V6a2 2 0 0 1 4 0v6M17 11V9a2 2 0 0 1 4 0v5c0 5-3 7-8 7H9c-2 0-3-1-4-3l-2-4c-1-2 1-3 2-2l3 2"/>',
  moon: '<path d="M20 14A9 9 0 0 1 10 4a9 9 0 1 0 10 10Z"/><path d="M17 3v4M15 5h4"/>',
  note: '<path d="M5 3h10l4 4v14H5Z"/><path d="M14 3v5h5M8 12h8M8 16h6"/>',
  heart: '<path d="M12 20 4 12C-1 6 6 1 12 7c6-6 13-1 8 5Z"/>',
  air: '<path d="M3 9h11c4 0 4-6 0-6-2 0-3 1-3 3M3 13h16c3 0 3-5 0-5M4 17h9c4 0 4 5 0 5-2 0-3-1-3-3"/>',
  measure: '<circle cx="12" cy="12" r="9"/><path d="M6 13h3l2-4 3 7 2-3h2"/>',
  sleep: '<path d="M3 18h18M5 18V8h7a4 4 0 0 1 4 4v6M16 12h3a2 2 0 0 1 2 2v4M3 18V6M3 12h8"/><circle cx="7" cy="10" r="1"/>',
  data: '<path d="M4 5c0-3 16-3 16 0v14c0 3-16 3-16 0Z"/><path d="M4 5c0 3 16 3 16 0M4 12c0 3 16 3 16 0"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  plan: '<path d="M5 4h14v16H5Z"/><path d="M8 9h8M8 13h5M8 17h3"/>',
};

export function icon(name: IconName): string {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths[name] + '</svg>';
}

export function tile(id: string, name: IconName, label: string, detail: string, disabled = false): string {
  return '<button class="action-tile" id="' + id + '"' + (disabled ? ' disabled' : '') + '><span class="action-icon">' + icon(name) + '</span><span class="action-copy"><b>' + label + '</b><small>' + detail + '</small></span></button>';
}
