/**
 * shadowSegmenter.ts — جمله‌بندی خودکار فایل صوتی با تشخیص سکوت + چینش خطوط متن روی آن‌ها
 *
 * وقتی کاربر فایل واقعی (ویدیو/صوت) را بدون زمان‌بندی می‌دهد، مرز جمله‌ها از مکث‌های گفتار پیدا می‌شود؛
 * اگر متن هم داده شده باشد (هر خط یک جمله)، خطوط به همین بازه‌ها نسبت داده می‌شوند.
 * نتیجه همیشه در صفحهٔ ویرایش قابل اصلاح است (مرزها را می‌شود جابه‌جا کرد، جمله‌ها را ادغام یا حذف کرد).
 *
 * منطق خالص — بدون DOM.
 */
import type { Seg } from './shadowSubtitles';

const r3 = (n: number) => Math.round(n * 1000) / 1000;

const percentile = (arr: number[], p: number): number => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))];
};

export interface SegmentOpts {
  minSilence?: number;   // مکثی که جمله را می‌شکند (ثانیه)
  minSpeech?: number;    // کوتاه‌تر از این، نویز حساب می‌شود
  maxSeg?: number;       // بلندتر از این در آرام‌ترین نقطه شکسته می‌شود
  minSeg?: number;       // کوتاه‌تر از این با همسایه ادغام می‌شود
  padStart?: number;
  padEnd?: number;
}

/** frames: انرژی (RMS) هر قاب frameSec ثانیه‌ای؛ خروجی: بازه‌های گفتار بدون متن */
export function segmentBySilence(frames: number[], frameSec: number, duration: number, o: SegmentOpts = {}): Seg[] {
  const minSilence = o.minSilence ?? 0.45;
  const minSpeech = o.minSpeech ?? 0.25;
  const maxSeg = o.maxSeg ?? 14;
  const minSeg = o.minSeg ?? 0.9;
  const padStart = o.padStart ?? 0.12;
  const padEnd = o.padEnd ?? 0.22;
  const n = frames.length;
  if (!n || frameSec <= 0) return [];

  // کف نویز از پایین‌ترین ۳٪ قاب‌ها (با p10 در گفتار بدون مکث کافی، کف را بالا می‌برد و همه‌چیز سکوت حساب می‌شد)
  const floor = percentile(frames, 0.03);
  const loud = percentile(frames, 0.9);
  // سقف loud*0.5: وقتی اصلاً سکوتی نیست آستانه از خود گفتار بالاتر نرود
  const thr = Math.max(Math.min(Math.max(floor * 2.5, loud * 0.1), loud * 0.5), 1e-5);
  const active = frames.map(v => v > thr);

  // مکث‌های کوتاه‌تر از minSilence پل می‌شوند
  const gapFrames = Math.max(1, Math.round(minSilence / frameSec));
  let i = 0;
  while (i < n) {
    if (!active[i]) {
      let j = i;
      while (j < n && !active[j]) j++;
      const isEdge = i === 0 || j === n;
      if (!isEdge && j - i < gapFrames) for (let k = i; k < j; k++) active[k] = true;
      i = j;
    } else i++;
  }

  // دنباله‌های فعال → بازه
  const runs: [number, number][] = [];
  i = 0;
  while (i < n) {
    if (active[i]) {
      let j = i;
      while (j < n && active[j]) j++;
      if ((j - i) * frameSec >= minSpeech) runs.push([i, j]);
      i = j;
    } else i++;
  }

  let segs: Seg[] = runs.map(([a, b]) => ({
    start: Math.max(0, a * frameSec - padStart),
    end: Math.min(duration || n * frameSec, b * frameSec + padEnd),
    de: ''
  }));
  // هم‌پوشانی ناشی از پدینگ
  for (let k = 1; k < segs.length; k++) {
    if (segs[k].start < segs[k - 1].end) {
      const mid = (segs[k].start + segs[k - 1].end) / 2;
      segs[k - 1].end = mid; segs[k].start = mid;
    }
  }

  // شکستن بازه‌های خیلی بلند در آرام‌ترین نقطهٔ میانی
  const split = (s: Seg): Seg[] => {
    if (s.end - s.start <= maxSeg) return [s];
    const a = Math.floor((s.start + (s.end - s.start) * 0.3) / frameSec);
    const b = Math.floor((s.start + (s.end - s.start) * 0.7) / frameSec);
    let best = a;
    for (let k = a; k <= Math.min(b, n - 1); k++) if (frames[k] < frames[best]) best = k;
    const cut = best * frameSec;
    if (cut <= s.start + 0.5 || cut >= s.end - 0.5) return [s];
    return [...split({ ...s, end: cut }), ...split({ ...s, start: cut })];
  };
  segs = segs.flatMap(split);

  // بازه‌های خیلی کوتاه با همسایهٔ نزدیک‌تر ادغام می‌شوند
  let changed = true;
  while (changed && segs.length > 1) {
    changed = false;
    for (let k = 0; k < segs.length; k++) {
      if (segs[k].end - segs[k].start >= minSeg) continue;
      const gapPrev = k > 0 ? segs[k].start - segs[k - 1].end : Infinity;
      const gapNext = k < segs.length - 1 ? segs[k + 1].start - segs[k].end : Infinity;
      if (Math.min(gapPrev, gapNext) > 1.2) continue; // تنها و دور از همه: نگه دار
      if (gapPrev <= gapNext) { segs[k - 1] = { ...segs[k - 1], end: segs[k].end }; segs.splice(k, 1); }
      else { segs[k + 1] = { ...segs[k + 1], start: segs[k].start }; segs.splice(k, 1); }
      changed = true;
      break;
    }
  }
  return segs.map(s => ({ ...s, start: r3(s.start), end: r3(s.end) }));
}

/**
 * خطوط متن را روی بازه‌ها بنشان.
 * - تعداد برابر: یک‌به‌یک.
 * - بازه‌ها بیشتر: نزدیک‌ترین بازه‌ها (کمترین فاصله) ادغام می‌شوند.
 * - خطوط بیشتر: خطوط بین بازه‌ها به نسبت طول پخش می‌شوند و زمانِ هر بازه به نسبت تعداد حروف خطوطش تقسیم می‌شود.
 */
export function alignLines(segsIn: Seg[], lines: string[]): { segs: Seg[]; exact: boolean } {
  const L = lines.map(l => l.trim()).filter(Boolean);
  if (!L.length) return { segs: segsIn.map(s => ({ ...s, de: '' })), exact: false };
  if (!segsIn.length) return { segs: [], exact: false };
  let segs = segsIn.map(s => ({ ...s }));
  const exact = segs.length === L.length;

  while (segs.length > L.length) {
    let bi = 0, bg = Infinity;
    for (let k = 0; k < segs.length - 1; k++) {
      const g = segs[k + 1].start - segs[k].end;
      if (g < bg) { bg = g; bi = k; }
    }
    segs.splice(bi, 2, { start: segs[bi].start, end: segs[bi + 1].end, de: '' });
  }

  if (segs.length === L.length) return { segs: segs.map((s, k) => ({ ...s, de: L[k] })), exact };

  // خطوط بیشتر از بازه‌ها
  const totalDur = segs.reduce((a, s) => a + (s.end - s.start), 0) || 1;
  const totalChars = L.reduce((a, l) => a + l.length, 0) || 1;
  const groups: string[][] = segs.map(() => []);
  let li = 0, cumChars = 0, cumDur = 0;
  segs.forEach((s, k) => {
    cumDur += s.end - s.start;
    const target = (cumDur / totalDur) * totalChars;
    const segsLeft = segs.length - k - 1;
    while (li < L.length - segsLeft && (groups[k].length === 0 || cumChars + L[li].length / 2 <= target)) {
      groups[k].push(L[li]); cumChars += L[li].length; li++;
    }
  });
  while (li < L.length) groups[groups.length - 1].push(L[li++]);

  const out: Seg[] = [];
  segs.forEach((s, k) => {
    const g = groups[k];
    const chars = g.reduce((a, l) => a + l.length, 0) || 1;
    let t = s.start;
    g.forEach((line, idx) => {
      const end = idx === g.length - 1 ? s.end : t + ((s.end - s.start) * line.length) / chars;
      out.push({ start: r3(t), end: r3(end), de: line });
      t = end;
    });
  });
  return { segs: out, exact: false };
}

/** اندیسِ جمله‌ای که زمان t داخل آن است (یا نزدیک‌ترین جملهٔ قبلی)؛ -1 اگر هیچ */
export function segIndexAt(segs: { start: number; end: number }[], t: number): number {
  if (!segs.length) return -1;
  let idx = -1;
  for (let k = 0; k < segs.length; k++) {
    if (t >= segs[k].start - 0.05) idx = k; else break;
  }
  return idx;
}
