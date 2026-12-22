/** منحنی لحن با خودهمبستگی؛ خروجی نیم‌پرده نسبت به میانهٔ همان صدا (تا صدای زیر و بم قابل مقایسه باشد) */
export async function pitchCurve(blob: Blob, start = 0, end = Infinity): Promise<(number | null)[]> {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const sr = buf.sampleRate, d = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(sr / 8000)), rate = sr / step;
    const x: number[] = [];
    for (let i = Math.floor(start * sr); i < Math.min(d.length, end * sr); i += step) x.push(d[i]);
    return trackPitch(x, rate);
  } finally { void ctx.close(); }
}

export function trackPitch(x: ArrayLike<number>, rate: number): (number | null)[] {
  const win = Math.round(rate * 0.04), hop = Math.round(rate * 0.02);
  const lo = Math.floor(rate / 400), hi = Math.ceil(rate / 70);
  const hz: (number | null)[] = [];
  for (let s = 0; s + win + hi < x.length; s += hop) {
    const c: number[] = []; let best = 0;
    for (let lag = lo; lag <= hi; lag++) {
      let ab = 0, aa = 0, bb = 0;
      for (let i = 0; i < win; i++) { const a = x[s + i], b = x[s + i + lag]; ab += a * b; aa += a * a; bb += b * b; }
      c[lag] = aa / win > 1e-4 ? ab / Math.sqrt(aa * bb || 1) : 0;
      if (c[lag] > best) best = c[lag];
    }
    // اولین قلهٔ قوی، تا خطای اکتاو پیش نیاید
    let pick = 0;
    if (best > 0.6) for (let lag = lo + 1; lag < hi; lag++) if (c[lag] >= best * 0.9 && c[lag] >= c[lag - 1] && c[lag] >= c[lag + 1]) { pick = lag; break; }
    hz.push(pick ? rate / pick : null);
  }
  const v = hz.filter((h): h is number => h != null).sort((a, b) => a - b);
  const mid = v[Math.floor(v.length / 2)];
  return hz.map(h => h == null ? null : 12 * Math.log2(h / mid));
}
