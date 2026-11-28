import { test, expect, type Page } from '@playwright/test';

type SeedData = Record<string, unknown> & { profile?: Record<string, unknown> };

async function seed(page: Page, data: SeedData = {}): Promise<void> {
  await page.goto('/');
  await page.evaluate((payload) => {
    const { profile = {}, ...rest } = payload;
    localStorage.setItem('focusladder:state', JSON.stringify({
      schemaVersion: 2,
      data: { profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich', ...profile }, ...rest },
    }));
  }, data);
  await page.reload();
}

test('环境清单导入文本按纯文本显示，原始备份可下载且关闭提示不删除', async ({ page }) => {
  const raw = '{"kept":"original"}';
  await seed(page, { envAudit: [{ id: 'audit-1', title: '<strong id="injected">标题</strong>', category: '"类别"', done: false }] });
  await page.evaluate(value => localStorage.setItem('focusladder:backup', value), raw);

  await page.reload();
  await expect(page.getByRole('button', { name: '下载原始备份' })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载原始备份' }).click();
  expect((await downloadPromise).suggestedFilename()).toContain('focusladder-original-backup-');
  await page.getByRole('button', { name: '知道了' }).click();
  expect(await page.evaluate(() => localStorage.getItem('focusladder:backup'))).toBe(raw);

  await page.getByRole('button', { name: '我的', exact: true }).click();
  await expect(page.locator('#audit-list')).toContainText('<strong id="injected">标题</strong>');
  await expect(page.locator('#injected')).toHaveCount(0);
});

test('首页展示所有激活计划，常用入口直接进入对应流程', async ({ page }) => {
  await seed(page, { ifThenPlans: [
    { id: 'p1', trigger: '当我焦躁', action: '先呼吸', active: true, createdAt: 1 },
    { id: 'p2', trigger: '当我睡前', action: '放下手机', active: true, createdAt: 2 },
  ] });

  await expect(page.getByText('当我焦躁，先呼吸。')).toBeVisible();
  await expect(page.getByText('当我睡前，放下手机。')).toBeVisible();
  await page.locator('#t-train').click();
  await expect(page.getByRole('button', { name: '引导模式 · 呼吸锚定' })).toBeVisible();
  await page.getByRole('button', { name: '今日', exact: true }).click();
  await page.locator('#t-sart').click();
  await expect(page.getByRole('heading', { name: '今日状态测量 · 90 秒' })).toBeVisible();
});

test('中断的 SART 不保存、不锁定当天，跳过也不制造占位基线', async ({ page }) => {
  await seed(page);
  await page.locator('#t-sart').click();
  await page.locator('#sart-start').click();
  await page.locator('#sart-quit').click();
  await expect(page.getByText('本次未完成')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.sart ?? [])).toEqual([]);
  await page.getByRole('button', { name: '稍后再说' }).click();
  await expect(page.locator('#t-sart')).toHaveText('开始测量');
});

test('Go/No-Go 全程不响应不保存虚假成功，也不更新自适应参数', async ({ page }) => {
  await seed(page, { cues: ['短视频', '游戏', '社交', '新闻'].map((name, index) => ({ id: `cue-${index}`, name })) });
  await page.clock.install();
  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '开始冲动刹车' }).click();
  await page.getByRole('button', { name: /60 试次/ }).click();
  await page.clock.runFor(160_000);
  await expect(page.getByText('本次未形成有效测量')).toBeVisible();
  const results = await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.gonogo ?? []);
  expect(results).toEqual([]);
});

test('完成引导基线当天首页显示已测，避免重复测量', async ({ page }) => {
  await seed(page, { profile: { baseline: {
    sart: { date: Date.now(), commissionErrors: 1, omissions: 2, goRtMs: 400, rtVariabilityMs: 40, score: 87 },
    selfRatings: { focus: 3, emotion: 3, learning: 3 }, at: Date.now(),
  } } });
  await expect(page.locator('#t-sart')).toBeDisabled();
  await expect(page.locator('#t-sart')).toHaveText('今日已测量');
});

test('睡前记录昨晚熄灯后保留未保存的明日计划草稿', async ({ page }) => {
  await seed(page);
  await page.getByRole('button', { name: '训练', exact: true }).click();
  await page.getByRole('button', { name: '进入睡前模式' }).click();
  await page.locator('#bt-onething').fill('保留这份临时草稿');
  await page.locator('#bt-lights').selectOption('23:30');
  await expect(page.locator('#bt-advice-time')).toHaveText('23:20');
  await expect(page.locator('#bt-onething')).toHaveValue('保留这份临时草稿');
});

test('冲动弹层管理键盘焦点并返回触发按钮', async ({ page }) => {
  await seed(page);
  const trigger = page.locator('#urge-fab');
  await trigger.click();
  const first = page.locator('#urge-overlay .rate-btn').first();
  const last = page.locator('#urge-cancel');
  await expect(first).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(last).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(first).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

test('留白练习进行中可中断并返回，不进入完成评分', async ({ page }) => {
  await seed(page);
  await page.getByRole('button', { name: '情绪', exact: true }).click();
  await page.getByRole('button', { name: '进入留白' }).click();
  await page.getByRole('button', { name: '60 秒' }).click();
  await expect(page.locator('#blank-quit')).toBeVisible();
  await page.locator('#blank-quit').click();
  await expect(page.getByRole('heading', { name: '本次已结束' })).toBeVisible();
  await expect(page.getByText('这次练习未完成，也没有记录评分。')).toBeVisible();
  await page.getByRole('button', { name: '返回' }).click();
  await page.getByRole('button', { name: '情绪', exact: true }).click();
  await expect(page.getByRole('button', { name: '进入留白' })).toBeVisible();
});

test('小屏趋势图适应卡片宽度，冲动升高时反馈如实呈现', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await seed(page, { urgeSurfs: [{ ts: Date.now(), urgeBefore: 2, urgeAfter: 6 }] });
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await expect(page.getByText(/冲动强度平均升高了 4\.0 分/)).toBeVisible();
  await expect(page.getByText('浪会落下去——这是你自己的数据在说话，不是安慰。')).toHaveCount(0);
  const widths = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
    svg: Math.max(...[...document.querySelectorAll('svg')].map(svg => svg.getBoundingClientRect().width)),
    card: Math.max(...[...document.querySelectorAll('.card')].map(card => card.getBoundingClientRect().width)),
  }));
  expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  expect(widths.svg).toBeLessThanOrEqual(widths.card);
});
