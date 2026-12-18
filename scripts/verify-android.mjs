// Smoke-test the shipped HTML in Edge. Android's picker and lifecycle still need a device.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const apk = resolve(`release/android/FocusLadder-${version}.apk`);
const work = mkdtempSync(resolve('.android-local/check-'));
execFileSync('jar', ['xf', apk, 'assets/index.html'], { cwd: work });
const html = readFileSync(join(work, 'assets/index.html'));
const origin = 'https://appassets.androidplatform.net/';
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const context = await browser.newContext({ offline: true, viewport: { width: 360, height: 740 } });
  const failures = [];
  await context.route('**/*', route => {
    if (route.request().url() === origin && route.request().isNavigationRequest()) {
      return route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' });
    }
    failures.push(route.request().url());
    return route.abort();
  });
  context.on('page', page => page.on('pageerror', error => failures.push(error.message)));
  context.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  await context.addInitScript(() => {
    window.FocusLadderFiles = { saveJson(name, contents) { window.backup = { name, contents }; } };
  });
  const first = await context.newPage();
  await first.goto(origin);
  await expect(first.locator('#t-train')).toBeInViewport();
  await first.locator('#t-train').click();
  await expect(first.locator('#timer')).toBeVisible();
  first.once('dialog', dialog => dialog.accept());
  await first.locator('#quit').click();
  await first.locator('#finish').click();
  await first.locator('[data-tab=mine]').click();
  await first.locator('#backup > summary').click();
  await expect(first.getByText(/卸载或清除应用数据/)).toBeVisible();
  await first.locator('#contract > summary').click();
  await first.locator('#contract-text').fill('读两页书');
  await first.locator('#contract-save').click();
  await first.close();

  const page = await context.newPage();
  await page.goto(origin);
  await page.locator('[data-tab=mine]').click();
  await page.locator('#contract > summary').click();
  const contract = page.locator('#contract-text');
  await expect(contract).toHaveValue('读两页书');
  await page.locator('#backup > summary').click();
  await page.locator('#export-btn').click();
  const { name, contents } = await page.evaluate(() => window.backup);
  expect(name).toMatch(/^focusladder-backup-.*\.json$/);
  expect(JSON.parse(contents).data.contract.text).toBe('读两页书');
  await contract.fill('另一条记录');
  await page.locator('#contract-save').click();
  const file = { name, mimeType: 'application/json', buffer: Buffer.from(contents) };
  for (const accept of [false, true]) {
    const confirmation = page.waitForEvent('dialog');
    await page.locator('#import-file').setInputFiles(file);
    const dialog = await confirmation;
    if (accept) await dialog.accept();
    else await dialog.dismiss();
    if (accept) await expect(contract).toHaveValue('读两页书');
    else await expect(contract).toHaveValue('另一条记录');
  }
  await page.reload();
  await page.locator('[data-tab=mine]').click();
  await expect(contract).toHaveValue('读两页书');
  expect(failures).toEqual([]);
  console.log('APK 页面通过：离线首开、保存重开、导出、取消与确认恢复、重载、无外部请求。');
} finally {
  await browser.close();
}
