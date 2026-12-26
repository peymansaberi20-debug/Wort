/** زیرنویس هوش مصنوعی برای یک بازهٔ دلخواه: تکه‌تکه فرستاده می‌شود و بخش‌های آماده دوباره ساخته نمی‌شوند */
import { parseTime, parseTranscript, type Seg } from './shadowSubtitles';
import { toSrt } from './shadowFetchSubs';

export type Range = [number, number];
export const PART = 180;      // طول هر درخواست (ثانیه)
const TAIL = 5;               // تا جملهٔ آخرِ تکه نصفه نماند
const GAP = 20;               // فاصلهٔ بیشتر از این در زیرنویس موجود = هنوز ساخته نشده
const KEY = 'shadow_ai_parts_';

export const clock = (s: number) => {
  const t = Math.max(0, Math.round(s)), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, ss = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};
/** «۱۲:۳۰»، «1:02:00» یا عدد تنها (دقیقه) */
export function readClock(v: string): number | null {
  const s = v.trim().replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  return /^\d{1,3}$/.test(s) ? Number(s) * 60 : parseTime(s);
}

export function mergeRanges(list: Range[], gap = 1): Range[] {
  const out: Range[] = [];
  for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a - last[1] <= gap) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
/** بخش‌هایی از want که هنوز پوشش داده نشده‌اند (تکه‌های خیلی کوچک نادیده) */
export function missing([from, to]: Range, covered: Range[]): Range[] {
  const out: Range[] = [];
  let at = from;
  for (const [a, b] of mergeRanges(covered)) {
    if (b <= at || a >= to) continue;
    if (a > at) out.push([at, a]);
    at = Math.max(at, b);
  }
  if (at < to) out.push([at, to]);
  return out.filter(([a, b]) => b - a >= 5);
}
export const split = (list: Range[], size = PART): Range[] => list.flatMap(([a, b]) => {
  const out: Range[] = [];
  for (let s = a; s < b; s += size) out.push([s, Math.min(b, s + size)]);
  return out;
});

/** مدل گاهی زمان را از اول تکه می‌دهد و گاهی از اول ویدیو */
export function absolute(times: number[], from: number, to: number): number[] {
  if (!times.length || from <= 0) return times;
  const relative = Math.min(...times) < from - TAIL && Math.max(...times) <= to - from + TAIL * 2;
  return relative ? times.map(t => t + from) : times;
}

const inside = (t: number, list: Range[]) => list.some(([a, b]) => t >= a && t < b);
const withEnds = (lines: { start: number; de: string }[]): Seg[] =>
  lines.map((l, i) => ({ start: l.start, end: Math.min(l.start + 8, lines[i + 1]?.start ?? l.start + 4), de: l.de }));

type Saved = { ranges: Range[]; segs: Seg[] };
export const loadParts = (id: string): Saved => {
  try { const p = JSON.parse(localStorage.getItem(KEY + id) || 'null'); if (p?.ranges && p?.segs) return p; } catch { /* خراب */ }
  return { ranges: [], segs: [] };
};
const saveParts = (id: string, p: Saved) => { try { localStorage.setItem(KEY + id, JSON.stringify(p)); } catch { /* حافظه پر */ } };

export const readSegs = (text: string): Seg[] => { const p = parseTranscript(text); return p.kind === 'timed' ? p.segs : []; };
/** بازه‌هایی که همین حالا زیرنویس دارند (از زیرنویس موجود و ساخته‌های قبلی) */
export const readyRanges = (id: string, existing: string): Range[] =>
  mergeRanges([...mergeRanges(readSegs(existing).map(s => [s.start, s.end] as Range), GAP), ...loadParts(id).ranges]);

export interface AiRun {
  id: string; from: number; to: number; existing: string; redo?: boolean;
  /** خط‌های «زمان متن» برای یک بازه */
  transcribe: (from: number, to: number) => Promise<string>;
  /** متن کاملِ ادغام‌شده، بعد از هر تکه */
  onPart: (srt: string, done: number, total: number) => void;
  stopped?: () => boolean;
  wait?: (ms: number) => Promise<unknown>;
}

export async function runAiSubs(o: AiRun): Promise<{ made: number; total: number }> {
  const wait = o.wait || ((ms: number) => new Promise(r => setTimeout(r, ms)));
  const want: Range = [o.from, o.to];
  let base = readSegs(o.existing);
  const saved = loadParts(o.id);
  if (o.redo) {
    base = base.filter(s => !inside(s.start, [want]));
    saved.segs = saved.segs.filter(s => !inside(s.start, [want]));
    saved.ranges = missingAll(saved.ranges, want);
  }
  const own = mergeRanges(base.map(s => [s.start, s.end] as Range), GAP);
  const covered = o.redo ? [] : mergeRanges([...own, ...saved.ranges]);
  const parts = split(missing(want, covered));
  // ساخته‌های قبلی که در متن فعلی نیستند، بدون هزینه برمی‌گردند
  let all = [...base, ...saved.segs.filter(s => !inside(s.start, own))].sort((a, b) => a.start - b.start);
  const emit = (done: number) => { if (all.length) o.onPart(toSrt(all.map(s => ({ text: s.de, offset: s.start * 1000, duration: (s.end - s.start) * 1000 }))), done, parts.length); };
  emit(0);
  for (let i = 0; i < parts.length; i++) {
    const [a, b] = parts[i];
    let text = '';
    for (let tries = 0; ; tries++) {
      if (o.stopped?.()) return { made: i, total: parts.length };
      try { text = await o.transcribe(a, b + TAIL); break; }
      catch (e: any) {
        if (/گفتاری پیدا نکرد/.test(e?.message || '')) break;
        if (tries >= 2 || /کلید/.test(e?.message || '')) throw new Error(`${e?.message || 'خطا'} (${i} تکه از ${parts.length} ساخته و ذخیره شد؛ دوباره بزن تا بقیه ساخته شود.)`);
        await wait(/سقف/.test(e?.message || '') ? 40000 : 3000);
      }
    }
    if (o.stopped?.()) return { made: i, total: parts.length };
    const raw = text.split('\n').flatMap(l => { const m = /^(\S+)\s+(.+)$/.exec(l); const t = m ? parseTime(m[1]) : null; return m && t != null ? [{ start: t, de: m[2] }] : []; });
    const times = absolute(raw.map(r => r.start), a, b);
    const fresh = withEnds(raw.map((r, k) => ({ ...r, start: times[k] }))).filter(s => s.start >= a - 1 && s.start < b && !inside(s.start, covered));
    all = [...all, ...fresh].sort((x, y) => x.start - y.start);
    saved.segs = [...saved.segs, ...fresh];
    saved.ranges = mergeRanges([...saved.ranges, [a, b]]);
    saveParts(o.id, saved);
    emit(i + 1);
  }
  return { made: parts.length, total: parts.length };
}

/** کم‌کردن یک بازه از فهرست بازه‌ها */
const missingAll = (list: Range[], [a, b]: Range): Range[] =>
  list.flatMap(([x, y]) => [[x, Math.min(y, a)], [Math.max(x, b), y]] as Range[]).filter(([x, y]) => y > x);
