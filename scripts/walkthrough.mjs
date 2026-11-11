// 多角色浏览器走查：真实交互流 + console/pageerror 全程捕获 + 截图
// 用法：npm run build && npx vite preview（后台）&& node scripts/walkthrough.mjs
// 输出：test-results/walkthrough/{角色}-*.png + issues.md（错误清单）
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.WALK_BASE_URL ?? 'http://localhost:4173/';
const OUT = 'test-results/walkthrough';
mkdirSync(OUT, { recursive: true });

const issues = [];
function attach(page, tag) {
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      issues.push(`[${tag}] console.${msg.type()}: ${msg.text().slice(0, 300)}`);
    }
  });
  page.on('pageerror', (err) => {
    issues.push(`[${tag}] PAGEERROR: ${String(err).slice(0, 300)}`);
  });
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png` });

// ---------- 角色 1：全新用户（首跳引导全程） ----------
{
  const tag = 'new-user';
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  attach(page, tag);
  await page.goto(BASE);
  await page.waitForTimeout(600);
  await shot(page, `${tag}-01-欢迎与依据`);
  await page.getByRole('button', { name: /下一步 · 建立基线/ }).click();
  await shot(page, `${tag}-02-三轴自评`);
  for (const row of await page.locator('.rating-row').all()) {
    await row.getByRole('button', { name: '2' }).click();
  }
  await page.getByRole('button', { name: /下一步 · 基线测量/ }).click();
  await shot(page, `${tag}-03-SART说明`);
  await page.getByRole('button', { name: '开始' }).click();
  await page.waitForTimeout(3000);
  await shot(page, `${tag}-04-SART进行中`);
  // 模拟真实用户：非3按空格几次（可能按错3）
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
  }
  await page.locator('#sart-quit').click();
  await shot(page, `${tag}-05-基线中断`);
  // 修复后：提前退出走"未完成"路径 → 稍后再说（基线留空也允许进入）
  await page.getByRole('button', { name: '稍后再说' }).click();
  await page.getByRole('button', { name: '开始使用' }).click();
  await page.waitForTimeout(500);
  await shot(page, `${tag}-06-今日页`);
  // 新用户第一个训练：选引导模式后立刻返回（探索行为）
  await page.getByRole('button', { name: '开始今日训练' }).click();
  await page.getByRole('button', { name: '进入专注阶梯' }).click();
  await page.getByRole('button', { name: /第 1 档/ }).click();
  await shot(page, `${tag}-07-模式选择`);
  // 探索：返回档位再重进（真实用户的犹豫行为）
  await page.getByRole('button', { name: '返回档位' }).click();
  await page.getByRole('button', { name: /第 1 档/ }).click();
  await page.getByRole('button', { name: /引导模式/ }).click();
  await page.waitForTimeout(2500);
  await shot(page, `${tag}-08-训练启动`);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: '提前结束' }).click();
  await page.waitForTimeout(12000); // 闭合仪式 10 秒（真实等待，检查倒计时工作）
  await shot(page, `${tag}-09-闭合仪式后自评`);
  await ctx.close();
}

// ---------- 角色 2：重度 7 天用户（数据丰富后的全 tab 走查） ----------
{
  const tag = 'heavy-user';
  const DAY = 86_400_000;
  const now = Date.now();
  const mkSessions = [];
  for (let d = 6; d >= 0; d--) {
    mkSessions.push({
      id: `s${d}`, mode: d % 2 === 0 ? 'guided' : 'real', level: Math.min(7, 1 + Math.floor((6 - d) / 2)),
      plannedSec: 120, actualSec: 120, status: 'completed', rating: 3 + (d % 2),
      taskNote: d % 2 === 0 ? undefined : '读文献',
      startedAt: now - d * DAY, endedAt: now - d * DAY + 120_000,
    });
  }
  const state = {
    schemaVersion: 2,
    data: {
      profile: {
        onboarded: true, ladderLevel: 4, quietMode: 'fading',
        baseline: { sart: { date: now - 7 * DAY, commissionErrors: 6, omissions: 4, goRtMs: 430, rtVariabilityMs: 120, score: 34 }, selfRatings: { focus: 2, emotion: 2, learning: 2 }, at: now - 7 * DAY },
      },
      ladderSessions: mkSessions,
      sart: [6, 4, 6, 5, 7, 5, 6].map((score, d) => ({ date: now - (6 - d) * DAY, commissionErrors: 8 - score / 2, omissions: 2, goRtMs: 430 - d * 4, rtVariabilityMs: 120 - d * 5, score: score * 8 })),
      gonogo: [{ date: now - 2 * DAY, nogoAccuracy: 0.72, goRtMs: 460, falseAlarms: 5, omissions: 1, stimMs: 1000 }],
      emotionLogs: [
        { ts: now - 6 * DAY, coarse: '烦躁', granular: '易怒' }, { ts: now - 5 * DAY, coarse: '低落', granular: '空虚' },
        { ts: now - 4 * DAY, coarse: '焦虑', granular: '担忧' }, { ts: now - 3 * DAY, coarse: '烦躁', granular: '不耐烦' },
        { ts: now - 2 * DAY, coarse: '平静', granular: '踏实' }, { ts: now - 1 * DAY, coarse: '愉悦', granular: '满足' },
        { ts: now - 1 * DAY, coarse: '烦躁', granular: '焦躁' }, { ts: now, coarse: '平静', granular: '安心' },
      ],
      urgeSurfs: [{ ts: now - 2 * DAY, urgeBefore: 8, urgeAfter: 4 }, { ts: now - 1 * DAY, urgeBefore: 7, urgeAfter: 3 }],
      ifThenPlans: [{ id: 'p1', trigger: '当我拿起手机想刷视频时', action: '我就先做三次深呼吸，再决定要不要刷', active: true, createdAt: now - 5 * DAY }],
      envAudit: [], contract: { text: '23:00 后手机放客厅', intensity: 'daily', createdAt: now - 6 * DAY },
      lapses: [{ ts: now - 4 * DAY, trigger: 'boredom' }, { ts: now - 2 * DAY, trigger: 'bedtime' }],
      foundation: (() => {
        const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const today = new Date();
        const yst = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
        return [{ date: fmt(yst), sleepBucket: 1, exerciseBucket: 1 }, { date: fmt(today), sleepBucket: 2, exerciseBucket: 0 }];
      })(),
      cues: [], bedtimeLogs: [{ date: '2026-11-10', actualLightsOut: '00:20', winddownMin: 5 }],
    },
  };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  attach(page, tag);
  await page.addInitScript(([s]) => localStorage.setItem('focusladder:state', JSON.stringify(s)), [state]);
  await page.goto(BASE);
  await page.waitForTimeout(600);
  await shot(page, `${tag}-01-今日页(7天数据)`);
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-02-趋势页`);
  await page.getByRole('button', { name: '情绪', exact: true }).click();
  await shot(page, `${tag}-03-情绪tab`);
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await page.waitForTimeout(300);
  await shot(page, `${tag}-04-我的`);
  // 深夜模式切深色看看趋势在深色下的表现
  await page.evaluate(() => localStorage.setItem('focusladder:theme', 'dark'));
  await page.reload();
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-05-趋势-深色`);
  await ctx.close();
}

// ---------- 角色 3：睡前场景（22:30 进来，睡前模式全流程） ----------
{
  const tag = 'bedtime-user';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  attach(page, tag);
  await page.clock.install({ time: new Date('2026-11-11T22:30:00') });
  await page.addInitScript(() => {
    localStorage.setItem('focusladder:state', JSON.stringify({
      schemaVersion: 2,
      data: {
        profile: { onboarded: true, ladderLevel: 2, quietMode: 'rich' },
        ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
        ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [],
        cues: [], bedtimeLogs: [{ date: '2026-11-10', actualLightsOut: '23:30' }],
      },
    }));
    localStorage.removeItem('focusladder:theme');
  });
  await page.goto(BASE);
  await page.waitForTimeout(600);
  await shot(page, `${tag}-01-今晚22点30今日页`);
  await page.getByRole('button', { name: '进入睡前模式' }).first().click();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-02-睡前模式首页`);
  await page.locator('#bt-onething').fill('明天上午写完周报');
  await page.getByRole('button', { name: '写好了，放下' }).click();
  await shot(page, `${tag}-03-明日一事已放下`);
  await page.getByRole('button', { name: '3 分钟' }).click();
  await page.waitForTimeout(3000);
  await shot(page, `${tag}-04-478呼吸中`);
  page.once('dialog', () => {});
  await page.locator('#bt-quit').click();
  await shot(page, `${tag}-05-呼吸结束`);
  await page.getByRole('button', { name: '晚安' }).click();
  await page.waitForTimeout(400);
  await shot(page, `${tag}-06-返回后`);
  await ctx.close();
}

// ---------- 角色 4：手机视口核心流（冲动冲浪 + 失手 + 情绪记录） ----------
{
  const tag = 'mobile-user';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  attach(page, tag);
  await page.goto(BASE);
  await page.evaluate(() => {
    localStorage.setItem('focusladder:state', JSON.stringify({
      schemaVersion: 2,
      data: {
        profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
        ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
        ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [], cues: [],
      },
    }));
    localStorage.removeItem('focusladder:theme');
  });
  await page.reload();
  await page.waitForTimeout(500);
  // 冲动冲浪入口
  await page.getByRole('button', { name: '我现在就想刷' }).click();
  await shot(page, `${tag}-01-冲动评估`);
  await page.getByRole('button', { name: '8' }).click();
  await page.waitForTimeout(2500);
  await shot(page, `${tag}-02-冲浪中`);
  // 提前结束（页面无退出钮——90秒全程；用 fastForward 不行因未装 clock；等 90s 太久，改直接刷新结束旅程记录缺失检查）
  await page.evaluate(() => document.querySelector('#urge-overlay')?.remove());
  // 失手记录
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await shot(page, `${tag}-03-我的页`);
  await page.getByRole('button', { name: '无聊' }).click();
  await page.waitForTimeout(500);
  await shot(page, `${tag}-04-失手后我的页`);
  // 情绪记录（手机触摸路径）
  await page.getByRole('button', { name: '情绪', exact: true }).click();
  await page.getByRole('button', { name: '记一笔' }).click();
  await page.getByRole('button', { name: '低落', exact: true }).click();
  await shot(page, `${tag}-05-细粒度选择`);
  await ctx.close();
}

// ---------- 角色 5：修复验证（空格作答 / 冲浪退出 / 失手闭环 / 重置通知） ----------
{
  const tag = 'fix-verify';
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  attach(page, tag);

  // 5a. 重置通知：注入损坏 state → 顶部应出现"本地数据曾被重置"卡
  await page.goto(BASE);
  await page.evaluate(() => {
    localStorage.setItem('focusladder:state', '{"schemaVersion":2,"data":{"profile":{"onboarded":true}}}');
    localStorage.setItem('focusladder:backup', '{"schemaVersion":2,"data":"old-broken"}');
    localStorage.setItem('focusladder:theme', 'light');
  });
  await page.reload();
  await page.waitForTimeout(600);
  const resetVisible = await page.getByText('本地数据曾被重置').isVisible();
  if (!resetVisible) issues.push(`[fix-verify] 重置通知未显示（应可见）`);
  await shot(page, `${tag}-01-重置通知${resetVisible ? 'OK' : 'FAIL'}`);
  await page.getByRole('button', { name: '知道了' }).click();
  // 结构残缺被补齐后应用可用（不白屏）——今日页卡片可见
  const usable = await page.getByText('状态测量').first().isVisible();
  if (!usable) issues.push(`[fix-verify] 残缺数据修复后应用不可用（白屏?）`);
  await shot(page, `${tag}-02-残缺数据可用${usable ? 'OK' : 'FAIL'}`);

  // 5b. 键盘空格作答：SART 进行中按空格 → 反应应被记录（修复前为 0）
  await page.evaluate(() => {
    localStorage.setItem('focusladder:state', JSON.stringify({
      schemaVersion: 2,
      data: {
        profile: { onboarded: true, ladderLevel: 1, quietMode: 'rich' },
        ladderSessions: [], sart: [], gonogo: [], emotionLogs: [], urgeSurfs: [],
        ifThenPlans: [], envAudit: [], contract: null, lapses: [], foundation: [], cues: [],
      },
    }));
    localStorage.removeItem('focusladder:backup');
  });
  await page.reload();
  await page.waitForTimeout(400);
  // 走趋势页的测量入口（今日页按钮可能禁用）
  await page.getByRole('button', { name: '趋势', exact: true }).click();
  await page.getByRole('button', { name: /开始 90 秒测量/ }).click();
  await page.getByRole('button', { name: '开始' }).click();
  await page.waitForTimeout(1500);
  // 模拟键盘用户：不点击页面，直接按空格 8 次
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(350);
  }
  await page.locator('#sart-quit').click();
  const reportText = await page.locator('main').textContent();
  const aborted = reportText.includes('本次未完成');
  if (!aborted) {
    // 完成路径（不太可能这么快完成 78 试次）——检查反应时非 0
    if (reportText.includes('反应时波动：0 ms') && reportText.includes('误按')) {
      // 若状态分>0 且有响应则 OK
    }
    issues.push(`[fix-verify] SART 提前结束走了完成路径（预期未完成路径）`);
  }
  await shot(page, `${tag}-03-SART键盘路径${aborted ? 'OK' : 'CHECK'}`);
  // 继续完成：重测并用键盘每试次按一次（SART 试次 1.15s；45 次覆盖 >50% 试次触发完成路径）
  await page.getByRole('button', { name: '重新测量' }).click();
  await page.waitForTimeout(800);
  for (let i = 0; i < 45; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(1150);
  }
  await page.locator('#sart-quit').click();
  await page.waitForTimeout(300);
  const fullText = await page.locator('main').textContent();
  const keyboardWorks = fullText.includes('测量完成') && !fullText.includes('反应时波动：0 ms');
  if (!fullText.includes('测量完成')) issues.push(`[fix-verify] 45 次按键（每试次一次，>50%）未走完成路径——键盘或阈值异常`);
  await shot(page, `${tag}-04-键盘作答报告`);
  if (!keyboardWorks) issues.push(`[fix-verify] 键盘空格作答仍无效（反应时仍为 0）`);
  await page.getByRole('button', { name: '好的' }).click();

  // 5c. 冲动冲浪退出
  await page.getByRole('button', { name: '我现在就想刷' }).click();
  const hasCancel = await page.getByRole('button', { name: '先退出' }).isVisible();
  if (!hasCancel) issues.push(`[fix-verify] 冲动冲浪第一屏无退出按钮`);
  await shot(page, `${tag}-05-冲浪首屏${hasCancel ? 'OK' : 'FAIL'}`);
  await page.getByRole('button', { name: '先退出' }).click();
  await page.waitForTimeout(300);
  const overlayGone = await page.locator('#urge-overlay').count() === 0;
  if (!overlayGone) issues.push(`[fix-verify] 冲浪退出后 overlay 未关闭`);
  await shot(page, `${tag}-06-冲浪退出${overlayGone ? 'OK' : 'FAIL'}`);

  // 5d. 失手闭环反馈
  await page.getByRole('button', { name: '我的', exact: true }).click();
  await page.getByRole('button', { name: '无聊' }).click();
  await page.waitForTimeout(400);
  const feedback = await page.getByText('24 小时内完成一次任意时长的训练').isVisible();
  if (!feedback) issues.push(`[fix-verify] 失手后未显示 24h 重启引导`);
  await shot(page, `${tag}-07-失手闭环${feedback ? 'OK' : 'FAIL'}`);
  await page.getByRole('button', { name: '现在练 2 分钟' }).click();
  await page.waitForTimeout(400);
  const jumpedToTrain = await page.getByRole('button', { name: '进入专注阶梯' }).isVisible();
  if (!jumpedToTrain) issues.push(`[fix-verify] 失手引导跳转训练 tab 失败`);
  await shot(page, `${tag}-08-失手跳转${jumpedToTrain ? 'OK' : 'FAIL'}`);

  await ctx.close();
}

await browser.close();

// 输出问题清单
writeFileSync(`${OUT}/issues.md`, issues.length === 0
  ? '# 走查问题清单\n\n全程无 console error/warning、无页面异常。\n'
  : `# 走查问题清单\n\n共 ${issues.length} 条：\n\n${issues.map((s, i) => `${i + 1}. ${s}`).join('\n')}\n`);
console.log(`走查完成：截图入 ${OUT}/，问题 ${issues.length} 条`);
if (issues.length > 0) console.log(issues.slice(0, 20).join('\n'));
