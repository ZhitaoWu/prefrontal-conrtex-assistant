// Edge 多角度联调轮：手机仿真视口 + 触摸 + 深色模式 + 新功能全走查
// 用法：npm run dev（后台）&& node scripts/walkthrough-mobile.mjs
// 输出：test-results/walkthrough-mobile/*.png + issues.md
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.WALK_BASE_URL ?? 'http://localhost:5173/';
const OUT = 'test-results/walkthrough-mobile';
mkdirSync(OUT, { recursive: true });

const issues = [];
function attach(page, tag) {
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      issues.push(`[${tag}] console.${msg.type()}: ${msg.text().slice(0, 200)}`);
    }
  });
  page.on('pageerror', (err) => issues.push(`[${tag}] PAGEERROR: ${String(err).slice(0, 200)}`));
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

// 空状态注入
const EMPTY = {
  schemaVersion: 2,
  data: {
    profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
    ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
    ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [], cues: [],
  },
};
async function inject(page, state, theme = '') {
  await page.addInitScript(([s, t]) => {
    localStorage.setItem('focusladder:state', JSON.stringify(s));
    if (t) localStorage.setItem('focusladder:theme', t); else localStorage.removeItem('focusladder:theme');
  }, [state, theme]);
}

// ---------- A. 手机视口 · 全新用户完整旅程（触摸路径） ----------
{
  const tag = 'A-新用户手机旅程';
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    deviceScaleFactor: 3,
  });
  const page = await ctx.newPage();
  attach(page, tag);
  await page.goto(BASE);
  await page.waitForTimeout(600);
  await shot(page, `${tag}-01-欢迎页`);
  await page.getByRole('button', { name: /下一步 · 建立基线/ }).click();
  await shot(page, `${tag}-02-自评(手机)`);
  for (const row of await page.locator('.rating-row').all()) {
    await row.getByRole('button', { name: '2' }).click();
  }
  await page.getByRole('button', { name: /下一步 · 基线测量/ }).click();
  await page.getByRole('button', { name: '开始' }).click();
  await page.waitForTimeout(2000);
  await shot(page, `${tag}-03-SART触摸(手机)`);
  // 触摸作答（tap 而非空格）
  for (let i = 0; i < 4; i++) {
    await page.locator('.train-fullscreen').first().tap().catch(() => {});
    await page.waitForTimeout(500);
  }
  await page.locator('#sart-quit').tap().catch(() => page.locator('#sart-quit').click());
  await shot(page, `${tag}-04-未完成路径`);
  await page.getByRole('button', { name: '重新测量' }).click();
  await page.waitForTimeout(1200);
  // 认真触摸作答 45 次（>50%）
  for (let i = 0; i < 45; i++) {
    await page.locator('.train-fullscreen').first().tap().catch(() => {});
    await page.waitForTimeout(1150);
  }
  await page.locator('#sart-quit').tap().catch(() => page.locator('#sart-quit').click());
  await shot(page, `${tag}-05-触摸作答报告`);
  const rtZero = (await page.locator('body').textContent()).includes('反应时波动：0 ms');
  if (rtZero) issues.push(`[${tag}] 触摸作答 45 次后反应时仍为 0——触摸路径疑似失效`);
  await page.getByRole('button', { name: '好的' }).click();
  await page.getByRole('button', { name: '开始使用' }).click();
  await page.waitForTimeout(500);
  await shot(page, `${tag}-06-今日页(手机)`);
  await ctx.close();
}

// ---------- B. 手机视口 · 睡前模式新流程全走查 ----------
{
  const tag = 'B-睡前手机全流程';
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  });
  const page = await ctx.newPage();
  attach(page, tag);
  await inject(page, EMPTY);
  await page.goto(BASE);
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '训练', exact: true }).click();
  await shot(page, `${tag}-01-训练tab(睡前卡)`);
  await page.getByRole('button', { name: '进入睡前模式' }).click();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-02-睡前首页`);
  // 默认建议
  const adviceText = await page.getByText('今晚建议').textContent();
  if (!adviceText.includes('22:30')) issues.push(`[${tag}] 默认建议异常: ${adviceText}`);
  // 记录昨晚 → 递进
  await page.locator('#bt-lights').selectOption('23:30');
  await page.waitForTimeout(400);
  const after = await page.getByText('今晚建议').textContent();
  if (!after.includes('23:20')) issues.push(`[${tag}] 递进建议异常: ${after}`);
  await shot(page, `${tag}-03-递进建议2310`);
  // 明日一事
  await page.locator('#bt-onething').fill('把周报写完');
  await page.getByRole('button', { name: '写好了，放下' }).tap();
  await shot(page, `${tag}-04-明日一事已放下`);
  // 4-7-8 呼吸（3 分钟）→ 相位文字 → 提前结束
  await page.getByRole('button', { name: '3 分钟' }).tap();
  await page.waitForTimeout(2600);
  await shot(page, `${tag}-05-478呼吸中(相位文字)`);
  const phase = await page.locator('#bt-phase').textContent();
  if (!phase.includes('吸') && !phase.includes('屏') && !phase.includes('呼')) issues.push(`[${tag}] 相位文字异常: "${phase}"`);
  await page.locator('#bt-quit').tap().catch(() => page.locator('#bt-quit').click());
  await shot(page, `${tag}-06-呼吸结束晚安`);
  await page.getByRole('button', { name: '晚安' }).tap();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-07-返回训练主页`);
  await ctx.close();
}

// ---------- C. 手机视口 · 冲动冲浪新退出 + 失手闭环 + 情绪情境 ----------
{
  const tag = 'C-冲动与失手手机';
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  });
  const page = await ctx.newPage();
  attach(page, tag);
  await inject(page, EMPTY);
  await page.goto(BASE);
  await page.waitForTimeout(500);
  // 冲动冲浪：退出按钮
  await page.getByRole('button', { name: '我现在就想刷' }).tap();
  await shot(page, `${tag}-01-冲浪首屏(退出钮)`);
  await page.getByRole('button', { name: '8' }).tap();
  await page.waitForTimeout(1800);
  await shot(page, `${tag}-02-冲浪中(结束钮)`);
  await page.getByRole('button', { name: '结束' }).tap();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-03-结束自评`);
  await page.getByRole('button', { name: '2', exact: true }).tap();
  await page.waitForTimeout(400);
  const overlayGone = await page.locator('#urge-overlay').count() === 0;
  if (!overlayGone) issues.push(`[${tag}] 冲浪完成后 overlay 未关闭`);
  // 失手闭环
  await page.getByRole('button', { name: '我的', exact: true }).tap();
  await page.getByRole('button', { name: '压力' }).tap();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-04-失手闭环反馈`);
  await page.getByRole('button', { name: '现在练 2 分钟' }).tap();
  await page.waitForTimeout(400);
  const jumped = await page.getByRole('button', { name: '进入专注阶梯' }).isVisible();
  if (!jumped) issues.push(`[${tag}] 失手跳转训练失败`);
  // 情绪 note 流程
  await page.getByRole('button', { name: '情绪', exact: true }).tap();
  await page.getByRole('button', { name: '记一笔' }).tap();
  await page.getByRole('button', { name: '焦虑', exact: true }).tap();
  await page.getByRole('button', { name: '坐立不安' }).tap();
  await page.waitForTimeout(300);
  await shot(page, `${tag}-05-情境输入(新增)`);
  await page.locator('#note-input').fill('明天要汇报，心里发紧');
  await page.getByRole('button', { name: '记下' }).tap();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-06-记录完成`);
  await ctx.close();
}

// ---------- D. 深色模式 · 手机全 tab + 桌面趋势 ----------
{
  const tag = 'D-深色模式';
  const DAY = 86_400_000;
  const now = Date.now();
  const rich = {
    ...EMPTY,
    data: {
      ...EMPTY.data,
      profile: { onboarded: true, ladderLevel: 3, quietMode: 'fading', feedbackOverride: 'quiet' },
      ladderSessions: [1, 2, 3].map(d => ({ id: `s${d}`, mode: 'guided', level: d, plannedSec: 120, actualSec: 120, status: 'completed', rating: 4, startedAt: now - d * DAY, endedAt: now - d * DAY + 120_000 })),
      sart: [{ date: now - DAY, commissionErrors: 2, omissions: 1, goRtMs: 410, rtVariabilityMs: 70, score: 82 }],
      emotionLogs: [{ ts: now - DAY, coarse: '平静', granular: '踏实' }, { ts: now - DAY, coarse: '烦躁', granular: '易怒' }],
      urgeSurfs: [{ ts: now - DAY, urgeBefore: 8, urgeAfter: 3 }, { ts: now - 2 * DAY, urgeBefore: 7, urgeAfter: 4 }],
      lapses: [{ ts: now - 2 * DAY, trigger: 'boredom' }],
      bedtimeLogs: [{ date: '2026-11-10', actualLightsOut: '23:30' }],
      cues: [{ id: 'c1', name: '抖音' }, { id: 'c2', name: 'B站' }, { id: 'c3', name: '小红书' }, { id: 'c4', name: '微博' }],
      ifThenPlans: [{ id: 'p1', trigger: '当我拿起手机想刷视频时', action: '我就先做三次深呼吸，再决定要不要刷', active: true, createdAt: now }],
    },
  };
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
  });
  const page = await ctx.newPage();
  attach(page, tag);
  await inject(page, rich, 'dark');
  await page.goto(BASE);
  await page.waitForTimeout(600);
  await shot(page, `${tag}-01-今日页(深色手机)`);
  await page.getByRole('button', { name: '趋势', exact: true }).tap();
  await page.waitForTimeout(500);
  await shot(page, `${tag}-02-趋势(深色·冲动升降卡)`);
  const surfCard = await page.getByText('冲动升降').isVisible().catch(() => false);
  if (!surfCard) issues.push(`[${tag}] 冲动升降卡未显示`);
  await page.getByRole('button', { name: '我的', exact: true }).tap();
  await page.waitForTimeout(300);
  await shot(page, `${tag}-03-我的(深色·导入按钮)`);
  const importBtn = await page.getByRole('button', { name: '导入备份' }).isVisible();
  if (!importBtn) issues.push(`[${tag}] 导入按钮未显示`);
  // 完成反馈设置项
  const fb = await page.getByText('完成反馈').isVisible().catch(() => false);
  if (!fb) issues.push(`[${tag}] 完成反馈设置未显示`);
  await ctx.close();
}

// ---------- E. 桌面视口 · 导入导出 + 白话文案抽查 ----------
{
  const tag = 'E-桌面新功能';
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  attach(page, tag);
  await inject(page, EMPTY, 'light');
  await page.goto(BASE);
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await shot(page, `${tag}-01-我的(桌面)`);
  // 白话文案：不再有裸露的 SART/No-Go；导入按钮在"我的"页内检查
  const mainText = await page.locator('main').textContent();
  if (/SART|No-Go/.test(mainText)) issues.push(`[${tag}] "我的"页仍有裸露术语`);
  const importBtn = await page.getByRole('button', { name: '导入备份' }).isVisible();
  if (!importBtn) issues.push(`[${tag}] 导入按钮缺失`);
  // 状态测量卡（today）
  await page.getByRole('button', { name: '今日', exact: true }).click();
  const todayText = await page.locator('main').textContent();
  if (/SART/.test(todayText)) issues.push(`[${tag}] 今日页仍有裸露 SART 术语`);
  await shot(page, `${tag}-02-今日页白话文案`);
  await ctx.close();
}

await browser.close();
writeFileSync(`${OUT}/issues.md`, issues.length === 0
  ? '# 联调问题清单\n\n全程无 console error/warning、无页面异常。\n'
  : `# 联调问题清单\n\n共 ${issues.length} 条：\n\n${issues.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n`);
console.log(`联调完成：截图入 ${OUT}/，问题 ${issues.length} 条`);
if (issues.length > 0) console.log(issues.join('\n'));
