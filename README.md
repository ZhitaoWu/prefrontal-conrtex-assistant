# 专注阶梯（FocusLadder）

帮助短视频/碎片化游戏重度用户**渐进恢复专注力、学习力与情绪调节能力**的本地 Web 训练系统。

> 这个工具不是脑力小游戏合集，不是戒断锁机工具，也不是医疗产品。
> 它是三类可训练技能的渐进训练 + 行为工程系统，全部依据公开研究设计，证据与局限见应用内"科学与边界"页。

## 快速开始

```bash
npm install          # 安装开发依赖（vite / vitest / playwright）
npm run dev          # 启动开发服务器 → http://localhost:5173
```

首次打开会进入引导：科学依据 → 建立基线（自评 + 90 秒 SART 测量）→ 开始使用。

## 测试

```bash
npm test             # 单元测试（逻辑层全覆盖 + 文案红线扫描）
npm run typecheck    # TypeScript 严格类型检查
npm run build        # 生产构建（纯静态，可任意托管或本地打开）
npm run e2e          # Playwright 端到端多轮回归（需先 npx playwright install chromium）
```

## 它会训练什么

| 目标 | 模块 | 一句话依据 |
|---|---|---|
| 专注力 | 专注阶梯（2→25 分钟渐进，引导/实战双模式） | 用户真实基线约 47 秒（单一屏幕平均停留时长），渐进超负荷是唯一现实路径 |
| 冲动管理 | 冲动刹车（用你自己的刷屏线索做 Go/No-Go） | 线索特异性抑制控制训练，元分析 g≈0.34 |
| 情绪调节 | 情绪标签日记 / 重评练习 / 留白练习 / 冲动冲浪 | 情绪粒度 24 天现场实验、重评是 CBT 金标准技术 |
| 学习力 | 实战模式专注块 + if-then 计划 + 环境审计 | 行为工程效应 d≈0.65，远高于任何"脑游戏" |
| 地基 | 睡眠/运动记录与收益系数 | 睡眠剥夺直接损害注意与情绪调节 |

设计上刻意做到：**无信息流、无红点、无随机奖励、训练完成即引导离线、中断永不清零、数据 100% 本机**。

## 目录结构

```
docs/
  research/            # 五份互联网调研报告 + 总结论（产品决策的依据）
  PRODUCT-SPEC.md      # 产品设计文档
  PRODUCT-SUMMARY.md   # 产品总结
src/
  core/                # 纯逻辑层（无 DOM，Vitest 全覆盖）
    ladder.ts  sart.ts  gonogo.ts  emotions.ts  stats.ts  store.ts  seed.ts  banned.ts
  ui/                  # 薄 UI 层（vanilla DOM）
  audio.ts             # Web Audio 合成（无外部音频资源）
tests/                 # Vitest 单元测试 + 文案红线扫描
e2e/                   # Playwright 端到端（4 轮回归）
```

## 立场与边界

- 本产品不诊断、不治疗任何疾病；持续强烈困扰请寻求专业帮助。
- 不承诺"变聪明/增强记忆/快速重置"——训练迁移到真实能力的证据只支持渐进路径（两周早期信号、八周完整周期、数月巩固）。
- 完整证据图谱（含反面证据与方法学争议）：`docs/research/00-research-summary.md`
