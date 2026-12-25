/** 用 Web Audio API 合成落子 / 吃子 / 将军音效，无需外部音频文件 */

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (ctx) return ctx;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  ctx = new AudioCtx();
  return ctx;
}

/** 在用户首次交互时解锁音频，避免自动播放策略导致静音 */
export function unlockAudio() {
  const c = getCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
}

async function readyCtx(): Promise<AudioContext | null> {
  const c = getCtx();
  if (!c) return null;
  if (c.state === 'suspended') {
    try {
      await c.resume();
    } catch {
      /* 忽略 */
    }
  }
  return c;
}

/** 单个音符：振荡器 + 起音/衰减包络 */
function tone(
  c: AudioContext, type: OscillatorType, freqFrom: number, freqTo: number,
  start: number, duration: number, peak: number
) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  if (freqTo !== freqFrom) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), start + duration * 0.8);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** 噪声脉冲：提供敲击的“啪”质感 */
function noiseBurst(
  c: AudioContext, start: number, duration: number, peak: number, filterFreq: number, q = 1
) {
  const size = Math.max(1, Math.floor(c.sampleRate * duration));
  const buffer = c.createBuffer(1, size, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < size; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / size);
  }
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = q;
  const gain = c.createGain();
  gain.gain.setValueAtTime(peak, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start(start);
}

/** 落子：木质“笃”声 */
export async function playMoveSound() {
  const c = await readyCtx();
  if (!c) return;
  const t = c.currentTime + 0.005;
  tone(c, 'triangle', 320, 110, t, 0.16, 0.95);
  tone(c, 'sine', 520, 200, t, 0.09, 0.5);
  noiseBurst(c, t, 0.05, 0.45, 1400, 1.2);
}

/** 吃子：更脆更响的“啪/吃”双击声 */
export async function playCaptureSound() {
  const c = await readyCtx();
  if (!c) return;
  const t = c.currentTime + 0.005;
  // 主敲击
  tone(c, 'triangle', 520, 130, t, 0.18, 1);
  tone(c, 'square', 900, 320, t, 0.07, 0.4);
  noiseBurst(c, t, 0.07, 0.7, 2200, 1.5);
  // 第二下较轻的回弹，形成“吃”的双击感
  tone(c, 'triangle', 360, 120, t + 0.08, 0.14, 0.6);
  noiseBurst(c, t + 0.08, 0.05, 0.35, 1600, 1.2);
}

/** 将军：上行双音提示 */
export async function playCheckSound(delay = 0) {
  const c = await readyCtx();
  if (!c) return;
  const t = c.currentTime + 0.005 + delay;
  tone(c, 'sine', 660, 660, t, 0.34, 0.7);
  tone(c, 'sine', 990, 990, t + 0.13, 0.46, 0.75);
  tone(c, 'triangle', 330, 330, t, 0.38, 0.45);
  noiseBurst(c, t, 0.05, 0.3, 3000, 1.5);
}
