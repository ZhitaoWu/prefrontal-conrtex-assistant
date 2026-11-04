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

/** 生成 n 个试次：noGo（目标数字）数量 = round(n * noGoRatio)，其余均匀取非目标数字；洗牌使用注入 rng */
export function generateSartTrials(
  n: number,
  noGoDigit: number,
  noGoRatio: number,
  rng: () => number,
): SartTrial[] {
  const noGoCount = Math.round(n * noGoRatio);
  const digits: number[] = [];
  for (let i = 0; i < noGoCount; i++) digits.push(noGoDigit);
  for (let i = noGoCount; i < n; i++) {
    // 均匀取 1-9 中除目标外的数字
    const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d !== noGoDigit);
    digits.push(pool[Math.floor(rng() * pool.length)]!);
  }
  // Fisher-Yates 洗牌（注入 rng，可复现）
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [digits[i], digits[j]] = [digits[j]!, digits[i]!];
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
