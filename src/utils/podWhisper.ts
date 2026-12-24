/**
 * منطق خالصِ متن‌سازی (بدون DOM، برای آزمون با tsx):
 * بازه‌ها، اعتبارسنجی زمان، و زمان‌دار کردن متن موجود با خروجی Whisper بدون تغییر خود متن.
 */
import type { Seg } from './shadowSubtitles';

export interface Span { from: number; to: number }
export const MAX_REQ = 600, MIN_REQ = 30; // محدودیت هر درخواست Worker (ثانیه)

/** جمله‌های متن بی‌زمان؛ خروجی باید همیشه برای یک ورودی یکسان باشد */
export const sentences = (lines: string[]): string[] =>
  lines.flatMap(l => l.split(/(?<=[.!?…])\s+/)).map(s => s.trim()).filter(Boolean);

/** آیا بازه‌ها (با هر واحدی) کل [from, to] را پوشش می‌دهند؟ */
export const covers = (ranges: Span[], from: number, to: number, slack = 0): boolean => {
  let at = from;
  for (const r of [...ranges].sort((a, b) => a.from - b.from)) {
    if (r.from > at + slack) break;
    at = Math.max(at, r.to);
  }
  return at >= to - slack;
};

/** تقسیم بازهٔ بلند به تکه‌های حداکثر ۱۰ دقیقه‌ای؛ تکهٔ آخرِ خیلی کوتاه ساخته نمی‌شود */
export const splitSpan = ({ from, to }: Span): Span[] => {
  const out: Span[] = [];
  let a = from;
  while (to - a > MAX_REQ) {
    const b = to - a - MAX_REQ < MIN_REQ ? a + MAX_REQ - MIN_REQ : a + MAX_REQ;
    out.push({ from: a, to: b }); a = b;
  }
  out.push({ from: a, to });
  return out;
};

/** بازه‌ای که واقعاً از Worker خواسته می‌شود (دست‌کم ۳۰ ثانیه)؛ اضافه‌اش بعداً بریده می‌شود */
export const requestSpan = ({ from, to }: Span, dur: number): Span => {
  const len = Math.max(MIN_REQ, to - from);
  const a = dur && from + len > dur ? Math.max(0, Math.floor(dur - len)) : from;
  return { from: a, to: a + len };
};

export const within = (segs: Seg[], { from, to }: Span) =>
  segs.filter(s => { const mid = (s.start + s.end) / 2; return mid >= from && mid < to; });

/** ارقام فارسی/عربی هم پذیرفته می‌شوند؛ خانهٔ خالی = صفر؛ نامعتبر = NaN */
const num = (s: string) => {
  const t = s.trim().replace(/[۰-۹٠-٩]/g, d => String(d.charCodeAt(0) & 15));
  return t === '' ? 0 : /^\d{1,3}$/.test(t) ? Number(t) : NaN;
};

export const mmss = (sec: number) =>
  `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

export type TimeFields = { min: string; sec: string };

/** dur = 0 یعنی طول صدا هنوز معلوم نیست */
export const checkSpan = (s: TimeFields, e: TimeFields, dur: number): { span?: Span; error?: string } => {
  const [sm, ss, em, es] = [num(s.min), num(s.sec), num(e.min), num(e.sec)];
  if ([sm, ss, em, es].some(Number.isNaN)) return { error: 'فقط عدد وارد کن.' };
  if (ss > 59 || es > 59) return { error: 'ثانیه باید بین ۰۰ تا ۵۹ باشد.' };
  const from = sm * 60 + ss, to = em * 60 + es;
  if (from >= to) return { error: 'زمان شروع باید قبل از زمان پایان باشد.' };
  if (dur && to > Math.ceil(dur)) return { error: `پایان بازه از طول صدا (${mmss(dur)}) بیشتر است.` };
  return { span: { from, to } };
};

const norm = (w: string) => w.toLowerCase().replace(/ß/g, 'ss').replace(/[^\p{L}\p{N}]/gu, '');
const words = (t: string) => t.split(/\s+/).map(norm).filter(Boolean);

/**
 * زمان جمله‌های متن اصلی از روی خروجی Whisper (هم‌ترازی واژه‌به‌واژه).
 * خروجی: Map از شمارهٔ جمله به زمان آن. خالی = متن با این صدا جور نیست.
 */
export function alignText(text: string[], heard: Seg[]): Map<number, { start: number; end: number }> {
  const a: { w: string; t: number; z: number }[] = [];
  for (const s of heard) {
    const ws = words(s.de), step = (s.end - s.start) / Math.max(1, ws.length);
    ws.forEach((w, i) => a.push({ w, t: s.start + i * step, z: s.start + (i + 1) * step }));
  }
  const b: { w: string; line: number; pos: number }[] = [], count: number[] = [];
  text.forEach((s, line) => { const ws = words(s); count[line] = ws.length; ws.forEach((w, pos) => b.push({ w, line, pos })); });
  const out = new Map<number, { start: number; end: number }>();
  const n = a.length, m = b.length;
  if (!n || !m) return out;

  // هم‌ترازی نیمه‌سراسری: متنِ بیرون از بازهٔ شنیده‌شده هزینه‌ای ندارد
  const dir = new Uint8Array((n + 1) * (m + 1)); // 1=جفت 2=واژهٔ اضافهٔ شنیده 3=واژهٔ اضافهٔ متن
  let prev = new Int32Array(m + 1), row = new Int32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    row[0] = -i; dir[i * (m + 1)] = 2;
    for (let j = 1; j <= m; j++) {
      let best = prev[j - 1] + (a[i - 1].w === b[j - 1].w ? 3 : -1), d = 1;
      if (prev[j] - 1 > best) { best = prev[j] - 1; d = 2; }
      if (row[j - 1] - 1 > best) { best = row[j - 1] - 1; d = 3; }
      row[j] = best; dir[i * (m + 1) + j] = d;
    }
    [prev, row] = [row, prev];
  }
  let j = 0;
  for (let k = 1; k <= m; k++) if (prev[k] > prev[j]) j = k;

  const hits = new Map<number, { i: number; pos: number }[]>();
  let matched = 0;
  for (let i = n; i > 0 && j >= 0;) {
    const d = dir[i * (m + 1) + j];
    if (d === 1) {
      const y = b[j - 1];
      if (a[i - 1].w === y.w) { matched++; hits.set(y.line, [{ i: i - 1, pos: y.pos }, ...(hits.get(y.line) || [])]); }
      i--; j--;
    } else if (d === 3) j--; else i--;
  }
  if (matched < Math.max(3, n * 0.3)) return out;

  let last = 0;
  [...hits.keys()].sort((x, y) => x - y).forEach(line => {
    const h = hits.get(line)!;
    if (h.length < Math.max(1, Math.ceil(count[line] * 0.4))) return;
    const first = h[0], end = h[h.length - 1];
    const start = Math.max(last, a[Math.max(0, first.i - first.pos)].t);
    const stop = Math.max(start + 0.2, a[Math.min(n - 1, end.i + count[line] - 1 - end.pos)].z);
    out.set(line, { start, end: stop });
    last = start;
  });
  // جملهٔ تکیِ بدشنیده‌شده بین دو جملهٔ زمان‌دار، فاصلهٔ آن دو را می‌گیرد
  for (const [line, t] of [...out]) {
    const after = out.get(line + 2);
    if (after && !out.has(line + 1) && after.start > t.end) out.set(line + 1, { start: t.end, end: after.start });
  }
  return out;
}
