// Task 14：全量文案红线扫描（PRODUCT-SPEC §3.8 / 总结论 C9）
// 扫描 src/（banned.ts 除外，它定义词表本身）与 index.html 的全部文本，
// 任何禁用短语出现即失败——防止夸大宣称悄悄溜进界面。
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkText } from '../src/core/banned';

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (/\.(ts|css|html)$/.test(name)) out.push(p);
  }
  return out;
}

describe('全量文案红线扫描', () => {
  it('src 与 index.html 无任何禁用短语', () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), '..');
    const files = [
      ...walk(join(root, 'src')).filter(f => !f.endsWith('banned.ts')),
      join(root, 'index.html'),
    ];
    const violations: string[] = [];
    for (const f of files) {
      const hits = checkText(readFileSync(f, 'utf-8'));
      for (const h of hits) violations.push(`${f}: "${h}"`);
    }
    expect(violations).toEqual([]);
  });
});
