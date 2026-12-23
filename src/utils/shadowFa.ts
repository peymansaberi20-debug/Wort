/** ترجمهٔ فارسی همهٔ جمله‌ها یک‌جا: اول زیرنویس فارسی خود ویدیو، وگرنه (با تأیید کاربر) هوش مصنوعی */
import { aiLines, cacheGet, translateLines } from './faTranslate';
import { fetchSubs, getSubKey, toSrt } from './shadowFetchSubs';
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

/** جای خالیِ خطِ ترجمه‌نشده در متن بدون زمان */
const GAP = '—';

/**
 * ادامهٔ ترجمه روی متن موجودِ کادر فارسی: ترجمه‌های قبلی حفظ می‌شوند و تکرار نمی‌شوند.
 * todo = جمله‌های بی‌ترجمه؛ render = متن تازهٔ کادر. null = کادر زمان‌دار است ولی متن آلمانی نه.
 */
export function resumeFa(list: Seg[], timed: boolean, box: string) {
  const p = parseTranscript(box);
  if (!timed && p.kind === 'timed') return null;
  const lines = p.kind === 'plain' ? p.lines : [];
  const old = list.map((_, i) => (lines[i] && lines[i] !== GAP ? lines[i] : ''));
  const cues = p.kind === 'timed' ? p.segs : [];
  const covered = (s: Seg) => cues.some(c => Math.min(c.end, s.end) - Math.max(c.start, s.start) > 0.5 * Math.min(c.end - c.start, s.end - s.start));
  const open = list.map((s, i) => !old[i] && !covered(s));
  return {
    todo: list.filter((_, i) => open[i]).map(s => s.de),
    render(map: Map<string, string>): string {
      if (!timed) {
        const out = list.map((s, i) => old[i] || (open[i] && map.get(s.de)) || GAP);
        while (out.length && out[out.length - 1] === GAP) out.pop();
        return [...out, ...lines.slice(list.length)].join('\n');
      }
      const all = [...cues, ...list.map((s, i) => ({ ...s, de: old[i] || (open[i] && map.get(s.de)) || '' }))
        .filter(s => s.de)].sort((a, b) => a.start - b.start);
      return toSrt(all.map(c => ({ text: c.de, offset: c.start * 1000, duration: (c.end - c.start) * 1000 })));
    },
  };
}

/**
 * متن بدون زمان: اگر جمله‌های ساخته‌شده با خطوط متن یکی نیستند، ترجمهٔ ماشینیِ کادر (خط‌به‌خط)
 * جابه‌جا می‌نشیند؛ پس کنار گذاشته می‌شود تا بر اساس خودِ جمله ترجمه شود. متن دستی کاربر دست نمی‌خورد.
 */
export function usableFa(segs: Seg[], lines: string[], box: string): string {
  if (segs.every((s, i) => s.de === lines[i])) return box;
  const p = parseTranscript(box);
  const norm = (t: string) => t.replace(/\s+/g, ' ').trim();
  const machine = p.kind === 'plain' && p.lines.every((l, i) => l === GAP || l === norm(cacheGet(lines[i] || '') || ''));
  return machine ? '' : box;
}

/** ترجمهٔ دستی کاربر: زمان‌دار بر اساس زمان، ساده بر اساس شمارهٔ خط */
export function withFa(segs: Seg[], text: string): Seg[] {
  if (!text.trim()) return segs;
  const p = parseTranscript(text);
  return segs.map((s, i) => {
    const fa = p.kind === 'timed' ? p.segs.filter(x => { const m = (x.start + x.end) / 2; return m >= s.start && m < s.end; }).map(x => x.de).join(' ') : p.kind === 'plain' && p.lines[i] !== GAP ? p.lines[i] : '';
    return fa ? { ...s, fa } : s;
  });
}
