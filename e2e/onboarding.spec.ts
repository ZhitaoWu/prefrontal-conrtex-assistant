import { test, expect } from '@playwright/test';

test.use({ timezoneId: 'Asia/Shanghai', viewport: { width: 360, height: 640 } });

test('首次直接开练，结束不要求评分，也不生成自评或测量数据', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-10T10:00:00+08:00') });
  await page.goto('/');
  await expect(page.locator('#t-train')).toBeInViewport();
  await page.locator('#t-train').click();
  await expect(page.locator('#timer')).toHaveText('2:00');
  await page.clock.fastForward(120000);
  await page.locator('#finish').click();
  await page.reload();
  await expect(page.locator('#today-primary')).toContainText('今天已完成 2 分钟');
  const data = await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data);
  expect(data.ladderSessions).toHaveLength(1);
  expect(data.ladderSessions[0].rating).toBeUndefined();
  expect(data.profile.baseline).toBeUndefined();
  expect(data.sart).toEqual([]);
});

test('睡前的一事仅在次日接续，可修改后开始实战', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-11T01:00:00+08:00') });
  await page.goto('/');
  await page.locator('#t-bedtime').click();
  await page.locator('#bt-onething').fill('读完《书》 & "笔记"');
  await page.locator('#bt-save').click();
  await page.locator('#bt-done').click();
  await page.clock.fastForward(6 * 3600000);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.locator('#task-input')).toHaveValue('读完《书》 & "笔记"');
  await page.locator('#task-input').fill('先读两页');
  await page.locator('#t-train').click();
  await expect(page.locator('#task-show')).toHaveText('先读两页');
  await page.clock.fastForward(120000);
  await page.locator('#finish').click();
  await page.clock.fastForward(24 * 3600000);
  await page.reload();
  await expect(page.locator('#task-input')).toHaveValue('');
});

test('趋势里可选自评，跳过测量保留自评', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-tab=trends]').click();
  await page.locator('#baseline').click();
  const next = page.locator('#ob-next');
  await expect(next).toBeDisabled();
  for (const row of await page.locator('.rating-row').all()) {
    await row.getByRole('button', { name: '3' }).click();
  }
  await next.click();
  await page.locator('#sart-back').click();
  await page.reload();
  const baseline = await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.profile.baseline);
  expect(baseline.selfRatings).toEqual({ focus: 3, emotion: 3, learning: 3 });
  expect(baseline.sart).toBeUndefined();
});
