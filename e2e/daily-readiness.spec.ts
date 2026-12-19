import { test, expect, type Page } from '@playwright/test';

test.use({ timezoneId: 'Asia/Shanghai' });
const START = new Date('2026-12-10T12:00:00+08:00').getTime();
const DAY = 86_400_000;

async function seed(page: Page, data: Record<string, unknown> = {}, at = START): Promise<void> {
  await page.clock.install({ time: new Date(at) });
  await page.clock.pauseAt(new Date(at + 1000));
  await page.goto('/');
  await page.evaluate(payload => {
    localStorage.setItem('focusladder:state', JSON.stringify({
      schemaVersion: 2,
      data: { profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' }, ...payload },
    }));
  }, data);
  await page.reload();
}

// 模拟 visibilitychange 和时间推进，验证业务规则；不等同于真机锁屏/系统休眠测试。
async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

async function sessions(page: Page): Promise<Record<string, unknown>[]> {
  return page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')!).data.ladderSessions ?? []);
}

async function startReal(page: Page): Promise<void> {
  await page.locator('#task-input').fill('切到电子书阅读');
  await page.locator('#t-train').click();
  await expect(page.locator('#timer')).toHaveText('2:00');
}

test('实战离屏暂停，返回等待确认，补足前台时间才完成一次', async ({ page }) => {
  await seed(page);
  await startReal(page);
  await expect(page.locator('#breath-circle')).toHaveCount(0);
  await page.clock.runFor(20_000);
  await setHidden(page, true);
  await page.clock.fastForward(300_000);
  expect(await sessions(page)).toHaveLength(0);
  await setHidden(page, false);
  await expect(page.locator('#resume-session')).toBeVisible();
  await page.clock.runFor(5000);
  await expect(page.locator('#timer')).toHaveText('1:40');
  await page.locator('#resume-session').click();
  await page.clock.runFor(100_000);
  await expect(page.locator('.closing')).toBeVisible();
  const saved = await sessions(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ mode: 'real', status: 'completed', actualSec: 120, plannedSec: 120 });
  expect(Number(saved[0]!.endedAt) - Number(saved[0]!.startedAt)).toBe(425_000);
  await setHidden(page, false);
  await page.clock.runFor(11_000);
  await page.getByRole('button', { name: '4', exact: true }).click();
  await expect(page.locator('#today-primary')).toContainText('今天已完成');
  expect(await sessions(page)).toHaveLength(1);
  await page.reload();
  expect(await sessions(page)).toHaveLength(1);
});

test('实战在截止前返回保留正确剩余时间，提前结束保存实际经过时长', async ({ page }) => {
  await seed(page);
  await startReal(page);
  await page.clock.runFor(10_000);
  await setHidden(page, true);
  await page.clock.fastForward(30_000);
  await setHidden(page, false);
  await expect(page.locator('#timer')).toHaveText('1:50');
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#leave-session').click();
  expect((await sessions(page))[0]).toMatchObject({ status: 'abandoned', actualSec: 10 });
});

test('引导离屏不累计，返回后继续；结束后切屏不会再写记录', async ({ page }) => {
  await seed(page);
  await page.locator('#quick-breathe').click();
  await page.clock.runFor(20_000);
  await expect(page.locator('#timer')).toHaveText('1:40');
  await setHidden(page, true);
  await setHidden(page, true);
  await page.clock.fastForward(300_000);
  expect(await sessions(page)).toHaveLength(0);
  await setHidden(page, false);
  await page.locator('#resume-session').click();
  await expect(page.locator('#timer')).toHaveText('1:40');
  await page.clock.runFor(10_000);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('#quit').click();
  expect((await sessions(page))[0]).toMatchObject({ mode: 'guided', status: 'abandoned', actualSec: 30 });
  await setHidden(page, true);
  await page.clock.fastForward(60_000);
  await setHidden(page, false);
  expect(await sessions(page)).toHaveLength(1);
});

test('首页未练时训练优先，睡眠提供定性参考，完成后主状态引导离线', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await seed(page);
  await expect(page.locator('#t-train')).toHaveText('开始专注 2 分钟');
  await expect(page.locator('#t-train')).toBeInViewport();
  await page.screenshot({ path: test.info().outputPath('today-untrained-320.png'), fullPage: true });
  await page.locator('[data-tab=train]').click();
  await page.getByText('睡眠与运动').click();
  await page.getByLabel('昨晚睡眠', { exact: true }).selectOption('0');
  await page.getByLabel('今日运动', { exact: true }).selectOption('0');
  await expect(page.locator('#f-hint')).toContainText('优先休息');
  await expect(page.locator('#f-hint')).not.toContainText(/收益|0\.5/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.locator('[data-tab=today]').click();
  await page.locator('#quick-breathe').click();
  await page.clock.runFor(120_000);
  await page.clock.runFor(11_000);
  await page.getByRole('button', { name: '4', exact: true }).click();
  await expect(page.locator('#today-primary')).toContainText('今天已完成 2 分钟');
  await expect(page.locator('#t-train')).toHaveClass('secondary');

  await page.screenshot({ path: test.info().outputPath('today-completed-320.png'), fullPage: true });
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.screenshot({ path: test.info().outputPath('today-completed-dark-320.png'), fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({ path: test.info().outputPath('today-completed-dark-desktop.png'), fullPage: true });
});

test('夜间首页优先睡前收尾，训练是可选项', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, {}, new Date('2026-12-10T22:00:00+08:00').getTime());
  await expect(page.locator('#today-primary')).toContainText('今晚，慢慢放下手机');
  await expect(page.locator('#today-primary #t-bedtime')).toBeVisible();
  await expect(page.locator('#t-train')).toHaveClass('secondary');
  await page.screenshot({ path: test.info().outputPath('today-night-390.png'), fullPage: true });
  await page.locator('#t-bedtime').click();
  await expect(page.locator('#bt-onething')).toBeVisible();
});

test('只有情绪数据时测量和阶梯各自为空；测量显示固定范围、日期和最新值', async ({ page }) => {
  await seed(page, { emotionLogs: [{ ts: START - 1000, coarse: '烦躁', granular: '不耐烦', note: '读书前' }] });
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await expect(page.locator('#trend-sart')).toContainText('还没有日常测量记录');
  await expect(page.locator('#trend-level')).toContainText('还没有完成的专注训练');
  await expect(page.locator('#trend-sart svg, #trend-level svg')).toHaveCount(0);
  await page.evaluate(start => {
    const saved = JSON.parse(localStorage.getItem('focusladder:state')!);
    const result = { commissionErrors: 1, omissions: 2, goRtMs: 400, rtVariabilityMs: 40 };
    // 导入数据不保证数组按时间排序：同日必须取时间最新值。
    saved.data.sart = [
      { ...result, date: start - 1000, score: 65 },
      { ...result, date: start - 3600_000, score: 10 },
      { ...result, date: start - 30 * 86_400_000, score: 99 },
      { ...result, date: start + 3600_000, score: 100 },
    ];
    localStorage.setItem('focusladder:state', JSON.stringify(saved));
  }, START);
  await page.reload();
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await expect(page.locator('#trend-sart')).toContainText('最近一次：65 分');
  await expect(page.locator('#trend-sart')).toContainText('2 次测量记录 · 1 天有记录');
  await expect(page.locator('#trend-sart')).toContainText('2026-11-27 — 2026-12-10');
  await expect(page.locator('#trend-sart')).toContainText('0–100 分');
  await expect(page.locator('#trend-level svg')).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 740 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  const entryAndHeader = await page.evaluate(() => ({
    entry: document.querySelector('#urge-fab')!.getBoundingClientRect().bottom,
    header: document.querySelector('.app-header')!.getBoundingClientRect().bottom,
    main: document.querySelector('main')!.getBoundingClientRect().top,
  }));
  expect(entryAndHeader.entry).toBeLessThanOrEqual(entryAndHeader.header);
  expect(entryAndHeader.header).toBeLessThanOrEqual(entryAndHeader.main);
  await page.screenshot({ path: test.info().outputPath('trends-320.png'), fullPage: true });
  await page.locator('main > .card').last().scrollIntoViewIfNeeded();
  await expect(page.locator('#urge-fab')).toBeInViewport();
  await page.locator('#urge-fab').click();
  await expect(page.getByRole('dialog', { name: '冲动冲浪练习' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#urge-fab')).toBeFocused();
});

test('新失手显示待观察，观察满 24 小时后两处统计口径一致', async ({ page }) => {
  await seed(page, {
    lapses: [{ ts: START, trigger: 'stress' }],
    ladderSessions: [{ id: 'restart', mode: 'real', level: 1, plannedSec: 120, actualSec: 20,
      status: 'abandoned', startedAt: START + 100, endedAt: START + 500 }],
  });
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.locator('#practice-detail > summary').click();
  await expect(page.getByText('待观察：1 条', { exact: false })).toBeVisible();
  await expect(page.getByText(/暂无观察满 24 小时的记录/)).toBeVisible();
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await expect(page.locator('#lapse-body')).toContainText('待观察：1 条');
  await page.clock.fastForward(DAY);
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.locator('#practice-detail > summary').click();
  await expect(page.getByText(/失手后 24 小时内重启训练：100%/)).toBeVisible();
  await expect(page.getByText(/1\/1 条已观察记录/)).toBeVisible();
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await expect(page.locator('#lapse-body')).toContainText('重启率：100%');
  await expect(page.locator('#lapse-body')).toContainText('提前结束也算');
});

test('首页切换快捷时长保留任务，软键盘回车直接开始', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await seed(page, { profile: { onboarded: true, ladderLevel: 2, quietMode: 'rich' } });
  await page.locator('#task-input').fill('写提纲');
  await page.locator('[data-minutes="2"]').click();
  await expect(page.locator('#t-train')).toContainText('2 分钟');
  await page.locator('#task-input').focus();
  await page.setViewportSize({ width: 320, height: 300 });
  await expect(page.locator('#t-train')).toBeInViewport();
  await page.locator('#task-input').press('Enter');
  await expect(page.locator('#task-show')).toHaveText('写提纲');
  await expect(page.locator('#timer')).toHaveText('2:00');
});

test('自由时长可记忆，安卓暂停与网页隐藏同时触发也不重复计时', async ({page}) => {
  await seed(page);
  await page.locator('[data-minutes="10"]').click();
  await page.locator('#minute-range').press('ArrowRight');
  await page.reload();
  await expect(page.locator('#t-train')).toContainText('11 分钟');
  await page.locator('#t-train').click();
  await page.clock.runFor(10_000);
  await page.evaluate(() => window.dispatchEvent(new Event('focusladder:pause')));
  await page.clock.fastForward(30_000);
  await setHidden(page, true);
  await page.clock.fastForward(20_000);
  await setHidden(page, false);
  await page.evaluate(() => window.dispatchEvent(new Event('focusladder:resume')));
  await page.locator('#resume-session').click();
  await page.clock.fastForward(650_000);
  expect(await sessions(page)).toMatchObject([{plannedSec:660, actualSec:660, status:'completed'}]);
  await page.locator('#finish').click();
  await page.locator('[data-tab=trends]').click();
  await expect(page.locator('.trend-hero h2')).toHaveText('11 分钟');
});

test('想刷手机：切后台超过 90 秒仍暂停，点继续后才完成', async ({page}) => {
  await seed(page);
  await page.locator('#urge-fab').click();
  await page.locator('#urge-overlay .rate-btn').first().click();
  await page.clock.runFor(10_000);
  await setHidden(page, true);
  await page.clock.fastForward(120_000);
  await setHidden(page, false);
  await expect(page.locator('#surf-timer')).toHaveText('80');
  await page.locator('#surf-resume').click();
  await page.clock.runFor(80_000);
  await expect(page.locator('#urge-overlay')).toContainText('现在的冲动有多强');
});

test('首页微调下限、跨页草稿、当天任务明细', async ({page}) => {
  await seed(page);
  await page.locator('#shorter').click();
  await expect(page.locator('#shorter')).toBeDisabled();
  await page.locator('#task-input').fill('读书 <复习>');
  await page.locator('[data-tab=train]').click();
  await page.locator('[data-tab=today]').click();
  await expect(page.locator('#task-input')).toHaveValue('读书 <复习>');
  await page.locator('#t-train').click();
  await page.clock.fastForward(60_000);
  await page.locator('#finish').click();
  await expect(page.locator('#task-input')).toHaveValue('');
  await page.locator('[data-tab=trends]').click();
  await page.locator('[data-day]').last().click();
  await expect(page.locator('#day-log')).toContainText('读书 <复习>');
  await page.locator('[data-day]').first().click();
  await expect(page.locator('#day-log')).toContainText('没有专注记录');
});

test('重评返回能看到两步文字，退出后清空', async ({page}) => {
  await seed(page);
  await page.locator('[data-tab=train]').click();
  await page.locator('#go-reappraisal').click();
  await page.locator('#ra-situation').fill('写作业到半夜');
  await page.locator('#ra-next').click();
  await page.locator('#ra-facts').fill('作业量比昨天多');
  await page.locator('#back').click();
  await expect(page.locator('#ra-situation')).toHaveValue('写作业到半夜');
  await page.locator('#ra-next').click();
  await expect(page.locator('#ra-facts')).toHaveValue('作业量比昨天多');
  await page.locator('[data-tab=train]').click();
  await page.locator('#go-reappraisal').click();
  await expect(page.locator('#ra-situation')).toHaveValue('');
});

test('睡前练习不把锁屏和几秒钟算作一整分钟', async ({page}) => {
  await seed(page);
  await page.locator('[data-tab=train]').click();
  await page.locator('#go-bedtime').click();
  await page.locator('.bt-breath').first().click();
  await page.clock.runFor(5000);
  await setHidden(page, true);
  await page.clock.fastForward(240_000);
  await setHidden(page, false);
  await expect(page.locator('#bt-resume')).toBeVisible();
  await page.locator('#bt-quit').click();
  await expect(page.locator('.closing')).toContainText('不足 1 分钟');
});

test('离开测量不生成分数，返回能重测', async ({page}) => {
  await seed(page);
  await page.locator('[data-tab=trends]').click();
  await page.locator('#tr-sart').click();
  await page.locator('#sart-start').click();
  await page.clock.runFor(1000);
  await setHidden(page, true);
  await page.clock.fastForward(100_000);
  await setHidden(page, false);
  await expect(page.locator('#sart-retry')).toBeVisible();
  await page.locator('#sart-skip').click();
  await expect(page.locator('#tr-sart')).toBeEnabled();
});
