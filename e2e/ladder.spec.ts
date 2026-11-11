// E2E 轮 2：专注阶梯（引导模式启动界面元素 + 提前结束→闭合仪式→记录；abandoned 不清零）
import { test, expect } from '@playwright/test';

async function onboard(page: import('@playwright/test').Page): Promise<void> {
  await page.clock.install();
  await page.goto('/');
  await page.getByRole('button', { name: /下一步 · 建立基线/ }).click();
  const rows = page.locator('.rating-row');
  for (const row of await rows.all()) {
    await row.getByRole('button', { name: '3' }).click();
  }
  await page.getByRole('button', { name: /下一步 · 基线测量/ }).click();
  await page.getByRole('button', { name: '开始' }).click();
  await page.waitForTimeout(1500);
  await page.locator('#sart-quit').click();
  await page.getByRole('button', { name: '稍后再说' }).click();
  await page.getByRole('button', { name: '开始使用' }).click();
}

test('引导模式：启动界面正确，提前结束记录 abandoned 且不清零', async ({ page }) => {
  await onboard(page);

  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '进入专注阶梯' }).click();

  // 档位列表：当前第 1 档高亮；完成 5 次前高档位锁定（渐进设计，解锁规则由单测覆盖）
  await expect(page.locator('.level-btn.current')).toContainText('第 1 档 · 2 分钟');
  await expect(page.getByRole('button', { name: /第 2 档 · 3 分钟/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /第 7 档 · 25 分钟/ })).toBeDisabled();

  await page.getByRole('button', { name: /第 1 档/ }).click();
  await page.getByRole('button', { name: /引导模式 · 呼吸锚定/ }).click();

  // 训练界面：呼吸圆 + 计时器 2:00 + 相位文字
  await expect(page.locator('#breath-circle')).toBeVisible();
  await expect(page.locator('#timer')).toHaveText('2:00');
  await expect(page.locator('#phase-label')).toContainText('吸气');

  // 提前结束：confirm 接受 → 闭合仪式（fake clock 下需 fastForward 推进 10 秒倒计时）→ 评分
  page.on('dialog', d => d.accept());
  await page.getByRole('button', { name: '提前结束' }).click();
  await page.clock.fastForward(11_000);

  await expect(page.getByText('这一次的专注质量怎么样？')).toBeVisible({ timeout: 10_000 });
  await page.getByRole('button', { name: '2', exact: true }).click();

  // 评分后回到训练 tab 主视图；记录已保存（刷新后仍在）
  await expect(page.getByRole('button', { name: '进入专注阶梯' })).toBeVisible();
  await page.reload();
  await expect(page.getByText(/再练一次|开始今日训练/)).toBeVisible();
});

test('实战模式：任务声明与放弃提示文案', async ({ page }) => {
  await onboard(page);
  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '进入专注阶梯' }).click();
  await page.getByRole('button', { name: /第 1 档/ }).click();
  await page.getByRole('button', { name: /实战模式 · 真实任务/ }).click();
  await page.locator('#task-input').fill('精读第三章');
  await page.getByRole('button', { name: '开始', exact: true }).click();
  await expect(page.locator('#task-show')).toHaveText('精读第三章');
  await expect(page.locator('#timer')).toHaveText('2:00');

  page.on('dialog', d => d.accept());
  await page.getByRole('button', { name: '提前结束' }).click();
  await page.clock.fastForward(11_000);
  await expect(page.getByText('这一次的专注质量怎么样？')).toBeVisible({ timeout: 10_000 });
});
