// E2E 轮 3：冲动刹车（提前结束会话）+ 情绪标签日记 + 留白练习（clock 加速）+ 失手记录
import { test, expect } from '@playwright/test';

test('冲动刹车：说明、启动、结束出报告', async ({ page }) => {
  await page.goto('/');
  // 跳过引导：直接注入完成态
  await page.evaluate(() => {
    localStorage.setItem(
      'focusladder:state',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
          ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
          ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [], cues: [],
        },
      }),
    );
  });
  await page.reload();
  await page.clock.install();

  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '开始冲动刹车' }).click();

  // 线索不足 4 个时的引导提示
  await expect(page.getByText(/至少 4 个线索/)).toBeVisible();
  await page.getByRole('button', { name: '返回' }).click();
  await expect(page.getByRole('button', { name: '开始冲动刹车' })).toBeVisible();
});

test('冲动刹车：注入线索后可运行并出报告', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    const mk = (n: string, i: number) => ({ id: 'cue' + i, name: n });
    localStorage.setItem(
      'focusladder:state',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
          ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
          ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [],
          cues: ['抖音', '快手', 'B站', '小红书'].map(mk),
        },
      }),
    );
  });
  await page.reload();
  await page.clock.install();

  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '开始冲动刹车' }).click();
  await page.getByRole('button', { name: /60 试次/ }).click();

  await expect(page.locator('#gng-stim')).toBeVisible();
  await page.waitForTimeout(2600); // 至少跑两三个试次
  await page.locator('#gng-quit').click();

  // 完成不足 80%：走"未完成"路径，不污染练习曲线
  await expect(page.getByText('本次未完成')).toBeVisible();
  await page.getByRole('button', { name: '好的' }).click();
});

test('情绪标签日记：两步选词并记录', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem(
      'focusladder:state',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
          ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
          ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [], cues: [],
        },
      }),
    );
  });
  await page.reload();
  await page.clock.install();

  await page.getByRole('button', { name: '情绪', exact: true }).click();
  await page.getByRole('button', { name: '记一笔' }).click();
  await page.getByRole('button', { name: '烦躁', exact: true }).click();
  await page.getByRole('button', { name: '不耐烦' }).click();

  // 可选情境输入 → 记下 → 回今日页
  await page.locator('#note-input').fill('排队时又开始刷');
  await page.getByRole('button', { name: '记下' }).click();
  await expect(page.getByText('今日训练', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '情绪', exact: true }).click();
  await expect(page.getByText(/近 7 天情绪粒度：/)).toContainText('1');
});

test('留白练习：选择不适感 → 60 秒（clock 加速）→ 结束自评', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem(
      'focusladder:state',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
          ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
          ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [], cues: [],
        },
      }),
    );
  });
  await page.reload();
  await page.clock.install();

  await page.getByRole('button', { name: '情绪', exact: true }).click();
  await page.getByRole('button', { name: '进入留白' }).click();
  await page.locator('#b-before').selectOption('5');
  await page.getByRole('button', { name: '60 秒' }).click();

  await expect(page.locator('#blank-timer')).toHaveText('60');
  // 逐秒推进 fake clock，驱动 interval 回调链直到倒计时结束
  for (let i = 0; i < 65; i++) {
    await page.clock.fastForward(1_000);
    if (await page.getByText(/现在的不适感/).isVisible().catch(() => false)) break;
  }

  await expect(page.getByText(/现在的不适感/)).toBeVisible();
  await page.getByRole('button', { name: '2', exact: true }).click();
  await expect(page.getByText(/开始 5 → 现在 2/)).toBeVisible();
  await page.getByRole('button', { name: '返回' }).click();
  await expect(page.getByText('今日训练', { exact: true })).toBeVisible();
});
