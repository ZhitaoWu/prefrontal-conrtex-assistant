// 趋势页：真实世界指标为主证 + 每日 SART 入口（PRODUCT-SPEC §3.6）
import { dailyCounts, lapseRestartSummary, rolling7Completion, urgeSurfSummary } from '../core/stats';
import { granularityThisWeek } from '../core/emotions';
import { renderSparkline } from '../core/sparkline';
import { getState } from './store-binding';
import { renderSart, sartDoneToday } from './sart';
import { renderBaseline } from './onboarding';
import { showTab } from './app';
import { dayKey, dayKeysEnding } from '../core/dates';

export function renderTrends(root: HTMLElement): void {
  const s = getState();
  const now = new Date();
  const DAYS = 14;
  const keys = dayKeysEnding(now, DAYS);
  const dayIndex = (ts: number): number => ts > now.getTime() ? -1 : keys.indexOf(dayKey(ts));
  const dateRange = `${keys[0]} — ${keys[DAYS - 1]}`;

  // 每日 SART 分（当天最后一次；无数据日保持 null → 曲线断点而非假 0）
  const sartByDay: (number | null)[] = Array(DAYS).fill(null);
  const sartTimes = Array<number>(DAYS).fill(-1);
  let sartCount = 0;
  for (const r of s.sart) {
    const idx = dayIndex(r.date);
    if (idx < 0) continue;
    sartCount++;
    if (r.date >= sartTimes[idx]!) {
      sartTimes[idx] = r.date;
      sartByDay[idx] = r.score;
    }
  }
  const baseline = s.profile.baseline?.sart?.score;

  // 每日阶梯档位（当日最高 completed 档）
  const levelByDay: (number | null)[] = Array(DAYS).fill(null);
  for (const x of s.ladderSessions) {
    if (x.status !== 'completed') continue;
    const idx = dayIndex(x.startedAt);
    if (idx >= 0) levelByDay[idx] = Math.max(levelByDay[idx] ?? 0, x.level);
  }

  const lapseCounts = dailyCounts(s.lapses.map(l => ({ ts: l.ts })), now, DAYS);
  const sessionCounts = dailyCounts(
    s.ladderSessions.filter(x => x.status === 'completed').map(x => ({ ts: x.startedAt })),
    now, DAYS,
  );
  const restart = lapseRestartSummary(s.lapses, s.ladderSessions, now);
  const granularity = granularityThisWeek(s.emotionLogs, now);
  const completion = Math.round(rolling7Completion(s.ladderSessions, now) * 100);
  const surf = urgeSurfSummary(s.urgeSurfs, now, 14);

  const sartLatest = sartByDay.reduce<number>((last, value, i) => value == null ? last : i, -1);
  const levelLatest = levelByDay.reduce<number>((last, value, i) => value == null ? last : i, -1);
  const trainedDays = levelByDay.filter(value => value != null).length;

  root.innerHTML = `
    <div class="card">
      <b>每日状态测量</b> · 90 秒
      <p class="dim" style="margin:6px 0 8px">${sartDoneToday() ? '今日已测量。' : '想了解自己的注意状态时再测。'}</p>
      <button id="tr-sart" ${sartDoneToday() ? 'disabled' : ''}>${sartDoneToday() ? '今日已测量' : '开始 90 秒测量'}</button>
      ${s.profile.baseline == null ? '<button class="secondary" id="baseline">首次自评</button>' : ''}
    </div>

    <section class="card" id="trend-sart" aria-label="状态分趋势">
      <b>状态分趋势</b>${baseline != null ? ` <span class="dim">（基线 ${baseline}）</span>` : ''}
      <p class="dim">最近 14 个日历日 · ${dateRange}</p>
      ${sartLatest >= 0 ? `
      <p class="chart-summary">最近一次：<b>${sartByDay[sartLatest]} 分</b>（${keys[sartLatest]}）</p>
      <p class="dim">${sartCount} 次测量记录 · ${sartByDay.filter(value => value != null).length} 天有记录；同日取最后一次。</p>
      <div class="chart-scale dim"><span>数值参照</span><span>0–100 分</span></div>
      <div style="margin-top:6px">${renderSparkline(sartByDay, { min: 0, max: 100, gradId: 'g-sart', label: '最近 14 天状态分，固定范围 0 至 100 分' })}</div>
      <div class="chart-dates dim"><span>${keys[0]!.slice(5)}</span><span>${keys[DAYS - 1]!.slice(5)}</span></div>
      <p class="dim">缺测日保留断点。状态分反映这项任务的表现，不代表真实学习或工作能力。</p>`
      : '<p class="dim chart-empty">最近 14 天还没有日常测量记录。基线仅作参照；不测量也能继续训练。</p>'}
    </section>

    <section class="card" id="trend-level" aria-label="专注阶梯档位轨迹">
      <b>专注阶梯档位轨迹</b>
      <p class="dim">最近 14 个日历日 · ${dateRange}</p>
      ${levelLatest >= 0 ? `
      <p class="chart-summary">最近有记录的一天：<b>第 ${levelByDay[levelLatest]} 档</b>（${keys[levelLatest]}）</p>
      <p class="dim">${trainedDays} 天有完成记录；每个点为当天完成的最高档。</p>
      <div class="chart-scale dim"><span>数值参照</span><span>1–7 档</span></div>
      <div style="margin-top:6px">${renderSparkline(levelByDay, { min: 1, max: 7, gradId: 'g-level', label: '最近 14 天已完成档位，固定范围 1 至 7 档' })}</div>
      <div class="chart-dates dim"><span>${keys[0]!.slice(5)}</span><span>${keys[DAYS - 1]!.slice(5)}</span></div>
      <p class="dim">这反映已完成训练的档位变化，不能单凭升档判断能力恢复。休息日保留断点。</p>`
      : '<p class="dim chart-empty">最近 14 天还没有完成的专注训练。提前结束不算完成，也不会清零已有记录。</p>'}
    </section>

    <div class="card">
      <b>练习与记录</b>
      <ul class="dim" style="margin:6px 0 0; padding-left:18px">
        <li>近 7 天完成率：<b>${completion}%</b></li>
        <li>近 7 天情绪粒度：<b>${granularity}</b> 个不同的词</li>
        <li>失手次数（14 天）：<b>${s.lapses.length > 0 ? lapseCounts.reduce((a, b) => a + b, 0) : 0}</b></li>
        <li>${restart.rate == null ? '失手后 24 小时内重启训练：暂无观察满 24 小时的记录。' : `失手后 24 小时内重启训练：<b>${Math.round(restart.rate * 100)}%</b>（${restart.restarted}/${restart.observed} 条已观察记录）`}</li>
        <li>待观察：${restart.pending} 条（未满 24 小时，暂不计入重启率）。</li>
      </ul>
      <p class="dim">重启指重新开始一次训练，提前结束也算。以上是练习过程和自报记录；生活中的变化还需另行观察。</p>
    </div>

    ${surf.count > 0 ? `
    <div class="card">
      <b>冲动升降</b> · 冲动冲浪轨迹
      <p style="margin:6px 0 2px">14 天里你陪冲动待过 <b>${surf.count}</b> 次。</p>
      <p class="dim" style="margin:0 0 4px">${surf.avgDrop > 0
        ? `冲动强度平均降低了 <b>${surf.avgDrop.toFixed(1)}</b> 分`
        : surf.avgDrop < 0
          ? `冲动强度平均升高了 <b>${Math.abs(surf.avgDrop).toFixed(1)}</b> 分`
          : '冲动强度平均没有变化'}（0-10）；<b>${Math.round(surf.effectiveRate * 100)}%</b> 的记录在练习后有所减弱。</p>
      <p class="dim" style="margin:0">${surf.avgDrop > 0
        ? '这是这段时间的记录，不代表每次都会减弱。'
        : surf.avgDrop < 0
          ? '这次记录没有减弱也没关系；可以先暂停，再决定下一步。'
          : '每次体验都可能不同；先如实记录，不必追求某个结果。'}</p>
    </div>` : ''}

    <div class="card">
      <b>每日完成块数 / 失手</b>
      <div style="margin-top:6px">${renderSparkline(sessionCounts, { gradId: 'g-sessions', label: '每日完成块数' })}</div>
      <div style="margin-top:4px">${renderSparkline(lapseCounts, { gradId: 'g-lapses', label: '每日失手次数' })}</div>
      <p class="dim">上：完成的专注块；下：失手次数。允许波动——中断不清零。</p>
    </div>
  `;

  root.querySelector('#baseline')?.addEventListener('click', () => renderBaseline(root, () => showTab('trends')));
  root.querySelector('#tr-sart')!.addEventListener('click', () => {
    root.innerHTML = '';
    renderSart(root, { done: () => showTab('trends') });
  });
}
