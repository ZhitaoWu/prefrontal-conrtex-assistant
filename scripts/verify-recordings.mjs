import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const results = [];
try {
  for (const item of [{ name: 'desktop', times: [5, 115, 245] }, { name: 'mobile', times: [3, 36, 68] }]) {
    const page = await browser.newPage({ viewport: { width: item.name === 'desktop' ? 1280 : 390, height: item.name === 'desktop' ? 900 : 844 } });
    await page.goto(process.env.WALK_BASE_URL ?? 'http://127.0.0.1:5173/');
    await page.evaluate(name => {
      document.body.innerHTML = '';
      const video = document.createElement('video');
      video.controls = true; video.muted = true; video.style.width = '100%';
      video.src = '/focusladder-' + name + '-2026-11-20.webm'; document.body.appendChild(video);
    }, item.name);
    await page.waitForFunction(() => document.querySelector('video').readyState >= 2);
    const metadata = await page.locator('video').evaluate(video => ({ durationSec: video.duration, width: video.videoWidth, height: video.videoHeight }));
    for (const second of item.times) {
      await page.locator('video').evaluate(async (video, second) => {
        video.currentTime = second;
        await new Promise(resolve => video.addEventListener('seeked', resolve, { once: true }));
      }, second);
      const frame = await page.locator('video').evaluate(video => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        canvas.getContext('2d').drawImage(video, 0, 0);
        return canvas.toDataURL('image/png').split(',')[1];
      });
      writeFileSync(resolve('docs/reviews/2026-11-20', 'video-' + item.name + '-' + second + '.png'), Buffer.from(frame, 'base64'));
    }
    results.push({ name: item.name, ...metadata, seekVerified: item.times });
    await page.close();
  }
  writeFileSync(resolve('docs/reviews/2026-11-20/video-validation.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results, null, 2));
} finally { await browser.close(); }
