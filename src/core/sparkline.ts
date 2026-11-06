// Sparkline 渲染（纯字符串生成，无 DOM 依赖，可单测）
// 静谧自然系视觉：Catmull-Rom 平滑曲线 + 渐变面积填充（批次 2 美化）。

export interface SparklinePoint {
  x: number;
  y: number;
}

export interface SparklineOptions {
  width?: number;
  height?: number;
  label?: string;
  /** 渐变 id：同页多图必须各不相同 */
  gradId?: string;
}

/**
 * Catmull-Rom 样条转三次贝塞尔，生成平滑 "M... C... C..." 路径。
 * 端点做镜像外推（标准张力处理），少于 2 点退化为单点 M。
 */
export function smoothPath(points: SparklinePoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0]!.x} ${points[0]!.y}`;

  const d: string[] = [`M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(i + 2, points.length - 1)]!;

    // Catmull-Rom → Bezier 控制点（张力 1/6）
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;

    d.push(
      `C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    );
  }
  return d.join(' ');
}

/** 渲染带渐变面积填充的平滑 sparkline；空数据显示占位文本 */
export function renderSparkline(values: number[], opts: SparklineOptions = {}): string {
  const width = opts.width ?? 300;
  const height = opts.height ?? 48;
  const gradId = opts.gradId ?? 'spark';
  const label = opts.label ?? '趋势';

  if (values.length === 0) return `<span class="dim">还没有数据</span>`;

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const n = values.length;
  const stepX = n > 1 ? (width - 8) / (n - 1) : 0;

  const pts: SparklinePoint[] = values.map((v, i) => ({
    x: 4 + i * stepX,
    y: height - 6 - ((v - min) / span) * (height - 12),
  }));

  const line = smoothPath(pts);
  const baseline = (height - 2).toFixed(1);
  const area = `${line} L ${pts[pts.length - 1]!.x.toFixed(1)} ${baseline} L ${pts[0]!.x.toFixed(1)} ${baseline} Z`;

  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.30"/>
        <stop offset="100%" stop-color="var(--primary)" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    <path d="${area}" fill="url(#${gradId})" stroke="none"/>
    <path d="${line}" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}
