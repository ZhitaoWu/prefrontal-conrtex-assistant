// Web Audio 合成器：呼吸引导音 / 中性提示音 / 完成音（无外部音频资源，纯代码合成）
// 所有接口惰性创建 AudioContext；无 AudioAudio 支持的环境（测试/无头）安全 no-op。

type Phase = 'in' | 'hold' | 'out';

let ctx: AudioContext | null = null;

export function ensureCtx(): AudioContext | null {
  try {
    if (ctx == null) {
      const AC = globalThis.AudioContext;
      if (AC == null) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, durSec: number, vol: number, type: OscillatorType = 'sine', delaySec = 0): void {
  const ac = ensureCtx();
  if (ac == null) return;
  try {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    const t0 = ac.currentTime + delaySec;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.15, durSec / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durSec);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + durSec + 0.05);
  } catch {
    /* 无音频设备时静默 */
  }
}

/** 呼吸相位引导音：吸-悬-呼 各自不同音高，柔和 */
export function breathCue(phase: Phase): void {
  if (phase === 'in') tone(392, 1.2, 0.06);        // G4 起
  else if (phase === 'hold') tone(440, 0.8, 0.04); // A4 悬
  else tone(330, 2.0, 0.05);                       // E3 落
}

/** 中性反馈：正确提示（克制，无游戏化音效堆叠） */
export function tick(): void {
  tone(660, 0.07, 0.03, 'square');
}

/** 中性反馈：错误/失手提示 */
export function buzz(): void {
  tone(220, 0.15, 0.04, 'triangle');
}

/** 完成音：单次柔和双音（非随机奖励，固定结构） */
export function softChime(): void {
  tone(523, 0.5, 0.05);
  tone(784, 0.7, 0.04, 'sine', 0.12);
}

/** 留白/静默场景的环境底噪（极低音量棕噪声），stop 由调用方触发 */
let noiseNode: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

export function startAmbientNoise(): void {
  const ac = ensureCtx();
  if (ac == null) return;
  try {
    if (noiseNode != null) return;
    const len = ac.sampleRate * 2;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // 棕噪声
      data[i] = last * 3.5;
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ac.createGain();
    gain.gain.value = 0.015; // 极低
    src.connect(gain).connect(ac.destination);
    src.start();
    noiseNode = { src, gain };
  } catch {
    /* ignore */
  }
}

export function stopAmbientNoise(): void {
  try {
    noiseNode?.src.stop();
  } catch {
    /* ignore */
  }
  noiseNode = null;
}
