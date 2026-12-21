/**
 * shadowWave.ts — استخراج نمودار موج و انرژی قاب‌ها از فایل صوتی/ویدیویی (فقط مرورگر)
 *
 * برای کم‌بودن مصرف حافظه روی گوشی، رمزگشایی با نرخ ۸ کیلوهرتز انجام می‌شود (برای گفتار کافی است).
 * اگر مرورگر فایل را رمزگشایی نکند (کدک ناشناخته / فایل خیلی بزرگ) null برمی‌گردد
 * و برنامه بدون نمودار موج هم کار می‌کند (پخش و بخش‌بندی با زیرنویس).
 */

export interface WaveData {
  peaks: number[];      // ۰..۱ — برای رسم نمودار
  frames: number[];     // RMS هر قاب (frameSec)
  frameSec: number;
  duration: number;
}

export const MAX_DECODE_BYTES = 90 * 1024 * 1024;

const readBuffer = (blob: Blob): Promise<ArrayBuffer> => {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result as ArrayBuffer);
    fr.onerror = () => rej(fr.error);
    fr.readAsArrayBuffer(blob);
  });
};

export async function analyzeMedia(blob: Blob, peakCount = 240): Promise<WaveData | null> {
  if (typeof window === 'undefined' || blob.size > MAX_DECODE_BYTES) return null;
  const AC: typeof AudioContext | undefined = (window as any).AudioContext || (window as any).webkitAudioContext;
  if (!AC) return null;
  let ctx: AudioContext | null = null;
  try {
    try { ctx = new AC({ sampleRate: 8000 }); } catch { ctx = new AC(); }
    const buf = await readBuffer(blob);
    const audio: AudioBuffer = await new Promise((res, rej) => {
      const p = ctx!.decodeAudioData(buf, res, rej) as unknown as Promise<AudioBuffer> | undefined;
      if (p && typeof p.then === 'function') p.then(res, rej);
    });
    const sr = audio.sampleRate;
    const len = audio.length;
    const chans = Array.from({ length: audio.numberOfChannels }, (_, c) => audio.getChannelData(c));
    const frameSec = 0.05;
    const frameLen = Math.max(1, Math.round(sr * frameSec));
    const nFrames = Math.ceil(len / frameLen);
    const frames: number[] = new Array(nFrames).fill(0);
    const bucket = Math.max(1, Math.ceil(len / peakCount));
    const peaks: number[] = new Array(Math.ceil(len / bucket)).fill(0);
    for (let i = 0; i < len; i++) {
      let v = 0;
      for (let c = 0; c < chans.length; c++) v += chans[c][i];
      v /= chans.length;
      const f = (i / frameLen) | 0;
      frames[f] += v * v;
      const a = Math.abs(v);
      const b = (i / bucket) | 0;
      if (a > peaks[b]) peaks[b] = a;
    }
    for (let f = 0; f < nFrames; f++) {
      const cnt = Math.min(frameLen, len - f * frameLen) || 1;
      frames[f] = Math.sqrt(frames[f] / cnt);
    }
    const mx = Math.max(...peaks, 1e-6);
    return {
      peaks: peaks.map(p => Math.round((p / mx) * 100) / 100),
      frames,
      frameSec,
      duration: audio.duration,
    };
  } catch {
    return null;
  } finally {
    try { await ctx?.close(); } catch { /* ignore */ }
  }
}

/** مدت رسانه را بدون رمزگشایی کامل از metadata می‌خواند */
export function probeDuration(src: Blob | string, kind: 'audio' | 'video'): Promise<number> {
  return new Promise(resolve => {
    const isBlob = typeof src !== 'string';
    const url = isBlob ? URL.createObjectURL(src as Blob) : (src as string);
    const el = document.createElement(kind === 'video' ? 'video' : 'audio');
    const done = (d: number) => { if (isBlob) URL.revokeObjectURL(url); resolve(Number.isFinite(d) ? d : 0); };
    el.preload = 'metadata';
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(0);
    setTimeout(() => done(0), 8000);
    el.src = url;
  });
}
