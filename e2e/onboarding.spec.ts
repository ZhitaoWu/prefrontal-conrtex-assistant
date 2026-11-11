// E2E 轮 1：首次引导全程（科学依据 → 三轴自评 → SART 基线 → 进入今日页）
import { test, expect } from '@playwright/test';

test('首次启动完成引导并进入主界面', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');

  // 依据页
  await expect(page.getByRole('heading', { name: '专注阶梯' })).toBeVisible();
  await expect(page.getByText('为什么是"渐进阶梯"')).toBeVisible();
  await page.getByRole('button', { name: /下一步 · 建立基线/ }).click();

  // 三轴自评：不选时按钮禁用
  const next = page.getByRole('button', { name: /下一步 · 基线测量/ });
  await expect(next).toBeDisabled();
  const rows = page.locator('.rating-row');
  for (const row of await rows.all()) {
    await row.getByRole('button', { name: '3' }).click();
  }
  await expect(next).toBeEnabled();
  await next.click();

  // SART 基线：开始 → 出现数字 → 提前结束 → 未完成路径（不污染记录）→ 稍后再说
  await page.getByRole('button', { name: '开始' }).click();
  await expect(page.locator('#sart-digit')).toBeVisible();
  await page.waitForTimeout(2500); // 等第一个数字渲染
  await page.locator('#sart-quit').click();
  await expect(page.getByText('本次未完成')).toBeVisible();
  await page.getByRole('button', { name: '稍后再说' }).click();

  // 准备就绪 → 主界面
  await expect(page.getByText('准备就绪')).toBeVisible();
  await page.getByRole('button', { name: '开始使用' }).click();

  // 今日页出现 tab 与地基卡
  await expect(page.getByText('地基').first()).toBeVisible();
  await expect(page.getByRole('button', { name: '今日', exact: true })).toBeVisible();
  await expect(page.getByText('我现在就想刷')).toBeVisible();

  // 刷新后不再出现引导（onboarded 已持久化）
  await page.reload();
  await expect(page.getByText('今日训练', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '专注阶梯' })).toHaveCount(0);
});
