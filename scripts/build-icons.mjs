// Run from the project root after changing src/brand.svg. Uses the existing Playwright browser.
import { chromium } from '@playwright/test';
import { mkdirSync, readFileSync } from 'node:fs';

const master = readFileSync('src/brand.svg', 'utf8');
const layers = 'android/res/drawable-xxxhdpi';
mkdirSync(layers, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const page = await browser.newPage();
  await page.setContent('<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>' + master);
  async function render(path, size, layer) {
    await page.setViewportSize({ width: size, height: size });
    await page.evaluate(part => {
      // Android uses a 108dp layer with a 72dp viewport. Keep the outer area for parallax.
      document.querySelector('svg').setAttribute('viewBox', part === 'mark' ? '-25 -25 150 150' : '0 0 100 100');
      for (const group of document.querySelectorAll('svg > g')) {
        group.style.display = !part || part === group.id ? '' : 'none';
      }
    }, layer);
    await page.screenshot({ path, omitBackground: true });
  }
  await render('public/icon-512.png', 512);
  await render('public/icon-192.png', 192);
  await render('public/apple-touch-icon.png', 180);
  await render(layers + '/sky.png', 432, 'landscape');
  await render(layers + '/steps.png', 432, 'mark');
} finally {
  await browser.close();
}
