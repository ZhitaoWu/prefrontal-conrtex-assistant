// 视觉冒烟截图：浅色今日页 / 深色今日页 / 训练夜空 / 手机视口
// 用法：dev server 运行中 → node scripts/screenshot.mjs
import { chromium } from 'playwright';

const BASE = process.env.SHOT_BASE_URL ?? 'http://localhost:5173/';
const OUT = process.env.SHOT_DIR ?? 'test-results/shots';
const STATE = {
  schemaVersion: 1,
  data: {
    profile: {
      onboarded: true, ladderLevel: 1, quietMode: 'rich',
      baseline: { sart: { date: 1, commissionErrors: 3, omissions: 2, goRtMs: 420, rtVariabilityMs: 90, score: 58 }, selfRatings: { focus: 2, emotion: 3, learning: 2 }, at: 1 },
    },
    ladderSessions: [{ id: 's1', mode: 'guided', level: 1, plannedSec: 120, actualSec: 120, status: 'completed', rating: 4, startedAt: Date.now() - 3600_000, endedAt: Date.now() - 3600_000 + 120_000 }],
    sart: [{ date: Date.now() - 3600_000, commissionErrors: 3, omissions: 2, goRtMs: 420, rtVariabilityMs: 90, score: 58 }],
    gonogo: [], emotionLogs: [
      { ts: Date.now() - 7200_000, coarse: '烦躁', granular: '易怒' },
      { ts: Date.now() - 7200_000, coarse: '低落', granular: '空虚' },
    ],
    urgeSurfs: [],
    ifThenPlans: [{ id: 'p1', trigger: '当我拿起手机想刷视频时', action: '我就先做三次深呼吸，再决定要不要刷', active: true, createdAt: Date.now() }],
    envAudit: [], contract: null,
    lapses: [{ ts: Date.now() - 86400_000, trigger: 'boredom' }],
    foundation: [], cues: [],
  },
};

const browser = await chromium.launch({ channel: 'msedge', headless: true });
async function shot(name, { theme, scheme, viewport, path }) {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.addInitScript(([state, t]) => {
    localStorage.setItem('focusladder:state', JSON.stringify(state));
    if (t) localStorage.setItem('focusladder:theme', t); else localStorage.removeItem('focusladder:theme');
  }, [STATE, theme]);
  await page.goto(BASE);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await ctx.close();
  console.log(`${name}.png ✓`);
}

await shot('today-light-desktop', { theme: 'light', scheme: 'light', viewport: { width: 720, height: 900 } });
await shot('today-dark-desktop', { theme: 'dark', scheme: 'dark', viewport: { width: 720, height: 900 } });
await shot('today-light-mobile', { theme: 'light', scheme: 'light', viewport: { width: 390, height: 844 } });

// 训练夜空（进入第 1 档引导模式）
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' });
const page = await ctx.newPage();
await page.addInitScript(([state]) => {
  localStorage.setItem('focusladder:state', JSON.stringify(state));
  localStorage.removeItem('focusladder:theme');
}, [STATE]);
await page.goto(BASE);
await page.waitForTimeout(400);
await page.getByRole('button', { name: '训练', exact: true }).click();
await page.getByRole('button', { name: '进入专注阶梯' }).click();
await page.getByRole('button', { name: /第 1 档/ }).click();
await page.getByRole('button', { name: /引导模式 · 呼吸锚定/ }).click();
await page.waitForTimeout(1600);
await page.screenshot({ path: `${OUT}/training-night.png` });
console.log('training-night.png ✓');
await ctx.close();

// 趋势页（sparkline 渐变面积）
const ctxT = await browser.newContext({ viewport: { width: 390, height: 900 }, colorScheme: 'light' });
const pageT = await ctxT.newPage();
await pageT.addInitScript(([state]) => {
  localStorage.setItem('focusladder:state', JSON.stringify(state));
  localStorage.removeItem('focusladder:theme');
}, [STATE]);
await pageT.goto(BASE);
await pageT.waitForTimeout(400);
await pageT.getByRole('button', { name: '趋势', exact: true }).click();
await pageT.waitForTimeout(400);
await pageT.screenshot({ path: `${OUT}/trends.png` });
console.log('trends.png ✓');
await ctxT.close();

// 睡前模式视图
const ctxB = await browser.newContext({ viewport: { width: 390, height: 900 }, colorScheme: 'light' });
const pageB = await ctxB.newPage();
await pageB.addInitScript(([state]) => {
  localStorage.setItem('focusladder:state', JSON.stringify(state));
  localStorage.removeItem('focusladder:theme');
}, [STATE]);
await pageB.goto(BASE);
await pageB.waitForTimeout(400);
await pageB.getByRole('button', { name: '训练', exact: true }).click();
await pageB.getByRole('button', { name: '进入睡前模式' }).click();
await pageB.waitForTimeout(400);
await pageB.screenshot({ path: `${OUT}/bedtime.png` });
console.log('bedtime.png ✓');
await ctxB.close();

await browser.close();
