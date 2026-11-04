// 趋势页：真实世界指标为主证 + 每日 SART 入口（PRODUCT-SPEC §3.6）
import { dailyCounts, lapseRestartRate, rolling7Completion } from '../core/stats';
import { granularityThisWeek } from '../core/emotions';
import { getState } from './store-binding';
import { renderSart, sartDoneToday } from './sart';
import { showTab } from './app';

/** 极简 SVG sparkline（无依赖，自绘） */
export function sparkline(values: number[], width = 300, height = 48): string {
  if (values.length === 0) return `<span class="dim">还没有数据</span>`;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * (width - 4) + 2;
      const y = height - 4 - ((v - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
    <polyline points="${pts}" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linejoin="round"/>
  </svg>`;
}

function dayIndexOf(ts: number, now: Date, days: number): number {
  const counts = dailyCounts([{ ts }], now, days);
  const idx = counts.findIndex(c => c === 1);
  return idx;
}

export function renderTrends(root: HTMLElement): void {
  const s = getState();
  const now = new Date();
  const DAYS = 14;

  // 每日 SART 分（当天最后一次）
  const sartByDay: (number | null)[] = Array(DAYS).fill(null);
  for (const r of s.sart) {
    const idx = dayIndexOf(r.date, now, DAYS);
    if (idx >= 0) sartByDay[idx] = r.score;
  }
  const baseline = s.profile.baseline?.sart.score;

  // 每日阶梯档位（当日最高 completed 档）
  const levelByDay: (number | null)[] = Array(DAYS).fill(null);
  for (const x of s.ladderSessions) {
    if (x.status !== 'completed') continue;
    const idx = dayIndexOf(x.startedAt, now, DAYS);
    if (idx >= 0) levelByDay[idx] = Math.max(levelByDay[idx] ?? 0, x.level);
  }

  const lapseCounts = dailyCounts(s.lapses.map(l => ({ ts: l.ts })), now, DAYS);
  const sessionCounts = dailyCounts(
    s.ladderSessions.filter(x => x.status === 'completed').map(x => ({ ts: x.startedAt })),
    now, DAYS,
  );
  const restart = lapseRestartRate(s.lapses, s.ladderSessions, now);
  const granularity = granularityThisWeek(s.emotionLogs, now);
  const completion = Math.round(rolling7Completion(s.ladderSessions, now) * 100);

  const hasAnyData = s.sart.length > 0 || s.ladderSessions.length > 0 || s.emotionLogs.length > 0;

  root.innerHTML = `
    <div class="card">
      <b>每日状态测量</b> · SART 90 秒
      <p class="dim" style="margin:6px 0 8px">${sartDoneToday() ? '今日已测量。' : '今日还没测。'}</p>
      <button id="tr-sart" ${sartDoneToday() ? 'disabled' : ''}>${sartDoneToday() ? '今日已测量' : '开始 90 秒测量'}</button>
    </div>

    ${hasAnyData ? '' : `<div class="card"><p class="dim">趋势需要时间。先去完成今天的训练和测量，一周后这里会有第一条属于你的曲线。</p></div>`}

    <div class="card">
      <b>SART 状态分</b>${baseline != null ? ` <span class="dim">（基线 ${baseline}）</span>` : ''}
      <div style="margin-top:6px">${sparkline(sartByDay.map(v => v ?? 0))}</div>
      <p class="dim">看趋势，不看单点。基线只是起点参照。</p>
    </div>

    <div class="card">
      <b>专注阶梯档位轨迹</b>
      <div style="margin-top:6px">${sparkline(levelByDay.map(v => v ?? 0))}</div>
      <p class="dim">每个点 = 当天完成的最高档。上坡就是恢复的证据。</p>
    </div>

    <div class="card">
      <b>真实世界指标</b>
      <ul class="dim" style="margin:6px 0 0; padding-left:18px">
        <li>近 7 天完成率：<b>${completion}%</b></li>
        <li>近 7 天情绪粒度：<b>${granularity}</b> 个不同的词</li>
        <li>失手次数（14 天）：<b>${s.lapses.length > 0 ? lapseCounts.reduce((a, b) => a + b, 0) : 0}</b></li>
        <li>${restart == null ? '还没有失手记录——有也正常，记下来就是数据。' : `失手后 24 小时内重启训练：<b>${Math.round(restart * 100)}%</b>（这才是关键指标）`}</li>
      </ul>
    </div>

    <div class="card">
      <b>每日完成块数 / 失手</b>
      <div style="margin-top:6px">${sparkline(sessionCounts)}</div>
      <div style="margin-top:4px">${sparkline(lapseCounts)}</div>
      <p class="dim">上：完成的专注块；下：失手次数。允许波动——中断不清零。</p>
    </div>
  `;

  root.querySelector('#tr-sart')!.addEventListener('click', () => {
    root.innerHTML = '';
    renderSart(root, { done: () => showTab('trends') });
  });
}
