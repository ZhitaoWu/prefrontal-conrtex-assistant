// Sparkline 渲染（纯字符串生成，无 DOM 依赖，可单测）
// 静谧自然系视觉：Catmull-Rom 平滑曲线 + 渐变面积填充。
// 支持 null 断点：无数据日断开（避免把"休息日"画成 0 档/0 分的假凹陷）。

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
  /** 固定数值参照；指定范围时用直线连接，避免平滑曲线超出真实值。 */
  min?: number;
  max?: number;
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

/** 渲染带渐变面积填充的平滑 sparkline；null = 断点（该日无数据，曲线断开）；全空显示占位文本 */
export function renderSparkline(values: (number | null)[], opts: SparklineOptions = {}): string {
  const width = opts.width ?? 300;
  const height = opts.height ?? 48;
  const gradId = opts.gradId ?? 'spark';
  const label = opts.label ?? '趋势';

  const hasData = values.some(v => v != null);
  if (!hasData) return `<span class="dim">还没有数据</span>`;

  const numeric = values.filter((v): v is number => v != null);
  const max = opts.max ?? Math.max(...numeric, 1);
  const min = opts.min ?? Math.min(...numeric, 0);
  const span = max - min || 1;
  const n = values.length;
  const stepX = n > 1 ? (width - 8) / (n - 1) : 0;

  const xy = (v: number, i: number): SparklinePoint => ({
    x: 4 + i * stepX,
    y: height - 6 - ((v - min) / span) * (height - 12),
  });

  // 按 null 分段；每段独立 line + area
  const baseline = (height - 2).toFixed(1);
  const segs: SparklinePoint[][] = [];
  let cur: SparklinePoint[] = [];
  values.forEach((v, i) => {
    if (v == null) {
      if (cur.length > 0) segs.push(cur);
      cur = [];
    } else {
      cur.push(xy(v, i));
    }
  });
  if (cur.length > 0) segs.push(cur);

  const parts = segs
    .filter(seg => seg.length > 0)
    .map(seg => {
      const line = opts.min != null || opts.max != null
        ? seg.map((point, i) => `${i === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ')
        : smoothPath(seg);
      const first = seg[0]!;
      const last = seg[seg.length - 1]!;
      if (seg.length === 1) {
        // 单点段：渲染为可见圆点（M 路径无可见描边）
        return `<circle cx="${first.x.toFixed(1)}" cy="${first.y.toFixed(1)}" r="2.5" fill="var(--primary)" fill-opacity="0.6"/>`;
      }
      const area = `${line} L ${last.x.toFixed(1)} ${baseline} L ${first.x.toFixed(1)} ${baseline} Z`;
      return [
        `<path d="${area}" fill="url(#${gradId})" stroke="none"/>`,
        `<path d="${line}" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
      ].join('');
    })
    .join('');

  return `<svg width="100%" height="auto" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}">
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.30"/>
        <stop offset="100%" stop-color="var(--primary)" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    ${parts}
  </svg>`;
}
