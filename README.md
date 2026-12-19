# 专注阶梯（FocusLadder）

[**下载稳定版 Android APK**](https://github.com/ZhitaoWu/prefrontal-conrtex-assistant/releases/latest/download/FocusLadder.apk) · [v0.2.5 试用版](https://github.com/ZhitaoWu/prefrontal-conrtex-assistant/releases/tag/v0.2.5) · [更新记录和历史版本](https://github.com/ZhitaoWu/prefrontal-conrtex-assistant/releases) · [安装与备份说明](android/试用说明.txt)

适用于 Android 8.0 及以上。打开下载的 `FocusLadder.apk` 即可安装。应用可离线使用，记录保存在本机。升级前建议先在“我的 → 备份与恢复”导出备份，直接覆盖安装，保留原应用数据。

帮助短视频/碎片化游戏重度用户**渐进恢复专注力、学习力与情绪调节能力**的本地 Web 训练系统。

> 这个工具不是脑力小游戏合集，不是戒断锁机工具，也不是医疗产品。
> 它是三类可训练技能的渐进训练 + 行为工程系统，全部依据公开研究设计，证据与局限见应用内"科学与边界"页。

## 从源码构建 Android 版

运行 `npm run build:android` 生成签名安装包。将 `release/android/` 中的 APK 和试用说明发给安卓用户即可，无需托管。记录仅存在本机，卸载前请在“我的”中导出备份。详见[打包与升级说明](android/README.md)。

品牌图形源文件为 `src/brand.svg`；运行 `node scripts/build-icons.mjs` 可重建网页 PNG 与 Android 自适应图标层。

## 网页版快速开始

```bash
npm install          # 安装开发依赖（vite / vitest / playwright）
npm run dev          # 启动开发服务器 → http://localhost:5173
```

首次直接进入“今日”，可一键开始 2 分钟专注，任务名选填。睡前写下的“明日一事”会在次日白天首次完成前预填。首页可自选 1–120 分钟，支持逐分钟调整并记忆时长。同一天切换标签保留未开始的任务，点趋势图的柱子可回看当天记录。切应用、锁屏后暂停，回来手动继续。安卓专注和 90 秒呼吸期间可选系统「固定应用」。睡眠、运动和情绪练习在“工具”，自评在“趋势”，科学依据在“我的”。

## 测试

```bash
npm test             # 单元测试（逻辑层全覆盖 + 文案红线扫描）
npm run typecheck    # TypeScript 严格类型检查
npm run build        # 生产构建（纯静态，可任意托管或本地打开）
npm run e2e          # Playwright 端到端多轮回归（当前配置使用系统 Edge）
```

生产离线验证：先运行 `npm run build`，另开终端运行 `npm run preview -- --port 4173 --strictPort`，再运行 `node scripts/verify-pwa.mjs`。验证包含干净上下文首次安装、断网重载、页面交互及本地写入后再次刷新读取。

Windows 下若 E2E 在浏览器关闭后迟迟不退出，可先在独立终端运行 `npm run dev -- --port 5173 --strictPort`，再运行测试，让 Playwright 复用已有服务。

当前迭代与试用准备：[2026-12-10 迭代记录](docs/reviews/2026-12-10/ITERATION.md)、[两周试用及真机验收方案](docs/TRIAL-PLAN.md)。关闭、刷新或系统回收后的当前计时不会恢复。

## 它会训练什么

| 目标 | 模块 | 一句话依据 |
|---|---|---|
| 专注力 | 专注阶梯（2→25 分钟渐进，引导/实战双模式） | 用户真实基线约 47 秒（单一屏幕平均停留时长），渐进超负荷是唯一现实路径 |
| 冲动管理 | 冲动刹车（用你自己的刷屏线索做 Go/No-Go） | 线索特异性抑制控制训练，元分析 g≈0.34 |
| 情绪调节 | 情绪标签日记 / 重评练习 / 留白练习 / 冲动冲浪 | 情绪粒度 24 天现场实验、重评是 CBT 金标准技术 |
| 学习力 | 实战模式专注块 + if-then 计划 + 环境审计 | 行为工程效应 d≈0.65，远高于任何"脑游戏" |
| 睡前 | 睡前模式（递进熄灯建议 + 明日一事 + 4-7-8 助眠呼吸） | 睡前是 84.8% 人群的刚需锚点场景（中青报 2022） |
| 地基 | 睡眠/运动记录与状态参考 | 根据自报睡眠提供定性建议，不估算个人训练收益 |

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

## 许可证

[MIT](LICENSE) © 2026 ZhitaoWu —— 愿每一个想从碎片化信息里夺回注意力的人，都能用上它。
