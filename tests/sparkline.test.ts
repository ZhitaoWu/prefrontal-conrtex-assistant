import { describe, it, expect } from 'vitest';
import { smoothPath, renderSparkline } from '../src/core/sparkline';

describe('smoothPath（Catmull-Rom → 三次贝塞尔平滑）', () => {
  it('生成 M 起点与 C 贝塞尔段', () => {
    const pts = [{ x: 0, y: 10 }, { x: 10, y: 5 }, { x: 20, y: 12 }];
    const d = smoothPath(pts);
    expect(d.startsWith('M')).toBe(true);
    expect(d).toContain('C');
  });

  it('少于 2 点时退化为单点 M', () => {
    expect(smoothPath([{ x: 5, y: 5 }])).toBe('M 5 5');
    expect(smoothPath([])).toBe('');
  });
});

describe('renderSparkline', () => {
  it('包含平滑路径、渐变面积填充与 defs', () => {
    const svg = renderSparkline([3, 5, 4, 8, 7], { gradId: 'g1' });
    expect(svg).toContain('<svg');
    expect(svg).toContain('C');                    // 平滑曲线
    expect(svg).toContain('linearGradient');       // 渐变定义
    expect(svg).toContain('url(#g1)');             // 面积填充引用
    expect(svg).toContain('Z');                    // 面积路径闭合
    expect(svg).toContain('role="img"');
    expect(svg).toContain('width="100%"');
    expect(svg).toContain('viewBox="0 0 300 48"');
  });

  it('空数据返回占位文本；单点也安全渲染', () => {
    expect(renderSparkline([])).toContain('还没有数据');
    const single = renderSparkline([4], { gradId: 'g2' });
    expect(single).toContain('<svg');
  });

  it('全相同值不产生除零（span 兜底）', () => {
    const svg = renderSparkline([5, 5, 5, 5], { gradId: 'g3' });
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('NaN');
    expect(svg).not.toContain('Infinity');
  });

  it('每个实例的渐变 id 可自定义（同页多图不冲突）', () => {
    const a = renderSparkline([1, 2], { gradId: 'ga' });
    const b = renderSparkline([2, 1], { gradId: 'gb' });
    expect(a).toContain('ga');
    expect(b).toContain('gb');
  });

  it('null 断点：无数据日曲线断开，不画成 0（档位 0 / 缺测不是合法值）', () => {
    const svg = renderSparkline([3, null, null, 5, 4], { gradId: 'gn' });
    expect(svg).toContain('<svg');
    expect(svg).not.toContain('NaN');
    // 段 1 = 单点 [3] → 圆点；段 2 = [5,4] → 一条线段；两段间无连线穿过 null 区
    expect((svg.match(/stroke-width="2"/g) ?? []).length).toBe(1);
    expect((svg.match(/<circle /g) ?? []).length).toBe(1);
  });

  it('全 null 与稀疏单点安全渲染', () => {
    expect(renderSparkline([null, null, null])).toContain('还没有数据');
    const single = renderSparkline([null, 4, null], { gradId: 'gs' });
    expect(single).toContain('<svg');
    expect(single).not.toContain('NaN');
  });

  it('固定 0–100 参照下 50 分在中线，使用直线保留真实变化幅度', () => {
    const svg = renderSparkline([0, 50, 100], { min: 0, max: 100 });
    expect(svg).toContain('M 4.0 42.0 L 150.0 24.0 L 296.0 6.0');
    const single = renderSparkline([50], { min: 0, max: 100 });
    expect(single).toContain('cy="24.0"');
    const levels = renderSparkline([1, 7], { min: 1, max: 7 });
    expect(levels).toContain('M 4.0 42.0 L 296.0 6.0');
  });
});
