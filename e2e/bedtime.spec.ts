// E2E：睡前模式（批次 4）——递进建议、昨晚熄灯记录、明日一事、4-7-8 助眠呼吸
import { test, expect } from '@playwright/test';

async function seed(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem(
      'focusladder:state',
      JSON.stringify({
        schemaVersion: 2,
        data: {
          profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
          ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
          ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [],
          cues: [], bedtimeLogs: [],
        },
      }),
    );
  });
  await page.reload();
  await page.clock.install();
}

test('睡前模式：默认建议 → 记录昨晚熄灯 → 建议递进更新', async ({ page }) => {
  await seed(page);

  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '进入睡前模式' }).click();

  // 无记录 → 默认 22:30
  await expect(page.getByText('今晚建议')).toContainText('22:30');

  // 记录昨晚熄灯 23:30（选项半小时粒度）→ 建议 23:20（递进）
  await page.locator('#bt-lights').selectOption('23:30');
  await expect(page.getByText('今晚建议')).toContainText('23:20');
  await expect(page.getByText('比昨晚提前 10 分钟')).toBeVisible();
  // 重渲染后熄灯选择保持
  await expect(page.locator('#bt-lights')).toHaveValue('23:30');
});

test('睡前模式：明日一事与助眠呼吸完整流程', async ({ page }) => {
  await seed(page);

  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '进入睡前模式' }).click();

  // 明日一事
  await page.locator('#bt-onething').fill('把调研报告初稿写完');
  await page.getByRole('button', { name: '写好了，放下' }).click();
  await expect(page.getByText('已放下 ✓')).toBeVisible();

  // 4-7-8 助眠呼吸（3 分钟档）：夜空界面 + 相位文字，提前结束记录
  await page.getByRole('button', { name: '3 分钟' }).click();
  await expect(page.locator('#bt-phase')).toContainText('吸气');
  await page.waitForTimeout(2500);
  await page.locator('#bt-quit').click();
  await expect(page.getByText(/已记录 1 分钟助眠练习/)).toBeVisible();
  await expect(page.getByText('手机放到床够不着的地方吧')).toBeVisible();
  await page.getByRole('button', { name: '晚安' }).click();

  // 回到训练 tab 主视图；刷新后建议仍为默认（本测试未记录熄灯）——持久化与重渲染正常
  await expect(page.getByRole('button', { name: '进入睡前模式' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '进入睡前模式' }).click();
  await expect(page.getByText('今晚建议')).toContainText('22:30');
  // 明日一事已持久化
  await expect(page.locator('#bt-onething')).toHaveValue('把调研报告初稿写完');
});

test('v1 旧数据打开应用不报错且睡前模式可用（迁移）', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.setItem(
      'focusladder:state',
      JSON.stringify({
        schemaVersion: 1,
        data: {
          profile: { onboarded: true, ladderLevel: 2, quietMode: 'fading' },
          ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
          ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [], cues: [],
        },
      }),
    );
  });
  await page.reload();

  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '进入睡前模式' }).click();
  await expect(page.getByText('今晚建议')).toContainText('22:30');
});
