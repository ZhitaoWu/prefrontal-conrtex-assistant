// 冲动刹车：线索特异性 Go/No-Go（PRODUCT-SPEC §3.2）
// 科学定位：冲动管理练习（抑制控制训练对成瘾样行为 g≈0.34，特异性迁移；
// 必须用用户自己的成瘾线索做 No-Go 刺激——总结论 C5）。宣称口径不得越界为"提升自控力"。

export interface GoNoGoTrial {
  index: number;
  word: string;
  isNoGo: boolean;
}

export interface GoNoGoResponse {
  trialIndex: number;
  rtMs: number | null; // null = 未响应
}

export interface GoNoGoScore {
  nogoAccuracy: number; // 0-1，正确抑制比例
  goResponseRate: number;
  goRtMs: number;
  falseAlarms: number;  // 对线索（noGo）误按 = 冲动"失手"
  omissions: number;
}

export const MIN_GO_RESPONSE_RATE = 0.6;

export function isGoNoGoScoreValid(score: GoNoGoScore): boolean {
  return score.goRtMs > 0 && score.goResponseRate >= MIN_GO_RESPONSE_RATE;
}

/**
 * 生成 n 个试次：noGo（用户线索）数量 = round(n * noGoRatio)。
 * 贪心逐位填词，保证同一词不连续出现（要求 cueWords ≥ 2、goWords ≥ 2）。
 */
export function generateGoNoGoTrials(
  goWords: string[],
  cueWords: string[],
  n: number,
  noGoRatio: number,
  rng: () => number,
): GoNoGoTrial[] {
  const noGoCount = Math.round(n * noGoRatio);
  // 先决定每个位置的类型：noGo 穿插放置（第 k 个 noGo 落在第 k 个等分间隔内取随机位，避免扎堆与碰撞）
  const types: boolean[] = Array<boolean>(n).fill(false);
  const gap = n / noGoCount;
  for (let k = 0; k < noGoCount; k++) {
    const pos = Math.min(n - 1, Math.floor(k * gap + rng() * gap));
    types[pos] = true;
  }

  const pick = (pool: string[], prev: string | null): string => {
    const candidates = pool.filter(w => w !== prev);
    const use = candidates.length > 0 ? candidates : pool;
    return use[Math.floor(rng() * use.length)]!;
  };

  const trials: GoNoGoTrial[] = [];
  let prev: string | null = null;
  for (let i = 0; i < n; i++) {
    const isNoGo = types[i]!;
    const word = pick(isNoGo ? cueWords : goWords, prev);
    prev = word;
    trials.push({ index: i, word, isNoGo });
  }
  return trials;
}

/**
 * 自适应难度（BrainHQ 式诚实自适应，总结论 C5）：
 * 抑制成功率 > 0.9 → 呈现时长 -100ms；< 0.6 → +100ms；中间不变。clamp [400, 1500]。
 */
export function nextStimMs(stimMs: number, nogoAccuracy: number): number {
  let next = stimMs;
  if (nogoAccuracy > 0.9) next = stimMs - 100;
  else if (nogoAccuracy < 0.6) next = stimMs + 100;
  return Math.max(400, Math.min(1500, next));
}

export function scoreGoNoGo(responses: GoNoGoResponse[], trials: GoNoGoTrial[]): GoNoGoScore {
  const byIndex = new Map<number, GoNoGoResponse>();
  for (const r of responses) byIndex.set(r.trialIndex, r);

  let nogoTotal = 0;
  let nogoCorrect = 0;
  let falseAlarms = 0;
  let omissions = 0;
  let goTotal = 0;
  const goRts: number[] = [];

  for (const t of trials) {
    const resp = byIndex.get(t.index);
    const pressed = resp != null && resp.rtMs != null;
    if (t.isNoGo) {
      nogoTotal++;
      if (pressed) falseAlarms++;
      else nogoCorrect++;
    } else {
      goTotal++;
      if (!pressed) omissions++;
      else goRts.push(resp!.rtMs!);
    }
  }

  return {
    nogoAccuracy: nogoTotal > 0 ? nogoCorrect / nogoTotal : 1,
    goResponseRate: goTotal > 0 ? (goTotal - omissions) / goTotal : 0,
    goRtMs: goRts.length > 0 ? goRts.reduce((a, b) => a + b, 0) / goRts.length : 0,
    falseAlarms,
    omissions,
  };
}
