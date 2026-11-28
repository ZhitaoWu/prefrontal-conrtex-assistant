import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

process.env.PLAYWRIGHT_BROWSERS_PATH ??= resolve('test-results/playwright-browsers');
const { chromium } = await import('@playwright/test');
const baseURL = process.env.WALK_BASE_URL ?? 'http://127.0.0.1:5173/';
const output = resolve('docs/reviews/2026-11-20');
const manifest = { baseURL, createdAt: new Date().toISOString(), audio: false, recordings: [], errors: [] };
mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const persist = () => writeFileSync(resolve(output, 'recording-manifest.json'), JSON.stringify(manifest, null, 2));

async function record(name, viewport, flow) {
  const destination = resolve('focusladder-' + name + '-2026-11-20.webm');
  if (existsSync(destination)) throw new Error('Refusing to overwrite ' + destination);
  const context = await browser.newContext({ locale: 'zh-CN', timezoneId: 'Asia/Shanghai', colorScheme: 'light',
    viewport, isMobile: name === 'mobile', hasTouch: name === 'mobile', recordVideo: { dir: resolve('test-results/recording-raw'), size: viewport } });
  const started = Date.now();
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  const entry = { name, path: destination, viewport, chapters: [], completed: false };
  manifest.recordings.push(entry);
  page.on('pageerror', error => manifest.errors.push({ name, type: 'pageerror', text: String(error) }));
  page.on('console', message => { if (message.type() === 'error') manifest.errors.push({ name, type: 'console', text: message.text() }); });
  const mark = async (label, slug) => {
    const screenshot = name + '-' + slug + '.png';
    entry.chapters.push({ second: Math.round((Date.now() - started) / 1000), label, screenshot });
    await page.screenshot({ path: resolve(output, screenshot), fullPage: true });
    persist(); console.log('[' + name + '] ' + label); await page.waitForTimeout(1800);
  };
  const tab = async label => {
    await page.locator('.tabbar').getByRole('button', { name: label, exact: true }).click();
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(500);
  };
  try { const result = await flow(page, mark, tab); entry.completed = true; return result; }
  finally { entry.durationSec = Math.round((Date.now() - started) / 1000); await context.close(); await page.video().saveAs(destination); persist(); }
}

async function desktop(page, mark, tab) {
  await page.goto(baseURL);
  await mark('首次欢迎与科学边界（全新存储）', '01-onboarding');
  await page.locator('#ob-next').click();
  for (const row of await page.locator('.rating-row').all()) {
    await row.getByRole('button', { name: '3', exact: true }).click(); await page.waitForTimeout(350);
  }
  await mark('三轴自评', '02-self-ratings'); await page.locator('#ob-next').click();
  await mark('90 秒基线测量说明', '03-baseline-instructions'); await page.locator('#sart-start').click();
  let lastTrial = '';
  const deadline = Date.now() + 115_000;
  while (await page.locator('#sart-progress').count()) {
    if (Date.now() > deadline) throw new Error('Baseline timeout');
    const progress = await page.locator('#sart-progress').textContent().catch(() => '');
    const digit = await page.locator('#sart-digit').textContent().catch(() => '');
    if (digit && progress !== lastTrial) {
      lastTrial = progress; await page.waitForTimeout(220); if (digit !== '3') await page.keyboard.press('Space');
    }
    await page.waitForTimeout(80);
  }
  await mark('基线真实完成（自动化演示作答，非用户能力数据）', '04-baseline-result');
  await page.locator('#sart-ok').click(); await page.locator('#ob-done').click();
  await mark('今日页：基线完成后仍提示今日未测量', '05-today');
  await page.locator('#f-sleep').selectOption('2'); await page.locator('#f-exercise').selectOption('1');
  await page.locator('#t-train').click(); await mark('今日训练按钮先到训练目录', '06-train');
  await page.locator('#go-ladder').click(); await mark('渐进档位', '07-levels');
  await page.locator('[data-level="1"]').click(); await mark('引导与实战模式', '08-modes');
  await page.locator('#mode-guided').click(); await mark('2 分钟训练（原速、无时间加速）', '09-guided');
  await page.locator('#rating').waitFor({ state: 'visible', timeout: 145_000 });
  await mark('完整训练与 10 秒闭合仪式后的自评', '10-rating');
  await page.locator('[data-rate="4"]').click(); await tab('今日');
  await mark('训练完成后的今日页', '11-completed-today'); await tab('趋势');
  await mark('首次使用后的趋势页', '12-trends');
  return page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')));
}

async function mobile(page, mark, tab, seed) {
  await page.addInitScript(state => localStorage.setItem('focusladder:state', JSON.stringify(state)), seed);
  await page.goto(baseURL);
  await mark('手机端今日页（合成历史数据）', '01-today');
  await page.mouse.wheel(0, 480); await mark('今日训练与行为计划', '02-today-plan');
  await tab('训练'); await mark('手机端训练目录', '03-train');
  await page.locator('#go-ladder').click(); await mark('手机端档位选择', '04-levels');
  await page.locator('[data-level="3"]').click(); await page.locator('#mode-real').click();
  await page.locator('#task-input').fill('演示：阅读两页书，记下一个要点');
  await mark('实战任务宣告', '05-real-task'); await page.locator('#start').click();
  await mark('实战计时与提前结束入口', '06-real-running');
  page.once('dialog', dialog => dialog.accept()); await page.locator('#quit').click();
  await page.locator('#rating').waitFor({ state: 'visible', timeout: 15_000 });
  await mark('提前结束仍保留记录，不清零', '07-abandoned'); await page.locator('[data-rate="3"]').click();
  await tab('情绪'); await mark('情绪工具目录', '08-emotion');
  await page.locator('#go-log').click(); await page.locator('[data-c]').first().click();
  await page.locator('[data-w]').first().click(); await page.locator('#note-input').fill('演示：等待时想刷视频，先觉察一下');
  await mark('情绪词与情境记录', '09-emotion-log'); await page.locator('#note-save').click();
  await tab('情绪'); await page.locator('#go-reappraisal').click();
  await page.locator('#ra-situation').fill('今天原本想阅读，却先刷了视频'); await page.locator('#ra-next').click();
  await page.locator('#ra-facts').fill('事实：刷了十分钟。解读：今天已经没有意义了。');
  await mark('重评练习：事实与解读', '10-reappraisal'); await page.locator('#ra-next').click();
  await page.locator('#ra-alt').fill('现在开始两分钟，今天依然能有一个小进展。'); await page.locator('#ra-next').click();
  await page.locator('#ra-future').fill('我更在意有没有重新开始，而不是那十分钟。'); await page.locator('#ra-done').click();
  await page.locator('#ra-f2').click(); await mark('重评收尾反馈', '11-reappraisal-complete'); await page.locator('#ra-finish').click();
  await page.locator('#urge-fab').click(); await mark('随时可用的冲动入口', '12-urge-before');
  await page.locator('#urge-overlay [data-v="8"]').click(); await mark('冲动冲浪呼吸引导', '13-urge-running');
  await page.waitForTimeout(7000); await page.locator('#surf-quit').click(); await page.locator('#urge-overlay [data-v="6"]').click();
  await tab('趋势'); await mark('14 天趋势（合成演示数据）', '14-trends');
  await page.mouse.wheel(0, 560); await mark('完成块数与冲动升降', '15-trends-detail');
  await tab('我的'); await mark('线索、计划与设置入口', '16-mine');
  await page.locator('#contract-text').scrollIntoViewIfNeeded(); await mark('长页面内的行为契约', '17-contract');
  await page.locator('#theme-select').selectOption('dark'); await mark('深色主题设置', '18-theme');
  await tab('今日'); await mark('手机端深色今日页', '19-dark-today'); await tab('训练');
  await page.locator('#go-bedtime').click(); await mark('睡前模式深色界面', '20-bedtime');
  await page.locator('#bt-lights').selectOption('23:30'); await page.locator('#bt-onething').fill('演示：明早先读两页书');
  await page.locator('#bt-save').click(); await mark('记录昨晚熄灯与明日一事', '21-bedtime-plan');
  await page.locator('.bt-breath[data-m="3"]').click(); await mark('4-7-8 睡前呼吸', '22-bedtime-breath'); await page.waitForTimeout(5000);
}

try {
  const seed = await record('desktop', { width: 1280, height: 900 }, desktop);
  writeFileSync(resolve(output, 'desktop-final-state.json'), JSON.stringify(seed, null, 2));
  const now = Date.now();
  seed.data.profile.ladderLevel = 3;
  seed.data.ladderSessions = Array.from({ length: 10 }, (_, index) => ({ id: 'demo-' + index, mode: index % 2 ? 'real' : 'guided',
    level: Math.min(3, 1 + Math.floor(index / 4)), plannedSec: 120, actualSec: 120, status: 'completed', rating: 3 + index % 2,
    startedAt: now - (13 - index) * 86400000, endedAt: now - (13 - index) * 86400000 + 120000 }));
  seed.data.sart = Array.from({ length: 10 }, (_, index) => ({ date: now - (13 - index) * 86400000,
    commissionErrors: 4 - Math.floor(index / 3), omissions: index % 3, goRtMs: 450 - index * 4, rtVariabilityMs: 120 - index * 3, score: 45 + index * 3 }));
  seed.data.emotionLogs = ['不耐烦', '疲惫', '担忧', '空虚', '挫败'].map((granular, index) => ({ ts: now - index * 86400000, coarse: '烦躁', granular }));
  seed.data.urgeSurfs = [{ ts: now - 86400000, urgeBefore: 8, urgeAfter: 4 }];
  seed.data.ifThenPlans = [{ id: 'demo-plan', trigger: '当我想无意识打开短视频', action: '我就先放下手机呼吸三次', active: true, createdAt: now - 864000000 }];
  seed.data.contract = { text: '演示约定：每天给真正想做的事两分钟', intensity: 'daily', createdAt: now - 86400000 };
  writeFileSync(resolve(output, 'mobile-demo-state.json'), JSON.stringify(seed, null, 2));
  await record('mobile', { width: 390, height: 844 }, (page, mark, tab) => mobile(page, mark, tab, seed));
} catch (error) {
  manifest.errors.push({ type: 'recording-failure', text: String(error) }); console.error(error); process.exitCode = 1;
} finally { persist(); await browser.close(); }
