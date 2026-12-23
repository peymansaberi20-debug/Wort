/** ترجمهٔ فارسی همهٔ جمله‌ها یک‌جا: اول زیرنویس فارسی خود ویدیو، وگرنه (با تأیید کاربر) هوش مصنوعی */
import { aiLines, translateLines } from './faTranslate';
import { fetchSubs, getSubKey } from './shadowFetchSubs';
import { parseTranscript, type Seg } from './shadowSubtitles';

/** فقط زیرنویس فارسی خود ویدیو (Supadata) */
export async function subsFa(segs: Seg[], ytId?: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ytId && getSubKey()) {
    try {
      const r = await fetchSubs(ytId, 'fa');
      const p = r.lang.startsWith('fa') ? parseTranscript(r.srt) : null;
      if (p?.kind === 'timed') for (const s of segs) {
        const fa = p.segs.filter(x => { const mid = (x.start + x.end) / 2; return mid >= s.start && mid < s.end; }).map(x => x.de).join(' ');
        if (fa) out.set(s.de, fa);
      }
    } catch { /* زیرنویس فارسی ندارد */ }
  }
  return out;
}

/** ترجمهٔ گروهی با هوش مصنوعی */
export const aiFa = (rest: Seg[]) => aiLines(rest.map(s => s.de));

/** ترجمه طبق موتور انتخابی تنظیمات */
export const autoFa = (list: Seg[]) => translateLines(list.map(s => s.de));

/** ترجمهٔ دستی کاربر: زمان‌دار بر اساس زمان، ساده بر اساس شمارهٔ خط */
export function withFa(segs: Seg[], text: string): Seg[] {
  if (!text.trim()) return segs;
  const p = parseTranscript(text);
  return segs.map((s, i) => {
    const fa = p.kind === 'timed' ? p.segs.filter(x => { const m = (x.start + x.end) / 2; return m >= s.start && m < s.end; }).map(x => x.de).join(' ') : p.kind === 'plain' ? p.lines[i] : '';
    return fa ? { ...s, fa } : s;
  });
}
