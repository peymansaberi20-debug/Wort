/**
 * shadowSubtitles.ts — زیرنویس/متن → جمله‌های زمان‌دار برای تب Shadowing
 *
 * ورودی‌های پشتیبانی‌شده (همه به یک متن چسبانده یا فایل .srt/.vtt/.txt):
 *   • SRT و WebVTT (خط «۰۰:۰۰:۰۱,۰۰۰ --> ۰۰:۰۰:۰۳,۵۰۰»)
 *   • متن کپی‌شده از «Show transcript» یوتیوب («۰:۰۴» تنها در یک خط و متن در خط بعد، یا «۰:۰۴ متن»)
 *   • متن ساده (هر خط یک جمله، بدون زمان) → زمان‌بندی با تشخیص سکوت (shadowSegmenter)
 *
 * این فایل فقط منطق خالص دارد (بدون DOM) تا با tsx تست شود.
 */

export interface Seg { start: number; end: number; de: string; fa?: string }

export type ParsedTranscript =
  | { kind: 'timed'; segs: Seg[] }
  | { kind: 'plain'; lines: string[] }
  | { kind: 'empty' };

const round = (n: number) => Math.round(n * 1000) / 1000;

/** «1:02:03.5» / «01:02,500» / «0:04» → ثانیه (null اگر زمان معتبر نباشد) */
export function parseTime(s: string): number | null {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?\s*$/.exec(s);
  if (!m) return null;
  const h = m[1] ? Number(m[1]) : 0;
  const min = Number(m[2]);
  const sec = Number(m[3]);
  if (sec > 59) return null;
  const frac = m[4] ? Number(m[4].padEnd(3, '0')) / 1000 : 0;
  return h * 3600 + min * 60 + sec + frac;
}

/** برچسب‌های HTML/VTT و نشانه‌های ASS را از متن زیرنویس پاک می‌کند */
export function cleanCueText(t: string): string {
  return t
    .replace(/<[^>]+>/g, '')
    .replace(/\{\\[^}]*\}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\[[^\]]*(musik|music|applaus|lachen)[^\]]*\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const ARROW = /(\S+)\s*-->\s*(\S+)/;

function parseCueBlocks(raw: string): Seg[] {
  const lines = raw.replace(/\r/g, '').replace(/^\uFEFF/, '').split('\n');
  const segs: Seg[] = [];
  let i = 0;
  while (i < lines.length) {
    const m = ARROW.exec(lines[i]);
    if (!m) { i++; continue; }
    const a = parseTime(m[1]);
    const b = parseTime(m[2]);
    i++;
    const txt: string[] = [];
    while (i < lines.length && lines[i].trim() !== '' && !ARROW.test(lines[i])) { txt.push(lines[i]); i++; }
    if (a == null || b == null) continue;
    // شمارهٔ cue بعدی (SRT) گاهی بلافاصله پایین می‌آید؛ اگر آخرین خط فقط عدد است و بعدش --> می‌آید حذفش کن
    if (txt.length && /^\d+$/.test(txt[txt.length - 1].trim()) && i < lines.length && ARROW.test(lines[i])) txt.pop();
    const de = cleanCueText(txt.join(' '));
    if (de) segs.push({ start: round(a), end: round(Math.max(b, a + 0.2)), de });
  }
  return segs;
}

const STAMP_LINE = /^\s*[\[(]?\s*((?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3})?)\s*[\])]?\s*(.*)$/;

/** متن کپی‌شده از پنل transcript یوتیوب. فقط اگر دست‌کم ۲ زمان صعودی باشد معتبر است. */
function parseStampedLines(raw: string): Seg[] | null {
  const lines = raw.replace(/\r/g, '').replace(/^\uFEFF/, '').split('\n');
  const cues: { start: number; text: string[] }[] = [];
  for (const ln of lines) {
    const m = STAMP_LINE.exec(ln);
    const t = m ? parseTime(m[1]) : null;
    if (m && t != null) {
      cues.push({ start: t, text: m[2].trim() ? [m[2].trim()] : [] });
    } else if (cues.length && ln.trim()) {
      cues[cues.length - 1].text.push(ln.trim());
    }
  }
  if (cues.length < 2) return null;
  for (let k = 1; k < cues.length; k++) if (cues[k].start < cues[k - 1].start) return null;
  const segs: Seg[] = [];
  cues.forEach((c, k) => {
    const de = cleanCueText(c.text.join(' '));
    if (!de) return;
    const next = cues[k + 1]?.start;
    const end = next != null && next > c.start ? next : c.start + 4;
    segs.push({ start: round(c.start), end: round(end), de });
  });
  return segs.length >= 2 ? segs : null;
}

/** تشخیص قالب و تبدیل به جمله‌های زمان‌دار یا فهرست خطوط ساده */
export function parseTranscript(raw: string): ParsedTranscript {
  const text = (raw || '').trim();
  if (!text) return { kind: 'empty' };
  if (ARROW.test(text)) {
    const segs = parseCueBlocks(text);
    if (segs.length) return { kind: 'timed', segs };
  }
  const stamped = parseStampedLines(text);
  if (stamped) return { kind: 'timed', segs: stamped };
  const lines = text.replace(/\r/g, '').split('\n').map(cleanCueText).filter(Boolean);
  return lines.length ? { kind: 'plain', lines } : { kind: 'empty' };
}

/** آیا متن با نشانهٔ پایان جمله تمام می‌شود؟ (. ! ? … و گیومه/پرانتز بسته بعدش) */
export const endsSentence = (t: string): boolean => /[.!?…]["“”„»)\]]*\s*$/.test(t.trim());

/**
 * زیرنویس‌ها معمولاً تکه‌تکه‌اند؛ برای شدوینگ جملهٔ کامل لازم است.
 * cueهای پشت‌سرهم را تا نشانهٔ پایان جمله (یا سقف طول/زمان) یکی می‌کند.
 */
export function mergeCues(segs: Seg[], opts: { maxDur?: number; maxChars?: number; minDur?: number; maxGap?: number } = {}): Seg[] {
  const maxDur = opts.maxDur ?? 14;
  const maxChars = opts.maxChars ?? 220;
  const minDur = opts.minDur ?? 0.8;
  const maxGap = opts.maxGap ?? 1.5;
  const out: Seg[] = [];
  let cur: Seg | null = null;
  const flush = () => { if (cur) { out.push(cur); cur = null; } };
  for (const s of segs) {
    if (cur && s.start - cur.end > maxGap) flush();
    cur = cur
      ? { start: cur.start, end: Math.max(cur.end, s.end), de: `${cur.de} ${s.de}`.replace(/\s+/g, ' ').trim() }
      : { ...s };
    const dur = cur.end - cur.start;
    if ((endsSentence(cur.de) && dur >= minDur) || dur >= maxDur || cur.de.length >= maxChars) flush();
  }
  flush();
  return out;
}

/** مرز آخر را با طول رسانه و ترتیب درست می‌کند؛ بخش‌های خارج از فایل حذف می‌شوند */
export function fixSegs(segs: Seg[], duration: number): Seg[] {
  const out: Seg[] = [];
  for (const s of segs) {
    let start = Math.max(0, s.start);
    let end = s.end;
    if (duration > 0) { if (start >= duration - 0.2) continue; end = Math.min(end, duration); }
    if (end - start < 0.2) end = start + 0.2;
    out.push({ ...s, start: round(start), end: round(end) });
  }
  return out;
}

/** سرتیتر کوتاه از نام فایل برای عنوان کلیپ */
export const titleFromFileName = (name: string): string =>
  (name || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' ').trim() || 'کلیپ';
