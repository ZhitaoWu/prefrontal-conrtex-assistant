import { test, expect, type Page } from '@playwright/test';

type SeedData = Record<string, unknown> & { profile?: Record<string, unknown> };

async function answerGoWords(page: Page): Promise<void> {
  await page.evaluate(() => {
    const stimulus = document.querySelector('#gng-stim')!;
    const respond = () => {
      if (stimulus.textContent && !stimulus.classList.contains('cue')) {
        window.setTimeout(() => document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })), 200);
      }
    };
    new MutationObserver(respond).observe(stimulus, { childList: true });
    respond();
  });
}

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
  await seed(page);
  await page.evaluate(value => localStorage.setItem('focusladder:backup', value), raw);

  await page.reload();
  await expect(page.getByRole('button', { name: '下载原始备份' })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '下载原始备份' }).click();
  expect((await downloadPromise).suggestedFilename()).toContain('focusladder-original-backup-');
  await page.getByRole('button', { name: '知道了' }).click();
  expect(await page.evaluate(() => localStorage.getItem('focusladder:backup'))).toBe(raw);

  await page.getByRole('button', { name: '我的', exact: true }).click();
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#import-file').setInputFiles({
    name: 'text-import.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ app: 'focusladder', version: 2, data: {
      profile: { onboarded: true },
      envAudit: [{ id: 'audit-1', title: '<strong id="injected">标题</strong>', category: '"类别"', done: false }],
    } })),
  });
  await expect(page.locator('#audit-list')).toContainText('<strong id="injected">标题</strong>');
  await expect(page.locator('#injected')).toHaveCount(0);
});

test('首页按需展开所有激活计划，常用入口直接进入对应流程', async ({ page }) => {
  await seed(page, { ifThenPlans: [
    { id: 'p1', trigger: '当我焦躁', action: '先呼吸', active: true, createdAt: 1 },
    { id: 'p2', trigger: '当我睡前', action: '放下手机', active: true, createdAt: 2 },
  ] });

  await page.getByText(/今日计划/).click();
  await expect(page.getByText('当我焦躁，先呼吸。')).toBeVisible();
  await expect(page.getByText('当我睡前，放下手机。')).toBeVisible();
  await page.locator('[data-minutes="45"]').click();
  await expect(page.locator('#t-train')).toContainText('45 分钟');
  await page.getByRole('button', { name: '今日', exact: true }).click();
  await page.locator('[data-tab=train]').click();
  await page.locator('#t-sart').click();
  await expect(page.getByRole('heading', { name: '今日状态测量 · 90 秒' })).toBeVisible();
});

test('中断的 SART 不保存、不锁定当天，跳过也不制造占位基线', async ({ page }) => {
  await seed(page);
  await page.clock.install();
  await page.locator('[data-tab=train]').click();
  await page.locator('#t-sart').click();
  await page.locator('#sart-start').click();
  await page.clock.runFor(46_000);
  await page.locator('#sart-quit').click();
  await expect(page.getByText('本次未完成')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.sart ?? [])).toEqual([]);
  await page.getByRole('button', { name: '稍后再说' }).click();
  await expect(page.locator('#t-sart')).toContainText('注意力测量');
});

test('Go/No-Go 全程不响应不保存虚假成功，也不更新自适应参数', async ({ page }) => {
  await seed(page, { cues: ['短视频', '游戏', '社交', '新闻'].map((name, index) => ({ id: `cue-${index}`, name })) });
  await page.clock.install();
  await page.getByRole('button', { name: '工具', exact: true }).click();
  await page.getByRole('button', { name: /冲动刹车/ }).click();
  await page.getByRole('button', { name: /60 试次/ }).click();
  await page.clock.runFor(160_000);
  await expect(page.getByText('本次未形成有效测量')).toBeVisible();
  const results = await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.gonogo ?? []);
  expect(results).toEqual([]);
});

test('完成基线当天工具页显示已测，避免重复测量', async ({ page }) => {
  await seed(page, { profile: { baseline: {
    sart: { date: Date.now(), commissionErrors: 1, omissions: 2, goRtMs: 400, rtVariabilityMs: 40, score: 87 },
    selfRatings: { focus: 3, emotion: 3, learning: 3 }, at: Date.now(),
  } } });
  await page.locator('[data-tab=train]').click();
  await expect(page.locator('#t-sart')).toBeDisabled();
  await expect(page.locator('#t-sart')).toContainText('今日已测量');
});

test('睡前记录昨晚熄灯后保留未保存的明日计划草稿', async ({ page }) => {
  await seed(page);
  await page.getByRole('button', { name: '工具', exact: true }).click();
  await page.getByRole('button', { name: /睡前模式/ }).click();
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
  await page.getByRole('button', { name: '工具', exact: true }).click();
  await page.getByRole('button', { name: /留白练习/ }).click();
  await page.getByRole('button', { name: '60 秒' }).click();
  await expect(page.locator('#blank-quit')).toBeVisible();
  await page.locator('#blank-quit').click();
  await expect(page.getByRole('heading', { name: '本次已结束' })).toBeVisible();
  await expect(page.getByText('这次练习未完成，也没有记录评分。')).toBeVisible();
  await page.getByRole('button', { name: '返回' }).click();
  await page.getByRole('button', { name: '工具', exact: true }).click();
  await expect(page.getByRole('button', { name: /留白练习/ })).toBeVisible();
});

test('小屏趋势图适应卡片宽度，冲动升高时反馈如实呈现', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await seed(page, { urgeSurfs: [{ ts: Date.now(), urgeBefore: 2, urgeAfter: 6 }] });
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.locator('#practice-detail > summary').click();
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
  await page.screenshot({ path: test.info().outputPath('trends-320.png'), fullPage: true });
  await page.getByRole('button', { name: '我的', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(widths.viewport);
  await page.locator('#cues > summary').click();
  await expect(page.locator('#cue-add')).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('mine-320.png'), fullPage: true });
});

test('非法导入不覆盖当前记录，刷新后仍可使用', async ({ page }) => {
  await seed(page, { profile: { ladderLevel: 4 } });
  await page.getByRole('button', { name: '我的', exact: true }).click();
  const before = await page.evaluate(() => localStorage.getItem('focusladder:state'));
  for (const data of [
    { profile: {}, ladderSessions: 'bad' },
    { profile: { ladderLevel: 1.5 } },
    { profile: { ladderLevel: null } },
  ]) {
    await page.locator('#import-file').setInputFiles({
      name: 'invalid.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ app: 'focusladder', version: 2, data })),
    });
    await expect(page.locator('#import-result')).toContainText('导入失败');
    expect(await page.evaluate(() => localStorage.getItem('focusladder:state'))).toBe(before);
  }
  await page.reload();
  await expect(page.locator('#t-train')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.profile.ladderLevel)).toBe(4);
});

test('旧版占位基线不显示为真实零分', async ({ page }) => {
  await seed(page, { profile: { baseline: {
    sart: { date: 0, commissionErrors: 0, omissions: 0, goRtMs: 0, rtVariabilityMs: 0, score: 0 },
    selfRatings: { focus: 3, emotion: 3, learning: 3 }, at: 0,
  } }, sart: [{ date: Date.now(), commissionErrors: 1, omissions: 2, goRtMs: 400, rtVariabilityMs: 40, score: 87 }] });
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.locator('#trend-detail > summary').click();
  await expect(page.getByText('状态分趋势')).toBeVisible();
  await expect(page.getByText('（基线 0）')).toHaveCount(0);
});

test('冲动刹车超过八成后退出仍不计为完整练习', async ({ page }) => {
  await seed(page);
  await page.clock.install();
  await page.evaluate(() => { Math.random = () => 0.5; });
  await page.getByRole('button', { name: '工具', exact: true }).click();
  await page.getByRole('button', { name: /冲动刹车/ }).click();
  await page.getByRole('button', { name: /60 试次/ }).click();
  await answerGoWords(page);
  await page.clock.runFor(94_000);
  await expect(page.locator('#gng-progress')).toHaveText('50 / 60');
  await page.locator('#gng-quit').click();
  await expect(page.getByText('本次未完成')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.gonogo ?? [])).toEqual([]);
});

test('有效冲动刹车保存本次时长和下一次建议，刷新后仍可读取', async ({ page }) => {
  await seed(page);
  await page.clock.install();
  await page.evaluate(() => { Math.random = () => 0.5; });
  await page.getByRole('button', { name: '工具', exact: true }).click();
  await page.getByRole('button', { name: /冲动刹车/ }).click();
  await page.getByRole('button', { name: /60 试次/ }).click();
  await answerGoWords(page);
  await page.clock.runFor(115_000);
  await expect(page.getByText('本次刺激 1000 ms · 下次建议 900 ms')).toBeVisible();
  const results = await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.gonogo);
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({ nogoAccuracy: 1, omissions: 0, stimMs: 1000, nextStimMs: 900 });
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.gonogo)).toEqual(results);
});

test('重复选择计划模板只启用一条，收起模板并回到对应计划', async ({ page }) => {
  await seed(page);
  await page.locator('[data-tab=mine]').click();
  await page.locator('#plans > summary').click();
  for (let i = 0; i < 2; i++) {
    await page.getByText('从模板创建').click();
    await page.locator('.tpl-btn').first().click();
    await expect(page.locator('#plan-list input')).toBeFocused();
    await expect(page.locator('#plan-list input')).toBeChecked();
    await expect(page.locator('.tpl-btn').first()).toBeHidden();
  }
  await page.locator('[data-tab=today]').click();
  await expect(page.getByText('今日计划 · 1 条')).toBeVisible();
});

test('系统返回先关闭弹层，再返回工具；暂停时走提前结束确认', async ({ page }) => {
  await seed(page);
  const back = () => page.evaluate(() => window.dispatchEvent(new Event('focusladder:back', { cancelable: true })));
  await page.locator('[data-tab=train]').click();
  await page.locator('#t-sart').click();
  await page.locator('#urge-fab').click();
  expect(await back()).toBe(false);
  await expect(page.locator('#urge-fab')).toBeFocused();
  await expect(page.locator('#sart-start')).toBeVisible();
  expect(await back()).toBe(false);
  await expect(page.locator('#t-sart')).toBeVisible();
  expect(await back()).toBe(true);
  await page.locator('[data-tab=today]').click();
  await page.locator('#t-train').click();
  await page.evaluate(() => window.dispatchEvent(new Event('focusladder:pause')));
  await expect(page.locator('#resume-session')).toBeFocused();
  page.once('dialog', dialog => dialog.accept());
  expect(await back()).toBe(false);
  await expect(page.locator('#finish')).toBeVisible();
});
