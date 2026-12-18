// E2E 轮 4：趋势页可见 + 真实世界指标 + 失手记录 + JSON 导出下载
import { test, expect } from '@playwright/test';

test('趋势、失手记录与数据导出', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const now = Date.now();
  await page.evaluate((nowMs: number) => {
    localStorage.setItem(
      'focusladder:state',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          profile: { onboarded: true, ladderLevel: 2, quietMode: 'fading' },
          ladderSessions: [{
            id: 's1', mode: 'real', level: 2, plannedSec: 180, actualSec: 180,
            status: 'completed', rating: 4, taskNote: '读文献', startedAt: nowMs - 3600_000, endedAt: nowMs - 3600_000 + 180_000,
          }],
          sart: [{ date: nowMs - 3600_000, commissionErrors: 3, omissions: 2, goRtMs: 420, rtVariabilityMs: 90, score: 58 }],
          gonogo: [], emotionLogs: [
            { ts: nowMs - 7200_000, coarse: '烦躁', granular: '易怒' },
            { ts: nowMs - 7200_000, coarse: '低落', granular: '空虚' },
          ],
          urgeSurfs: [], ifThenPlans: [{
            id: 'p1', trigger: '当我拿起手机想刷视频时', action: '我就先做三次深呼吸，再决定要不要刷', active: true, createdAt: nowMs,
          }],
          envAudit: [], contract: null,
          lapses: [{ ts: nowMs - 86400_000, trigger: 'boredom' }],
          foundation: [], cues: [],
        },
      }),
    );
  }, now);
  await page.reload();

  await page.getByText(/今日计划/).click();
  await expect(page.getByText('当我拿起手机想刷视频时，我就先做三次深呼吸，再决定要不要刷。')).toBeVisible();

  // 趋势页：指标与 sparkline
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.locator('#trend-detail > summary').click();
  await page.locator('#practice-detail > summary').click();
  await expect(page.getByText('状态分趋势')).toBeVisible();
  await expect(page.getByText('专注阶梯档位轨迹')).toBeVisible();
  await expect(page.getByText(/失手后 24 小时内重启训练：/)).toBeVisible();
  await expect(page.locator('svg path').first()).toBeVisible();

  // 我的：失手记录一条 + 导出 JSON
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await page.locator('#lapse-card > summary').click();
  await page.locator('#backup > summary').click();
  await expect(page.getByText(/最近 1 条/)).toBeVisible();

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出 JSON 备份' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^focusladder-backup-\d{4}-\d{2}-\d{2}\.json$/);

  // 科学依据页可打开且包含预期管理
  await page.getByRole('button', { name: '查看依据与免责声明' }).click();
  await expect(page.getByText('预期管理')).toBeVisible();
  await expect(page.getByText('免责声明')).toBeVisible();
  await page.getByRole('button', { name: '返回' }).click();
});
