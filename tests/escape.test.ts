import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../src/ui/escape';

describe('escapeHtml', () => {
  it('转义全部五个危险字符', () => {
    expect(escapeHtml('<img src=x onerror=alert(1)>')).toBe('&lt;img src=x onerror=alert(1)&gt;');
    expect(escapeHtml('" onfocus="alert(1)')).toBe('&quot; onfocus=&quot;alert(1)');
    expect(escapeHtml("it's & <b>")).toBe('it&#39;s &amp; &lt;b&gt;');
  });
  it('普通中文与数字原样通过', () => {
    expect(escapeHtml('把调研报告初稿写完')).toBe('把调研报告初稿写完');
    expect(escapeHtml('23:00')).toBe('23:00');
    expect(escapeHtml('')).toBe('');
  });
});
