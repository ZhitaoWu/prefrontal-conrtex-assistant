// HTML 转义：所有用户输入进模板插值前必须经过（含属性插值）
const ESC_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(v: string): string {
  return v.replace(/[&<>"']/g, ch => ESC_MAP[ch]!);
}
