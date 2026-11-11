// SART（Sustained Attention to Response Task）序列生成与计分（PRODUCT-SPEC §3.6）
// 定位是"状态测量仪表盘"，不是训练游戏（总结论 C5：测量与训练分离）。
// 经典范式：数字流 1-9 连续呈现，非目标数字按键，目标数字（noGo）抑制不按。
// commission 错误与 RT 变异性是"注意失误/走神"的客观指标（Robertson 1997）。

export interface SartTrial {
  index: number;
  digit: number;
  isNoGo: boolean;
}

export interface SartResponse {
  trialIndex: number;
  rtMs: number | null; // null = 未响应
}

export interface SartScore {
  commissionErrors: number;
  omissions: number;
  goRtMs: number;
  rtVariabilityMs: number;
  score: number; // 0-100
}

/**
 * 生成 n 个试次（经典 SART 轮次范式，Robertson 1997）：
 * 每轮 = 1-9 各一次、轮内洗牌；相邻试次数字永不相同（含 noGo 不连续——
 * 连续"3,3"会使第二次抑制与前一次不同质，污染 commission errors 指标）。
 * noGo 数量精确 = round(n * noGoRatio)：多截 go、少补 go，均维持相邻约束。
 */
export function generateSartTrials(
  n: number,
  noGoDigit: number,
  noGoRatio: number,
  rng: () => number,
): SartTrial[] {
  const noGoCount = Math.max(0, Math.round(n * noGoRatio));
  const goPool = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d !== noGoDigit);
  const digits: number[] = [];

  function shuffledRound(): number[] {
    const round = [noGoDigit, ...goPool];
    for (let i = round.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [round[i], round[j]] = [round[j]!, round[i]!];
    }
    // 轮首不得与上一数字相同：与轮内其他位置交换
    const last = digits[digits.length - 1];
    if (last != null && round[0] === last) {
      const j = 1 + Math.floor(rng() * (round.length - 1));
      [round[0], round[j]!] = [round[j]!, round[0]];
    }
    return round;
  }

  for (let r = 0; r < noGoCount; r++) digits.push(...shuffledRound());

  // 长度收敛到 n：从尾部移除非 noGo（保持 noGo 数量），或尾部补 go（保持相邻约束）
  while (digits.length > n) {
    let idx = -1;
    for (let i = digits.length - 1; i >= 0; i--) {
      if (digits[i] !== noGoDigit) { idx = i; break; }
    }
    if (idx < 0) break;
    digits.splice(idx, 1);
  }
  while (digits.length < n) {
    const prev = digits[digits.length - 1];
    const candidates = goPool.filter(d => d !== prev);
    digits.push(candidates[Math.floor(rng() * candidates.length)]!);
  }

  return digits.map((digit, index) => ({ index, digit, isNoGo: digit === noGoDigit }));
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function scoreSart(responses: SartResponse[], trials: SartTrial[], _noGoDigit: number): SartScore {
  const byIndex = new Map<number, SartResponse>();
  for (const r of responses) byIndex.set(r.trialIndex, r);

  let commissionErrors = 0;
  let omissions = 0;
  const goRts: number[] = [];

  for (const t of trials) {
    const resp = byIndex.get(t.index);
    const pressed = resp != null && resp.rtMs != null;
    if (t.isNoGo) {
      if (pressed) commissionErrors++;
    } else {
      if (!pressed) omissions++;
      else goRts.push(resp!.rtMs!);
    }
  }

  const goRtMs = goRts.length > 0 ? goRts.reduce((a, b) => a + b, 0) / goRts.length : 0;
  let rtVariabilityMs = 0;
  if (goRts.length > 1) {
    const sq = goRts.reduce((a, rt) => a + (rt - goRtMs) ** 2, 0) / goRts.length;
    rtVariabilityMs = Math.sqrt(sq);
  }

  const score = clamp(100 - commissionErrors * 12 - omissions * 6, 0, 100);
  return { commissionErrors, omissions, goRtMs, rtVariabilityMs, score };
}
