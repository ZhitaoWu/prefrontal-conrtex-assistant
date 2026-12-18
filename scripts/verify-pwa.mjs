// PWA 冒烟验证：连 vite preview（生产构建），验证 SW 激活、manifest 与图标可访问
// 用法：npm run build && npm run preview（后台）&& node scripts/verify-pwa.mjs
import { chromium } from 'playwright';

const BASE = process.env.PWA_BASE_URL ?? 'http://localhost:4173/';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(15_000);
  page.on('pageerror', error => console.error('pageerror:', error.message));
  page.on('console', message => {
    if (message.type() === 'error') console.error('console:', message.text());
  });
  page.on('requestfailed', request => console.error('requestfailed:', request.url(), request.failure()?.errorText));
  await page.addInitScript(() => {
    if (localStorage.getItem('focusladder:state') != null) return;
    localStorage.setItem('focusladder:state', JSON.stringify({
      schemaVersion: 2,
      data: { profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' } },
    }));
  });
  await page.goto(BASE, { waitUntil: 'load' });

  // Service Worker 注册并接管页面（activate 中 clients.claim 后 controller 出现）
  await page.waitForFunction(
    () => navigator.serviceWorker.getRegistration().then(r => r?.active != null),
    null,
    { timeout: 15_000 },
  );
  await page.waitForFunction(() => navigator.serviceWorker.controller != null, null, { timeout: 15_000 });
  console.log('SW active: true');

  // manifest 可访问且字段完整
  const manifest = await page.evaluate(async () => await (await fetch('manifest.webmanifest')).json());
  if (manifest.name !== '专注阶梯' || manifest.display !== 'standalone') {
    throw new Error(`manifest 字段异常: ${JSON.stringify({ name: manifest.name, display: manifest.display })}`);
  }
  console.log(`manifest OK: ${manifest.name} / ${manifest.display} / ${manifest.icons.length} icons`);

  // 图标与离线回退资源可访问
  for (const asset of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
    const status = await page.evaluate(async (a) => (await fetch(a)).status, asset);
    if (status !== 200) throw new Error(`${asset} HTTP ${status}`);
    console.log(`${asset}: 200`);
  }

  await page.getByRole('button', { name: '今日', exact: true }).waitFor();
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await page.locator('summary').filter({ hasText: '环境清单' }).click();
  const firstAudit = page.locator('#audit-list input[type="checkbox"]').first();
  await firstAudit.check();
  const onlineWrite = await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem('focusladder:state') ?? '{}');
    return state.data.envAudit?.[0]?.done === true;
  });
  if (!onlineWrite) throw new Error('在线本地写入失败');

  // 首装资源必须被 SW 预缓存，而不是只剩下 HTML 外壳
  const cachedAppAssets = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    const cacheNames = await caches.keys();
    const keys = (await Promise.all(cacheNames.map(async name => (await caches.open(name)).keys()))).flat();
    return keys.some(request => /\.js(?:\?|$)/.test(request.url))
      && keys.some(request => /\.css(?:\?|$)/.test(request.url))
      && keys.some(request => /\/icon-512\.png(?:\?|$)/.test(request.url))
      && registration?.active != null;
  });
  if (!cachedAppAssets) throw new Error('入口 JS/CSS 未进入离线缓存');

  // 首次安装后断网重载：验证实际应用与交互，而不只看静态标题
  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await page.locator('summary').filter({ hasText: '环境清单' }).click();
  await page.locator('#audit-list input[type="checkbox"]').first().waitFor();
  const offlineWrite = page.locator('#audit-list input[type="checkbox"]').first();
  if (!await offlineWrite.isChecked()) throw new Error('在线写入未能在离线刷新后读取');
  await offlineWrite.uncheck();
  await page.reload({ waitUntil: 'load' });
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await page.locator('summary').filter({ hasText: '环境清单' }).click();
  await page.locator('#audit-list input[type="checkbox"]').first().waitFor();
  if (await page.locator('#audit-list input[type="checkbox"]').first().isChecked()) {
    throw new Error('离线写入未能在刷新后读取');
  }
  await page.context().setOffline(false);
  console.log('offline reload, rendered UI, and local write/read OK');

  console.log('PWA 验证全部通过 ✓');
} finally {
  await browser.close();
}
