import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const output = resolve('docs/reviews/2026-11-20');
mkdirSync(output, { recursive: true });
const baseURL = process.env.WALK_BASE_URL ?? 'http://127.0.0.1:5173/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [];
const bootstrap = await browser.newPage();
await bootstrap.goto(baseURL);
const empty = await bootstrap.evaluate(async () => {
  const { defaultState } = await import('/src/core/store.ts');
  const data = defaultState(); data.profile.onboarded = true;
  return { schemaVersion: 2, data };
});
await bootstrap.close();

async function scenario(id, run, mutate = () => {}, options = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai', ...options });
  const state = structuredClone(empty); mutate(state.data);
  await context.addInitScript(seed => {
    if (!localStorage.getItem('focusladder:state')) localStorage.setItem('focusladder:state', JSON.stringify(seed));
  }, state);
  const page = await context.newPage(); page.setDefaultTimeout(8000);
  const errors = []; page.on('pageerror', error => errors.push(String(error)));
  const shot = slug => page.screenshot({ path: resolve(output, 'audit-' + id + '-' + slug + '.png'), fullPage: true });
  const tab = label => page.locator('.tabbar').getByRole('button', { name: label, exact: true }).click();
  try {
    await page.goto(baseURL);
    const evidence = await run({ page, context, shot, tab, errors });
    results.push({ id, ...evidence, errors }); console.log(id + ': ' + JSON.stringify(evidence));
  } catch (error) { results.push({ id, auditError: String(error), errors }); console.error(id, error); process.exitCode = 1; }
  finally { await context.close(); writeFileSync(resolve(output, 'audit-results.json'), JSON.stringify(results, null, 2)); }
}

try {
  await scenario('01-shape-validation', async ({ page, errors, shot }) => {
    const validation = await page.evaluate(async () => {
      const { importJson } = await import('/src/core/store.ts');
      const candidates = [
        { app: 'focusladder', version: 2, data: { ladderSessions: 'not-an-array' } },
        { app: 'focusladder', version: 2, data: { profile: { ladderLevel: 999 } } },
        { app: 'focusladder', version: -1, data: [] },
      ];
      return candidates.map(payload => ({ payload, accepted: importJson(JSON.stringify(payload)) !== null }));
    });
    await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('focusladder:state'));
      state.data.ladderSessions = 'not-an-array'; localStorage.setItem('focusladder:state', JSON.stringify(state));
    });
    await page.reload(); await page.waitForTimeout(300); await shot('crash');
    return { reproduced: validation.every(item => item.accepted) && errors.length > 0, validation, mainText: await page.locator('main').innerText() };
  });

  await scenario('02-import-markup', async ({ page, tab, shot }) => {
    await tab('我的');
    const payload = structuredClone(empty);
    payload.data.envAudit[0].title = '<strong id="review-import-marker">导入内容被当作 HTML 渲染</strong>';
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#import-file').setInputFiles({ name: 'harmless-audit.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ app: 'focusladder', version: 2, data: payload.data })) });
    await page.locator('#review-import-marker').waitFor(); await shot('markup');
    return { reproduced: await page.locator('#review-import-marker').count() === 1, probe: 'Harmless strong element; no executable payload was used.' };
  });

  await scenario('03-backup-dismissal', async ({ page }) => {
    await page.evaluate(() => localStorage.setItem('focusladder:backup', 'audit-original-backup'));
    await page.reload(); await page.locator('#notice-dismiss').click();
    const remaining = await page.evaluate(() => localStorage.getItem('focusladder:backup'));
    return { reproduced: remaining === null, remaining };
  });

  await scenario('04-baseline-today', async ({ page, shot }) => {
    const text = await page.locator('#t-sart').innerText(); await shot('not-counted');
    return { reproduced: text === '开始测量', todayMeasurementButton: text };
  }, data => { data.profile.baseline = { sart: { date: Date.now(), commissionErrors: 1, omissions: 1, goRtMs: 400, rtVariabilityMs: 30, score: 82 }, selfRatings: { focus: 3, emotion: 3, learning: 3 }, at: Date.now() }; });

  await scenario('05-partial-measurement', async ({ page, tab, shot }) => {
    await page.clock.install(); await tab('趋势'); await page.locator('#tr-sart').click(); await page.locator('#sart-start').click();
    await page.clock.runFor(46_000); const progress = await page.locator('#sart-progress').innerText();
    await page.locator('#sart-quit').click(); await shot('accepted');
    const count = await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')).data.sart.length);
    return { reproduced: count === 1, progress, storedMeasurements: count, simulatedTime: true };
  });

  await scenario('06-idle-gonogo', async ({ page, tab, shot }) => {
    await page.clock.install(); await tab('训练'); await page.locator('#go-gonogo').click(); await page.locator('[data-n="60"]').click();
    await page.clock.runFor(135_000); await shot('false-success');
    const recorded = await page.evaluate(() => JSON.parse(localStorage.getItem('focusladder:state')).data.gonogo.at(-1));
    return { reproduced: recorded?.nogoAccuracy === 1 && recorded?.omissions === 45 && recorded?.stimMs === 900, recorded, actualPresentedStimMs: 1000, simulatedTime: true };
  });

  await scenario('07-bedtime-draft', async ({ page, tab, shot }) => {
    await tab('训练'); await page.locator('#go-bedtime').click();
    await page.locator('#bt-onething').fill('尚未保存的明日任务'); await page.locator('#bt-lights').selectOption('23:30');
    const value = await page.locator('#bt-onething').inputValue(); await shot('draft-lost');
    return { reproduced: value === '', value };
  });

  await scenario('08-active-plans', async ({ page, shot }) => {
    const text = await page.locator('main').innerText(); await shot('first-only');
    return { reproduced: text.includes('第一条触发') && !text.includes('第二条触发'), visiblePlans: text.includes('第二条触发') ? 2 : 1, enabledPlans: 2 };
  }, data => { data.ifThenPlans = ['第一条触发', '第二条触发'].map((trigger, index) => ({ id: 'plan-' + index, trigger, action: '执行动作', active: true, createdAt: Date.now() })); });

  await scenario('09-modal-focus', async ({ page, shot }) => {
    await page.locator('#urge-fab').click();
    const initialFocus = await page.evaluate(() => ({ id: document.activeElement?.id, inside: !!document.activeElement?.closest('#urge-overlay') }));
    await page.keyboard.press('Tab'); const nextFocus = await page.evaluate(() => ({ tag: document.activeElement?.tagName, text: document.activeElement?.textContent, inside: !!document.activeElement?.closest('#urge-overlay') }));
    await shot('focus'); return { reproduced: !initialFocus.inside, initialFocus, nextFocus };
  });

  await scenario('10-narrow-layout', async ({ page, tab, shot }) => {
    await tab('趋势'); const trends = await page.evaluate(() => ({ viewport: innerWidth, width: document.documentElement.scrollWidth }));
    await shot('trends-320'); await tab('我的');
    const mine = await page.evaluate(() => ({ viewport: innerWidth, width: document.documentElement.scrollWidth,
      cueInputRight: document.querySelector('#cue-input').getBoundingClientRect().right,
      addButtonRight: document.querySelector('#cue-add').getBoundingClientRect().right }));
    await shot('mine-320'); return { reproduced: trends.width > trends.viewport || mine.width > mine.viewport, trends, mine };
  }, () => {}, { viewport: { width: 320, height: 740 } });

  await scenario('11-boredom-exit', async ({ page, tab, shot }) => {
    await tab('情绪'); await page.locator('#go-boredom').click(); await page.locator('[data-s="180"]').click();
    const buttons = await page.locator('.train-fullscreen button').count(); await page.keyboard.press('Escape');
    const stillRunning = await page.locator('#blank-timer').count() > 0; await shot('no-exit');
    return { reproduced: buttons === 0 && stillRunning, buttons, escapeExits: !stillRunning };
  });

  await scenario('12-action-routing', async ({ page, tab }) => {
    await page.locator('#t-sart').click();
    const measurementNeedsAnotherClick = await page.locator('#tr-sart').count() === 1 && await page.locator('#sart-start').count() === 0;
    await tab('今日'); await page.locator('#t-train').click();
    return { reproduced: measurementNeedsAnotherClick && await page.locator('#go-ladder').count() === 1, measurementNeedsAnotherClick,
      trainButtonOpensDirectory: await page.locator('#go-ladder').count() === 1 };
  });

  await scenario('13-surf-increase-copy', async ({ page, tab, shot }) => {
    await tab('趋势'); const text = await page.locator('main').innerText(); await shot('negative-drop');
    return { reproduced: text.includes('平均降了') && text.includes('-4.0') && text.includes('浪会落下去'), trendText: text.match(/冲动强度平均[^。]+。/u)?.[0] };
  }, data => { data.urgeSurfs = [{ ts: Date.now(), urgeBefore: 2, urgeAfter: 6 }]; });

  await scenario('14-zero-baseline', async ({ page, tab, shot }) => {
    await tab('趋势'); const text = await page.locator('main').innerText(); await shot('placeholder-zero');
    return { reproduced: text.includes('基线 0'), hasZeroBaselineLabel: text.includes('基线 0') };
  }, data => {
    data.profile.baseline = { sart: { date: 0, commissionErrors: 0, omissions: 0, goRtMs: 0, rtVariabilityMs: 0, score: 0 }, selfRatings: { focus: 3, emotion: 3, learning: 3 }, at: Date.now() };
    data.emotionLogs = [{ ts: Date.now(), coarse: '烦躁', granular: '不耐烦' }];
  });

  const context = await browser.newContext(); const page = await context.newPage(); const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto('http://127.0.0.1:4173/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  const cached = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async name => (await (await caches.open(name)).keys()).map(request => request.url)))).flat());
  await context.setOffline(true); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(600);
  const offline = { title: await page.title(), appText: await page.locator('#app').innerText(), errors, cached };
  await page.screenshot({ path: resolve(output, 'audit-15-first-offline.png') });
  results.push({ id: '15-first-offline', reproduced: offline.appText.length === 0, ...offline });
  await context.close();
} finally {
  writeFileSync(resolve(output, 'audit-results.json'), JSON.stringify(results, null, 2)); await browser.close();
}
