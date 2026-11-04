# 专注阶梯（FocusLadder）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按 docs/PRODUCT-SPEC.md 实现专注阶梯——本地 Web 前额叶渐进训练系统（专注力/学习力/情绪调节）。

**Architecture:** 三层：`src/core/`（纯 TypeScript 领域逻辑，无 DOM，Vitest 全覆盖）→ `src/ui/`（vanilla DOM 薄视图 + 自研 mini store）→ `src/audio.ts`（Web Audio 合成）。localStorage 持久化（版本化 schema）。

**Tech Stack:** TypeScript strict + Vite + Vitest + Playwright。无运行时依赖（零 npm 包）。

## Global Constraints

- Node 20.19.3 / npm 10.8.2；`npm run build`、`npm test` 必须零错误
- **零运行时依赖**（devDependencies 仅 vitest/@playwright/test/playwright/vite/typescript）
- 文案红线（PRODUCT-SPEC §3.8）：源码与 UI 禁用词——"提升智力|提升记忆|多巴胺重置|大脑重编程|治疗|治愈|IQ"；47 秒必须伴随"单一屏幕平均停留时长"表述
- 所有核心规则先写测试（TDD）；每个 Task 结束 `git commit`
- 数据 100% localStorage；导出 JSON 格式 `{app:'focusladder', version, exportedAt, data}`
- UI 语言：简体中文；界面纪律：无信息流、无红点、无动画轰炸

---

### Task 0: 项目骨架

**Files:** Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.ts`, `src/styles.css`, `.gitignore`, `tests/banned-words.test.ts`, `src/core/banned.ts`

**Steps:**
- [ ] `git init`；写 `.gitignore`（node_modules/dist/test-results/playwright-report）
- [ ] `npm init -y` 后手写 package.json（scripts: dev/build/test/e2e/typecheck）；安装 devDeps：`vite typescript vitest @playwright/test playwright`
- [ ] tsconfig（strict, ES2022, DOM lib）；vite.config.ts（base:'./'）；index.html（#app 根 + lang=zh-CN）
- [ ] `src/core/banned.ts`：`export const BANNED_PHRASES = ['提升智力','提升智商','提升记忆力','多巴胺重置','大脑重编程','治愈','8秒注意力','金鱼'] as const;` + `checkText(text:string):string[]`
- [ ] 测试 `tests/banned-words.test.ts`：checkText 命中各禁用词、放行正常文案
- [ ] `npm test` 绿 → commit `chore: scaffold focusladder`

### Task 1: 领域类型 + 专注阶梯规则

**Files:** Create: `src/core/types.ts`, `src/core/ladder.ts`; Test: `tests/ladder.test.ts`

**Interfaces (Produces):**
```ts
// ladder.ts
export const LADDER_LEVELS = [2,3,5,8,12,18,25] as const;       // 分钟
export const COMPLETIONS_TO_ADVANCE = 5;
export function canAdvance(completionsAtLevel:number):boolean
export function recommendNext(currentLevel:number, completionsAtLevel:number):number   // 返回建议档（1-7），永不强制
export function summarizeSessions(s:LadderSession[]):{completed:number;abandoned:number;lastCompletedLevel:number}
```
**Steps:** 写失败测试（升档阈值 5、封顶 7 档、放弃不计完成、汇总正确）→ 实现 → 绿 → commit

### Task 2: SART 序列与计分

**Files:** Create: `src/core/sart.ts`; Test: `tests/sart.test.ts`

**Interfaces:**
```ts
export function generateSartTrials(n:number, noGoDigit:number, noGoRatio:number, rng:()=>number):SartTrial[]  // 保证 noGo 数量=n*ratio 取整，其余均匀分布
export function scoreSart(responses:{trialIndex:number;rtMs:number|null}[], trials:SartTrial[], noGoDigit:number):
  {commissionErrors:number; omissions:number; goRtMs:number; rtVariabilityMs:number; score:0-100}
// score 公式：100 - commissionErrors*12 - omissions*6，clamp 0-100
```
**Steps:** 失败测试（比例精确、commission 判定=对 noGo 有按键、omission=对 go 无按键、RT 变异性=Go RT 的标准差、score 边界）→ 实现 → 绿 → commit

### Task 3: Go/No-Go 序列与自适应

**Files:** Create: `src/core/gonogo.ts`; Test: `tests/gonogo.test.ts`

**Interfaces:**
```ts
export function generateGoNoGoTrials(goWords:string[], cueWords:string[], n:number, noGoRatio:number, rng:()=>number):GoNoGoTrial[]
  // noGo=用户线索，go=中性词；禁止同词连续出现；比例取整
export function nextStimMs(stimMs:number, nogoAccuracy:number):number   // >0.9 → -100ms；<0.6 → +100ms；clamp [400,1500]
export function scoreGoNoGo(responses:{trialIndex:number;rtMs:number|null}[], trials:GoNoGoTrial[]):
  {nogoAccuracy:number; goRtMs:number; falseAlarms:number; omissions:number}
```
**Steps:** 失败测试 → 实现 → 绿 → commit

### Task 4: 情绪词库与粒度统计

**Files:** Create: `src/core/emotions.ts`; Test: `tests/emotions.test.ts`

**Interfaces:**
```ts
export const COARSE_CATEGORIES: Record<string,string[]>   // 5 粗类 × 6-10 细粒度词（平静/低落/烦躁/愉悦/焦虑）
export function granularityThisWeek(logs:EmotionLog[], now:Date):number  // 近 7 天不同 granular 词计数
export function topTriggers(logs:EmotionLog[], n:number):{word:string;count:number}[]
```
**Steps:** 失败测试（周窗口边界、去重计数、中文词）→ 实现 → 绿 → commit

### Task 5: 派生统计

**Files:** Create: `src/core/stats.ts`; Test: `tests/stats.test.ts`

**Interfaces:**
```ts
export function rolling7Completion(sessions:LadderSession[], now:Date):number  // 近7天有≥1次 completed 的天数/7
export function lapseRestartRate(lapses:Lapse[], sessions:LadderSession[], now:Date):number|null // 失手后24h内重启的比例；无失手返回 null
export function foundationFactor(f:Foundation):number   // 睡眠0→0.5,1→0.8,2→1,3→1；运动 ≥30min +0（不加分）；返回 min 系数，用于 UI 展示"收益打折"
export function trendSeries<T>(items:{ts:number}[], now:Date, days:7|30):...   // 按天分桶供 SVG sparkline
```
**Steps:** 失败测试（时区用固定 UTC 时间戳构造）→ 实现 → 绿 → commit

### Task 6: Store 与持久化

**Files:** Create: `src/core/store.ts`; Test: `tests/store.test.ts`

**Interfaces:**
```ts
export interface AppState { profile:Profile; ladderSessions:LadderSession[]; sart:SartResult[]; gonogo:GoNoGoResult[];
  emotionLogs:EmotionLog[]; urgeSurfs:UrgeSurf[]; ifThenPlans:IfThenPlan[]; envAudit:EnvAuditItem[];
  contract:Contract|null; lapses:Lapse[]; foundation:Foundation[]; cues:CueItem[] }
export const SCHEMA_VERSION = 1;
export function loadState(storage:Storage):AppState          // 无数据→默认态；版本不符→migrate；损坏→重置并保留备份键
export function saveState(storage:Storage, s:AppState):void
export function createStore(initial:AppState):{getState():AppState;setState(fn:(s:AppState)=>AppState):void;subscribe(fn:()=>void):()=>void}
export function exportJson(s:AppState):string
```
**Steps:** 失败测试（默认态、roundtrip、损坏 JSON 容错、subscribe 通知/退订、导出含 meta）→ 实现 → 绿 → commit

### Task 7: 音频合成器 + UI 骨架

**Files:** Create: `src/audio.ts`, `src/ui/store-binding.ts`, `src/ui/app.ts`, `src/ui/tabs.ts`; Modify: `src/main.ts`, `src/styles.css`

**Interfaces:** `audio.ts`：`ensureCtx()`, `playTone(freq,dur,vol)`, `breathCue(phase:'in'|'hold'|'out')`, `softChime()`——全部惰性创建 AudioContext（测试环境无 AudioContext 时 no-op）。UI：5 个 tab（今日/训练/情绪/趋势/我的）路由 `showTab(name)`；极简 CSS（浅色、单一主色 #3a6ea5 系、系统字体）。
**Steps:** 手动 `npm run dev` 冒烟（tab 切换、无控制台错误）；typecheck 绿 → commit

### Task 8: 今日页 + 地基层 UI

**Files:** Create: `src/ui/today.ts`, `src/ui/foundation-card.ts`; 行为：4 卡片（地基勾选、SART 入口、今日训练推荐、当日启用 if-then 一句）+ 完成训练后显示退出引导文案"今天的训练结束了，去线下吧"。地基状态条按 foundationFactor 显示收益系数与睡眠提示。写数据经 store.setState。
**Steps:** 手动冒烟 + typecheck → commit

### Task 9: 专注阶梯训练 UI

**Files:** Create: `src/ui/ladder.ts`, `src/ui/breath-guide.ts`
**行为：** 档位选择（canAdvance 提示）；引导模式=呼吸圆动画（CSS transform 由 4-4-6 秒节律驱动）+ breathCue 音；实战模式=任务声明输入 + 全屏极简计时；倒计时结束→10 秒闭合仪式（静默 + 自评 1-5）→记录 LadderSession；中途退出→confirm 一次→记 abandoned（文案明示"不会清零任何记录"）。计时精度用 performance.now 基准、页面隐藏时暂停计数（离屏倾向）。
**Steps:** 手动冒烟（2 分钟档快速走完）+ typecheck → commit

### Task 10: 冲动刹车 UI + 线索库

**Files:** Create: `src/ui/gonogo.ts`, `src/ui/cues.ts`
**行为：** 线索库管理（预置 8 个默认 App 名，增删，4-10 个约束）；训练=刺激闪现 1000ms（nextStimMs 自适应），空格/点击响应 go；结束报告 nogoAccuracy 等 + "这是冲动管理练习"措辞。
**Steps:** 冒烟 + typecheck → commit

### Task 11: 情绪三件套 UI

**Files:** Create: `src/ui/emotion-log.ts`, `src/ui/reappraisal.ts`, `src/ui/boredom.ts`, `src/ui/urge-surf.ts`（全局悬浮入口"我现在就想刷"）
**行为：** 两步选词→存 EmotionLog；重评三步引导（独立会话）；留白倒计时 + 前后不适自评；冲动冲浪 90 秒呼吸 + 前后冲动 0-10。
**Steps:** 冒烟 + typecheck → commit

### Task 12: 工程层 UI

**Files:** Create: `src/ui/ifthen.ts`, `src/ui/env-audit.ts`, `src/ui/contract.ts`, `src/ui/lapse.ts`
**行为：** if-then 填空创建/启停/预置 8 模板；环境审计 15 项 checklist；契约文本+强度；失手一键记录（触发情境单选）+ 展示 restartRate 文案"复吸后 24 小时内重启训练：X%"。
**Steps:** 冒烟 + typecheck → commit

### Task 13: SART 仪表盘 + 趋势 + 基线 + 科学依据页

**Files:** Create: `src/ui/sart.ts`, `src/ui/trends.ts`（自绘 SVG sparkline）, `src/ui/onboarding.ts`, `src/ui/science.ts`, `src/ui/profile-page.ts`（含数据导出按钮）
**行为：** 首次启动→onboarding（科学依据页→三轴自评基线→90 秒 SART 基线）；每日 SART 入口 + "这是状态测量不是考试"文案；趋势页 5 条 sparkline（SART/阶梯档位/粒度词数/失手频率/完成率）。
**Steps:** 冒烟 + typecheck → commit

### Task 14: 全量文案红线扫描 + 构建验证

**Files:** Test: `tests/copy-scan.test.ts`
**行为：** 测试读取 `src/**/*.ts`+`index.html`（Node fs），对字符串字面量跑 checkText，断言零命中；`npm run build` 零错误；`npm test` 全绿。
**Steps:** 跑测试与构建 → commit

### Task 15: Playwright E2E 多轮回归

**Files:** Create: `playwright.config.ts`, `e2e/onboarding.spec.ts`, `e2e/ladder.spec.ts`, `e2e/modules.spec.ts`, `e2e/trends-export.spec.ts`
**行为（4 轮）：** 轮1 首次引导全程（依据页→自评→SART 基线→进入今日页）；轮2 阶梯引导模式完成（用 page.clock/短档验证 UI 态）+ 放弃路径；轮3 刹车一次会话+情绪日志+留白；轮4 趋势可见+JSON 导出下载。`npx playwright test` 全绿。
**Steps:** 逐轮写 spec→跑绿→commit

### Task 16: README + 产品总结

**Files:** Create: `README.md`（运行/测试/结构）, `docs/PRODUCT-SUMMARY.md`
**Steps:** 全量 `npm test` + `npx playwright test` + `npm run build` 终验 → commit

## Self-Review 结论

- Spec 覆盖：PRODUCT-SPEC §3.1-3.8 → Task 1/9(阶梯)、2/13(SART)、3/10(刹车)、4/11(情绪)、5/12/13(统计/工程/趋势)、6(持久化)、7/8(骨架/今日)、14(合规)、0/15/16(基建/回归/总结) ✔ 无缺口
- 类型一致性：LadderSession/SartResult 等以 types.ts 为单一来源，各任务 Interfaces 与 §5 数据模型对齐 ✔
- 执行方式：inline（executing-plans），因领域逻辑连贯且本会话已持完整上下文
