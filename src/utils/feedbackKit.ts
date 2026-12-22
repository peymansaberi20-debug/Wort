/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * feedbackKit.ts — «یک قاعدهٔ واحد» برای تصحیح، ایرادگیری و نمره‌دهی همهٔ تمرین‌ها
 *
 * الگو = تمرین «متن جای‌خالی حروف اضافه»:
 *   ۱) تصحیح و نمره کاملاً محلی و فوری است (بدون توکن)
 *   ۲) اول «پاسخ پایه» دیده می‌شود: پاسخ درست + دستهٔ گرامری + قاعدهٔ آماده
 *   ۳) فقط اگر کاربر بزند «چرا؟»، معلم (AI) توضیح می‌دهد — و آن توضیح در حافظه کش می‌شود
 *      تا برای همان خطا هیچ‌وقت دوباره توکن خرج نشود
 *   ۴) بعد از توضیح می‌شود با معلم چت کرد (InlineTeacherChat)
 *
 * این فایل فقط منطق است (بدون React)؛ ظاهر در components/FeedbackKit.tsx.
 */
import { addErrors } from './errorBook';
import { describeAiError, generateText, hasApiKey, unwrapChatText } from './aiProvider';
import { analyzeMistake, closestAnswer } from './mistakes';
import { hash } from './trainerKit';

/* ───────────────────────────── انواع ───────────────────────────── */

/** ok = درست · close = تقریباً درست (نیم‌امتیاز) · bad = غلط · empty = بی‌پاسخ */
export type FbVerdict = 'ok' | 'close' | 'bad' | 'empty';

export interface FbItem {
  id: string | number;
  /** جملهٔ آلمانی؛ اگر جای خالی دارد با «___» (برای نمایش، پرامپت و دفتر خطاها) */
  prompt: string;
  /** پاسخ زبان‌آموز (خالی = بی‌پاسخ) */
  given: string;
  /** پاسخ‌های درست؛ اولی پاسخ اصلی است */
  correct: string[];
  verdict: FbVerdict;
  /** دستهٔ گرامری به فارسی (برای نمودار ضعف‌ها) */
  tag?: string;
  /** قاعدهٔ آمادهٔ فارسی = «پاسخ پایه» که قبل از هر توکن نشان داده می‌شود */
  rule?: string;
  /** نکتهٔ «تقریباً درست» مخصوص همان تمرین (اگر داشت؛ وگرنه تحلیل محلی عمومی) */
  near?: string;
  /** ترجمهٔ فارسی جملهٔ درست */
  fa?: string;
  /** تمرین‌هایی که خودشان توضیح AI دارند (مثل دیالوگ): دکمهٔ «چرا؟» نشان داده نمی‌شود، فقط چت */
  noWhy?: boolean;
  /** نمرهٔ ۰ تا ۱۰۰ وقتی تصحیح با AI است */
  score100?: number;
  /** نوع خطا در دفتر خطاها و منبع */
  errType?: string;
  src?: string;
}

export interface FbSummary {
  total: number;
  ok: number;
  close: number;
  bad: number;
  empty: number;
  /** امتیاز: درست = ۱، تقریباً درست = ۰٫۵ */
  points: number;
  pct: number;
  band: FbBand;
}

export interface FbBand {
  emoji: string;
  label: string;
  tone: 'green' | 'blue' | 'amber' | 'red';
}

/* ───────────────────────────── مقایسه ───────────────────────────── */

/** نرمال‌سازی مشترک: حروف کوچک، بدون نقطه‌گذاری کناری، فاصلهٔ تکراری حذف */
export const fbNorm = (s: string | null | undefined): string =>
  String(s ?? '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"„“”'’]+$/g, '')
    .replace(/^[.,!?;:"„“”'’]+/g, '')
    .replace(/\s+/g, ' ');

/** درست/غلط/خالی با نرمال‌سازی مشترک (تمرین می‌تواند matcher خودش را بدهد) */
export function fbVerdict(given: string, correct: string[], match?: (g: string, c: string) => boolean): FbVerdict {
  if (!String(given ?? '').trim()) return 'empty';
  const eq = match || ((g: string, c: string) => fbNorm(g) === fbNorm(c));
  return correct.some(c => eq(given, c)) ? 'ok' : 'bad';
}

/** ساخت یک FbItem با کمترین تکرار؛ فیلدهای اختیاری مستقیم پاس می‌شوند */
export function fbMake(base: Omit<FbItem, 'verdict'> & { verdict?: FbVerdict }, match?: (g: string, c: string) => boolean): FbItem {
  return { ...base, verdict: base.verdict ?? fbVerdict(base.given, base.correct, match) };
}

export const fbIsOk = (it: FbItem): boolean => it.verdict === 'ok';
export const fbIsWrong = (it: FbItem): boolean => it.verdict === 'bad' || it.verdict === 'empty';

/* ───────────────────────────── نمره‌دهی ───────────────────────────── */

/** یک مقیاس برای همهٔ تمرین‌ها: ≥۹۰ عالی · ≥۷۵ خیلی خوب · ≥۶۰ خوب · ≥۵۰ قابل‌قبول · کمتر = نیاز به تمرین */
export function fbBand(pct: number): FbBand {
  if (pct >= 90) return { emoji: '🏆', label: 'عالی', tone: 'green' };
  if (pct >= 75) return { emoji: '🎉', label: 'خیلی خوب', tone: 'green' };
  if (pct >= 60) return { emoji: '👍', label: 'خوب', tone: 'blue' };
  if (pct >= 50) return { emoji: '🙂', label: 'قابل‌قبول', tone: 'amber' };
  return { emoji: '💪', label: 'نیاز به تمرین', tone: 'red' };
}

export function fbScore(items: FbItem[]): FbSummary {
  const total = items.length;
  const ok = items.filter(i => i.verdict === 'ok').length;
  const close = items.filter(i => i.verdict === 'close').length;
  const empty = items.filter(i => i.verdict === 'empty').length;
  const bad = items.filter(i => i.verdict === 'bad').length;
  const points = ok + close * 0.5;
  const pct = total ? Math.round((points / total) * 100) : 0;
  return { total, ok, close, bad, empty, points, pct, band: fbBand(pct) };
}

/** خلاصهٔ نمره از روی عدد خام (برای تمرین‌هایی که آیتم‌به‌آیتم ثبت نمی‌کنند) */
export function fbSummaryFrom(ok: number, total: number): FbSummary {
  const pct = total ? Math.round((ok / total) * 100) : 0;
  return { total, ok, close: 0, bad: Math.max(0, total - ok), empty: 0, points: ok, pct, band: fbBand(pct) };
}

/** عملکرد به تفکیک دستهٔ گرامری؛ ضعیف‌ترین اول */
export function fbTagStats(items: FbItem[]): { tag: string; ok: number; n: number }[] {
  const m = new Map<string, { ok: number; n: number }>();
  items.forEach(i => {
    if (!i.tag) return;
    const c = m.get(i.tag) || { ok: 0, n: 0 };
    c.n++;
    if (i.verdict === 'ok') c.ok++;
    else if (i.verdict === 'close') c.ok += 0.5;
    m.set(i.tag, c);
  });
  return [...m.entries()].map(([tag, v]) => ({ tag, ...v })).sort((a, b) => a.ok / a.n - b.ok / b.n);
}

/* ───────────────────────────── راهنمای محلی ───────────────────────────── */

/** پاسخ درستِ نزدیک‌تر به نوشتهٔ کاربر (وقتی چند پاسخ پذیرفته می‌شود) */
export const fbClosest = (it: FbItem): string => closestAnswer(it.given, it.correct) || it.correct[0] || '';

/**
 * نکتهٔ کوتاه و رایگان دربارهٔ «چه چیزی دقیقاً غلط بود» — بدون AI.
 * برای پاسخ‌های کوتاه (تا ۴۰ نویسه) از تحلیل حرف‌به‌حرف mistakes.ts استفاده می‌شود.
 */
export function fbLocalHint(it: FbItem): string {
  if (it.verdict !== 'bad' || !it.given.trim()) return '';
  const target = fbClosest(it);
  if (!target || target.length > 40 || it.given.length > 40) return '';
  try {
    const r = analyzeMistake(it.given, target);
    if (r.tooDifferent) return '';
    return r.notes[0] || '';
  } catch { return ''; }
}

/**
 * مقایسهٔ کلمه‌به‌کلمه (LCS) برای پاسخ‌های چندکلمه‌ای: کدام کلمه‌های نوشتهٔ کاربر اضافه/غلط بود
 * و کدام کلمه‌های شکل درست جا افتاده یا فرق دارد. فقط یک‌بار و محلی؛ بدون AI.
 */
export function fbWordDiff(given: string, correct: string): { given: { w: string; bad: boolean }[]; correct: { w: string; miss: boolean }[] } {
  const g = given.trim().split(/\s+/).filter(Boolean);
  const c = correct.trim().split(/\s+/).filter(Boolean);
  const n = (x: string) => fbNorm(x.replace(/\|/g, ''));
  const dp: number[][] = Array.from({ length: g.length + 1 }, () => new Array(c.length + 1).fill(0));
  for (let i = g.length - 1; i >= 0; i--) {
    for (let j = c.length - 1; j >= 0; j--) {
      dp[i][j] = n(g[i]) === n(c[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const gOk = new Array(g.length).fill(false);
  const cOk = new Array(c.length).fill(false);
  let i = 0, j = 0;
  while (i < g.length && j < c.length) {
    if (n(g[i]) === n(c[j])) { gOk[i] = true; cOk[j] = true; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { given: g.map((w, k) => ({ w, bad: !gOk[k] })), correct: c.map((w, k) => ({ w, miss: !cOk[k] })) };
}

/** جمله با جای خالیِ پر‌شده (برای نمایش «درست»)؛ اگر prompt جای خالی ندارد همان prompt برمی‌گردد */
export const fbFill = (prompt: string, w: string): string => (prompt.includes('___') ? prompt.replace('___', w) : prompt);

/* ───────────────────────────── دفتر خطاها ───────────────────────────── */

/** غلط‌ها را (با قالب یکسان) به دفتر خطاها می‌فرستد؛ برمی‌گرداند چند مورد تازه اضافه شد */
export function fbSaveMistakes(items: FbItem[], src: string, errType = 'گرامر', includeEmpty = false): number {
  const list = items.filter(i => i.verdict === 'bad' || (includeEmpty && i.verdict === 'empty'));
  if (!list.length) return 0;
  try {
    return addErrors(list.map(i => ({
      original: fbFill(i.prompt, i.given.trim() || '…'),
      corrected: fbFill(i.prompt, i.correct[0] || ''),
      type: i.errType || errType,
      why: i.rule || i.tag || '',
      src: i.src || src,
    })));
  } catch { return 0; }
}

/* ───────────────────────────── معلم (AI) — فقط با «چرا؟» ───────────────────────────── */

const WHY_KEY = 'wb_fb_why_v2';
const WHY_MAX = 200;

interface WhyEntry { t: string; ts: number }
const loadWhy = (): Record<string, WhyEntry> => {
  try { const v = JSON.parse(localStorage.getItem(WHY_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
};
const saveWhy = (m: Record<string, WhyEntry>) => {
  try {
    const keys = Object.keys(m);
    if (keys.length > WHY_MAX) {
      keys.sort((a, b) => m[a].ts - m[b].ts).slice(0, keys.length - WHY_MAX).forEach(k => delete m[k]);
    }
    localStorage.setItem(WHY_KEY, JSON.stringify(m));
  } catch { /* ignore */ }
};

/** کلید کش: همان سؤال + همان پاسخ درست + همان غلط = همان توضیح */
export const fbWhyKey = (it: FbItem): string => hash([it.prompt, it.correct[0] || '', fbNorm(it.given)].join('|'));

/** توضیح ذخیره‌شده (اگر هست) — بدون هیچ مصرف توکن */
export const fbCachedWhy = (it: FbItem): string => loadWhy()[fbWhyKey(it)]?.t || '';

/** پرامپت واحد «چرا؟» برای همهٔ تمرین‌ها */
export function fbWhyPrompt(it: FbItem): string {
  const ans = it.correct[0] || '';
  return [
    'تو معلم آلمانی برای فارسی‌زبانان هستی.',
    `جمله/سؤال: «${it.prompt}»`,
    `پاسخ درست: «${it.correct.join(' / ')}»`,
    `پاسخ زبان‌آموز: «${it.given.trim() || '(خالی)'}»`,
    it.tag ? `دستهٔ گرامری: ${it.tag}` : '',
    it.rule ? `قاعدهٔ آماده (تکرارش نکن): ${it.rule}` : '',
    `فارسی و خیلی کوتاه: حداکثر ۲ جملهٔ چندکلمه‌ای (نه انشا) که بگوید چرا «${ans}» درست است و ایراد پاسخ زبان‌آموز چه بود. بعد فقط یک مثال آلمانی کوتاه با ترجمه. بدون مقدمه.`,
  ].filter(Boolean).join('\n');
}

/** زمینهٔ واحد چت با معلم برای همهٔ تمرین‌ها (شامل توضیح قبلی معلم) */
export function fbChatContext(it: FbItem, why?: string): string {
  return [
    `جملهٔ تمرین: «${it.prompt}»`,
    `پاسخ درست: «${it.correct.join(' / ')}»`,
    `پاسخ زبان‌آموز: «${it.given.trim() || '(خالی)'}»`,
    it.tag ? `دسته: ${it.tag}` : '',
    it.rule ? `قاعده: ${it.rule}` : '',
    why ? `توضیح قبلی معلم: ${why}` : '',
  ].filter(Boolean).join('\n');
}

export const fbAiReady = (): boolean => { try { return !!hasApiKey(); } catch { return false; } };

/**
 * توضیح معلم برای یک خطا. اول کش؛ فقط اگر نبود AI صدا زده می‌شود (حالت lean = کم‌خرج).
 * خطای AI به‌صورت Error با پیام فارسی پرتاب می‌شود.
 */
export async function fbExplain(it: FbItem): Promise<string> {
  const cached = fbCachedWhy(it);
  if (cached) return cached;
  if (!fbAiReady()) throw new Error('معلم در تنظیمات برنامه فعال نیست.');
  try {
    const out = await generateText(fbWhyPrompt(it), { timeoutMs: 45000, retries: 1, lean: true });
    const text = unwrapChatText(out).trim();
    if (!text) throw new Error('پاسخی از معلم نیامد.');
    const m = loadWhy();
    m[fbWhyKey(it)] = { t: text, ts: Date.now() };
    saveWhy(m);
    return text;
  } catch (e) {
    throw new Error(describeAiError(e));
  }
}
