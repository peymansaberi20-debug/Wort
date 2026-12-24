/** زیرنویس صفحهٔ تماشا: جمله‌بندی، توقف پایان جمله و انتخاب بازه (منطق خالص، بدون DOM) */
import { cleanCueText, mergeCues, type Seg } from './shadowSubtitles';
import type { Cue } from './videoSearch';
import type { ShadowClip, ShadowSource } from './shadowStore';

/** تکه‌های زیرنویس: مرتب و بدون متن خالی؛ متن و زمان فقط از خود زیرنویس */
export const cleanCues = (cues: Cue[]): Seg[] => cues
  .map(c => ({ start: c.start, end: c.end, de: cleanCueText(c.text) }))
  .filter(c => c.de)
  .sort((a, b) => a.start - b.start);

/** جمله‌های کامل برای تماشا؛ پایان هیچ جمله‌ای از شروع جملهٔ بعد جلو نمی‌زند */
export const toSentences = (cues: Seg[]): Seg[] => mergeCues(cues)
  .map((s, i, all) => ({ ...s, end: Math.max(s.start + 0.2, Math.min(s.end, all[i + 1]?.start ?? s.end)) }));

/** تکه‌های زیرنویسِ جملهٔ from تا to (شامل هر دو) */
export const cuesInRange = (cues: Seg[], sentences: Seg[], from: number, to: number): Seg[] => {
  const a = sentences[from]?.start ?? Infinity;
  const b = sentences[to + 1]?.start ?? Infinity;
  return cues.filter(c => c.start >= a && c.start < b);
};

/** کمی زودتر از پایان می‌ایستیم تا اول واژهٔ بعدی شنیده نشود */
const LEAD = 0.06;

/**
 * جمله‌ای که پایانش بین دو خوانش پشت‌سرهمِ زمان رد شده، وگرنه -1.
 * پرش (جلو/عقب بردن) حساب نمی‌شود. floor = جمله‌ای که خودمان به آن رفته‌ایم: اگر پخش‌کننده
 * کمی قبل از شروعش بنشیند، پایان جملهٔ قبلی نباید دوباره توقف بدهد.
 */
export function crossedEnd(sentences: Seg[], prev: number, now: number, floor = 0): number {
  if (now <= prev || now - prev > 1) return -1;
  const nearFloor = !!sentences[floor] && now > sentences[floor].start - 0.5;
  for (let k = nearFloor ? floor : 0; k < sentences.length; k++) {
    const at = sentences[k].end - LEAD;
    if (prev < at && now >= at) return k;
  }
  return -1;
}

/** تمرین ساخته‌شدهٔ قبلی از همین ویدیو و همین بازه (تا تکراری ساخته نشود) */
export function findSameClip(clips: ShadowClip[], source: ShadowSource, title: string, segs: Seg[]): ShadowClip | undefined {
  const near = (a?: number, b?: number) => a != null && b != null && Math.abs(a - b) < 0.5;
  const same = (s?: ShadowSource) => !!s && s.type === source.type
    && (s.type === 'youtube' ? s.id === (source as typeof s).id : s.url === source.url);
  return clips.find(c => same(c.source) && (c.title === title
    || (near(c.segs[0]?.start, segs[0]?.start) && near(c.segs[c.segs.length - 1]?.end, segs[segs.length - 1]?.end))));
}
