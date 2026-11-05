// PWA 冒烟验证：连 vite preview（生产构建），验证 SW 激活、manifest 与图标可访问
// 用法：npm run build && npm run preview（后台）&& node scripts/verify-pwa.mjs
import { chromium } from 'playwright';

const BASE = process.env.PWA_BASE_URL ?? 'http://localhost:4173/';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  await page.goto(BASE, { waitUntil: 'load' });

  // Service Worker 注册并接管页面（activate 中 clients.claim 后 controller 出现）
  await page.waitForFunction(
    () => navigator.serviceWorker.getRegistration().then(r => r?.active != null),
    null,
    { timeout: 15_000 },
  );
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

  // 离线可用性：断网后重新加载，页面仍可渲染（SW 回退 index.html）
  await page.context().setOffline(true);
  await page.reload({ waitUntil: 'load' });
  const offlineTitle = await page.title();
  await page.context().setOffline(false);
  if (!offlineTitle.includes('专注阶梯')) throw new Error(`离线加载失败: "${offlineTitle}"`);
  console.log(`offline reload OK: "${offlineTitle}"`);

  console.log('PWA 验证全部通过 ✓');
} finally {
  await browser.close();
}
