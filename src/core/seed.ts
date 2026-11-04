// 预置数据：默认线索库、环境审计清单、if-then 模板（PRODUCT-SPEC §3.2/§3.4）

import type { EnvAuditItem, IfThenPlan, CueItem } from './types';

/** 环境审计：15 项刺激控制措施（行为治疗标准组成部分，总结论 C5） */
export const ENV_AUDIT_ITEMS: EnvAuditItem[] = [
  { id: 'env1', title: '把最常刷的短视频 App 移出首屏（收到文件夹深处）', category: '环境', done: false },
  { id: 'env2', title: '关闭所有非真人消息的通知（保留家人/工作置顶联系）', category: '环境', done: false },
  { id: 'env3', title: '学习/工作时把手机放在另一个房间或视线外', category: '环境', done: false },
  { id: 'env4', title: '睡前把手机放在卧室外充电', category: '环境', done: false },
  { id: 'env5', title: '把手机屏幕调为灰度显示', category: '环境', done: false },
  { id: 'beh1', title: '卸载最上瘾的 1 个 App，先试一周', category: '行为', done: false },
  { id: 'beh2', title: '吃饭时不看手机', category: '行为', done: false },
  { id: 'beh3', title: '排队/等车时，用观察四周代替掏手机', category: '行为', done: false },
  { id: 'beh4', title: '睡前 30 分钟断屏', category: '行为', done: false },
  { id: 'beh5', title: '起床后 30 分钟内不看手机', category: '行为', done: false },
  { id: 'alt1', title: '床头放一本纸质书', category: '替代', done: false },
  { id: 'alt2', title: '准备一条 10 分钟的散步路线', category: '替代', done: false },
  { id: 'alt3', title: '写下 3 件低刺激但让自己舒服的事', category: '替代', done: false },
  { id: 'alt4', title: '给"想刷"的时刻准备一个固定替代动作（如 3 次深呼吸）', category: '替代', done: false },
  { id: 'alt5', title: '把本周最想完成的一件深度任务写在便签上贴在桌前', category: '替代', done: false },
];

/** if-then 执行意图模板（d=0.65，效费比最高的行为干预，总结论 C5） */
export const IFTHEN_TEMPLATES: Pick<IfThenPlan, 'trigger' | 'action'>[] = [
  { trigger: '当我拿起手机想刷视频时', action: '我就先做三次深呼吸，再决定要不要刷' },
  { trigger: '当我感到无聊时', action: '我就起身倒一杯水，看窗外 30 秒' },
  { trigger: '当我准备开始学习时', action: '我就把手机放到另一个房间，开一个 2 分钟专注块' },
  { trigger: '当我睡前想刷手机时', action: '我就把手机留在卧室外，读 10 分钟书' },
  { trigger: '当通知弹出来时', action: '我就把它记在纸上，稍后统一处理' },
  { trigger: '当我想"就刷 5 分钟"时', action: '我就打开冲动冲浪，陪这个冲动待 90 秒' },
  { trigger: '当我完成一个专注块时', action: '我就站起来伸展一下，喝口水' },
  { trigger: '当我失手刷了很久时', action: '我就记一次失手，并在 24 小时内重启一次训练' },
];

/** 默认冲动刹车线索库：常见高刺激 App/游戏（用户可增删，保留 4-10 个） */
export const DEFAULT_CUES: CueItem[] = ['抖音', '快手', 'B站', '小红书', '微信视频号', '微博', '王者荣耀', '原神'].map(
  (name, i) => ({ id: `cue${i}`, name }),
);

/** 冲动刹车中性词（Go 刺激），与线索词无语义重叠 */
export const NEUTRAL_WORDS = ['桌子', '云朵', '钢笔', '石头', '窗帘', '水杯', '树叶', '台灯', '雨伞', '书本'];
