// 专注阶梯领域类型（单一来源：PRODUCT-SPEC §5）
// 所有时间戳为 epoch 毫秒（UTC），日期分桶按本地日历日处理时由 stats 层明确约定。

export type LadderMode = 'guided' | 'real';
export type SessionStatus = 'completed' | 'abandoned';

export interface LadderSession {
  id: string;
  mode: LadderMode;               // guided=引导(冥想式) real=实战(真实任务)
  level: number;                  // 1-7，对应 LADDER_LEVELS 下标+1
  plannedSec: number;
  actualSec: number;
  status: SessionStatus;
  rating?: 1 | 2 | 3 | 4 | 5;     // 闭合仪式自评：专注质量
  taskNote?: string;              // 实战模式：声明的任务
  startedAt: number;
  endedAt: number;
}

export interface SartResult {
  date: number;                   // 会话完成时刻
  commissionErrors: number;
  omissions: number;
  goRtMs: number;
  rtVariabilityMs: number;
  score: number;                  // 0-100
}

export interface GoNoGoResult {
  date: number;
  nogoAccuracy: number;           // 0-1
  goRtMs: number;
  falseAlarms: number;
  omissions: number;
  stimMs: number;                 // 本会话实际刺激呈现时长
  nextStimMs?: number;            // 下一次练习使用的自适应刺激时长
}

export interface EmotionLog {
  ts: number;
  coarse: string;                 // 粗粒度类别，如 '烦躁'
  granular: string;               // 细粒度词，如 '不耐烦'
  note?: string;
}

export interface UrgeSurf {
  ts: number;
  urgeBefore: number;             // 0-10
  urgeAfter: number;              // 0-10
}

export interface IfThenPlan {
  id: string;
  trigger: string;                // "当……"
  action: string;                 // "我就……"
  active: boolean;
  createdAt: number;
}

export interface EnvAuditItem {
  id: string;
  title: string;
  category: string;
  done: boolean;
  doneAt?: number;
}

export interface Contract {
  text: string;
  intensity: 'record' | 'daily';  // 仅记录 / 每日提醒
  createdAt: number;
}

export type LapseTrigger = 'boredom' | 'stress' | 'bedtime' | 'social' | 'habit' | 'other';

export interface Lapse {
  ts: number;
  trigger: LapseTrigger;
  note?: string;
}

export interface Foundation {
  date: string;                   // 'YYYY-MM-DD' 本地日历日
  sleepBucket: 0 | 1 | 2 | 3;     // <6h / 6-7h / 7-8h / >8h
  exerciseBucket: 0 | 1 | 2;      // 无 / <30min / ≥30min
}

export interface CueItem {
  id: string;
  name: string;                   // 用户自述的成瘾线索（App/游戏名）
}

export interface BedtimeLog {
  date: string;                   // 'YYYY-MM-DD' 该夜归属的日历日
  actualLightsOut?: string;       // 实际熄灯时间 HH:MM（自报）
  winddownMin?: number;           // 助眠呼吸/断屏实际进行分钟
  oneThing?: string;              // "明日一事"
}

export interface SelfRatings {
  focus: number;                  // 1-5 自评
  emotion: number;
  learning: number;
}

export interface Profile {
  onboarded: boolean;
  ladderLevel: number;            // 当前档 1-7
  quietMode: 'rich' | 'fading' | 'quiet';   // 早期字段（保留兼容），实际反馈阶段见 feedbackOverride + 派生
  feedbackOverride?: 'rich' | 'fading' | 'quiet';   // 完成反馈手动覆盖；undefined = 跟随使用进度递减
  baseline?: { sart?: SartResult; selfRatings?: SelfRatings; at: number };
  lastActiveDate?: string;
}

export interface AppState {
  profile: Profile;
  ladderSessions: LadderSession[];
  sart: SartResult[];
  gonogo: GoNoGoResult[];
  emotionLogs: EmotionLog[];
  urgeSurfs: UrgeSurf[];
  ifThenPlans: IfThenPlan[];
  envAudit: EnvAuditItem[];
  contract: Contract | null;
  lapses: Lapse[];
  foundation: Foundation[];
  cues: CueItem[];
  bedtimeLogs: BedtimeLog[];
}
