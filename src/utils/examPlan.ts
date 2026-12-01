/**
 * examPlan.ts — برنامهٔ معکوس تا روز آزمون (توابع خالص، بدون وابستگی به React).
 * ورودی: تاریخ آزمون + سطح + وضعیت واژگان؛ خروجی: فاز، سهمیهٔ پیشنهادی روزانه، ریتم آزمون آزمایشی و کارهای امروز.
 * اعداد (هدف واژه، ضریب مرور، طول فازها) برآوردهای تجربی‌اند و قابل‌ویرایش؛ سقف‌ها از برنامه‌های غیرواقعی جلوگیری می‌کنند.
 */
export type PlanSkill = 'lesen' | 'hoeren' | 'schreiben' | 'sprechen';
export type PlanPhase = 'foundation' | 'intensive' | 'mocks' | 'final' | 'today' | 'past';

export const DEFAULT_WORD_TARGET: Record<'B2' | 'C1', number> = { B2: 4000, C1: 8000 };
export const SKILL_FA: Record<PlanSkill, string> = { lesen: 'Lesen', hoeren: 'Hören', schreiben: 'Schreiben', sprechen: 'Sprechen' };
const DAY = 86400000;

/** تعداد روز تقویمی تا تاریخ 'YYYY-MM-DD' (امروز = 0، گذشته = منفی). تاریخ نامعتبر → null */
export function daysUntil(dateStr: string | undefined, now: number = Date.now()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '');
  if (!m) return null;
  const target = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  if (!Number.isFinite(target)) return null;
  const d = new Date(now);
  const todayMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((target - todayMid) / DAY);
}

export function phaseFor(daysLeft: number): PlanPhase {
  if (daysLeft < 0) return 'past';
  if (daysLeft === 0) return 'today';
  if (daysLeft <= 7) return 'final';
  if (daysLeft <= 28) return 'mocks';
  if (daysLeft <= 56) return 'intensive';
  return 'foundation';
}

export const PHASE_FA: Record<PlanPhase, string> = {
  foundation: 'فاز پایه — واژه + گرامر + عبارت‌ها',
  intensive: 'فاز تقویت — چهار مهارت',
  mocks: 'فاز آزمون‌های آزمایشی — هفته‌ای یک آزمون کامل',
  final: 'هفتهٔ آخر — مرور و آرامش، بدون واژهٔ جدید',
  today: 'امروز روز آزمون است — موفق باشی!',
  past: 'تاریخ آزمون گذشته — تاریخ جدید ثبت کن'
};

/** فاصلهٔ پیشنهادی بین دو آزمون کامل (روز) در هر فاز؛ 0 = آزمون کامل جدید لازم نیست */
export const MOCK_EVERY: Record<PlanPhase, number> = { foundation: 21, intensive: 10, mocks: 7, final: 0, today: 0, past: 0 };

export interface PlanInput {
  examDate?: string;
  level: 'B2' | 'C1';
  now?: number;
  /** واژه‌هایی که حداقل یک‌بار دیده شده‌اند */
  seenWords: number;
  /** واژه‌های دیده‌نشدهٔ موجود در کتابخانه */
  unseenWords: number;
  wordTarget?: number;
  curNew: number;
  curRev: number;
  /** زمان آخرین آزمون کامل (ms) */
  lastMockAt?: number;
  /** درصد آخرین آزمون کامل به‌تفکیک مهارت */
  lastSkillPct?: Partial<Record<PlanSkill, number>>;
}

export interface ExamPlan {
  daysLeft: number;
  weeksLeft: number;
  phase: PlanPhase;
  target: number;
  seen: number;
  wordsLeft: number;
  learningDays: number;
  suggestedNew: number;
  suggestedRev: number;
  /** سرعت لازم از سقف واقع‌بینانه بیشتر است */
  unrealistic: boolean;
  /** چند واژهٔ جدید باید به کتابخانه اضافه شود تا برنامه ممکن شود */
  libraryGap: number;
  mockEvery: number;
  mockDue: boolean;
  daysToNextMock: number | null;
  focusSkill?: PlanSkill;
  focusPct?: number;
  tasks: string[];
}

export const MAX_NEW_PER_DAY = 40;
export const MIN_NEW_PER_DAY = 3;

export function buildPlan(inp: PlanInput): ExamPlan | null {
  const now = inp.now ?? Date.now();
  const daysLeft = daysUntil(inp.examDate, now);
  if (daysLeft === null) return null;
  const phase = phaseFor(daysLeft);
  const target = Math.max(100, Math.round(inp.wordTarget || DEFAULT_WORD_TARGET[inp.level]));
  const seen = Math.max(0, inp.seenWords);
  const wordsLeft = Math.max(0, target - seen);

  // روزهای «یادگیری واژهٔ جدید»: ۱۴ روز آخر (یا نصف زمان اگر کمتر از ۴ هفته مانده) به تثبیت اختصاص دارد
  const learningDays = Math.max(1, daysLeft > 28 ? daysLeft - 14 : Math.round(daysLeft * 0.5));
  const raw = wordsLeft === 0 ? 0 : Math.ceil(wordsLeft / learningDays);
  let suggestedNew = phase === 'final' || phase === 'today' || phase === 'past' ? 0 : Math.min(MAX_NEW_PER_DAY, Math.max(MIN_NEW_PER_DAY, raw));
  if (wordsLeft === 0 && phase !== 'final' && phase !== 'today' && phase !== 'past') suggestedNew = MIN_NEW_PER_DAY;
  const unrealistic = phase !== 'past' && raw > MAX_NEW_PER_DAY;
  // هر واژهٔ جدید در چرخهٔ فاصله‌دار تقریباً ۳٫۵ مرور اضافه می‌سازد
  const suggestedRev = Math.min(150, Math.max(20, Math.round(Math.max(suggestedNew, inp.curNew) * 3.5)));
  const libraryGap = phase === 'past' ? 0 : Math.max(0, Math.min(wordsLeft, suggestedNew * learningDays) - Math.max(0, inp.unseenWords));

  const mockEvery = MOCK_EVERY[phase];
  let daysToNextMock: number | null = null;
  let mockDue = false;
  if (mockEvery > 0) {
    if (!inp.lastMockAt) { mockDue = true; daysToNextMock = 0; }
    else {
      const since = Math.floor((now - inp.lastMockAt) / DAY);
      daysToNextMock = Math.max(0, mockEvery - since);
      mockDue = daysToNextMock === 0;
    }
  }

  let focusSkill: PlanSkill | undefined;
  let focusPct: number | undefined;
  const sp = inp.lastSkillPct || {};
  (Object.keys(sp) as PlanSkill[]).forEach(k => {
    const v = sp[k];
    if (typeof v === 'number' && (focusPct === undefined || v < focusPct)) { focusSkill = k; focusPct = v; }
  });

  const tasks: string[] = [];
  if (phase === 'past') tasks.push('تاریخ آزمون گذشته؛ تاریخ جدید را ثبت کن.');
  else if (phase === 'today') tasks.push('امروز فقط یک مرور سبک و استراحت کافی؛ مدارک و ساعت آزمون را چک کن.');
  else {
    if (suggestedNew > 0) tasks.push(`جلسهٔ روزانهٔ فلش‌کارت (${suggestedNew} واژهٔ جدید + مرور سررسیدها)`);
    else tasks.push('فقط مرور سررسیدها — واژهٔ جدید نه.');
    if (phase === 'foundation') tasks.push('یک تمرین گرامر B2 (Konnektoren / Konjunktiv / Passiv) + ۱۰ کارت در تب Redemittel');
    if (phase === 'intensive') tasks.push('هر روز یک مهارت را بچرخان (Lesen ← Hören ← Schreiben ← Sprechen) + ۱۰ کارت Redemittel');
    if (phase === 'mocks') tasks.push('کار روی ضعیف‌ترین مهارت + ۱۰ کارت Redemittel / Nomen-Verb');
    if (phase === 'final') tasks.push('مرور اشتباهات (دفتر خطاها) و یک Schreiben کوتاه؛ بدون آزمون کامل جدید');
    if (mockDue) tasks.push('🏁 زمان آزمون شبیه‌سازی کامل رسیده — در تب Prüfung شروع کن');
    if (focusSkill && focusPct !== undefined && phase !== 'final') tasks.push(`🎯 تمرکز این هفته: ${SKILL_FA[focusSkill]} (آخرین نتیجه ${focusPct}٪)`);
  }

  return {
    daysLeft, weeksLeft: Math.floor(Math.max(0, daysLeft) / 7), phase, target, seen, wordsLeft, learningDays,
    suggestedNew, suggestedRev, unrealistic, libraryGap, mockEvery, mockDue, daysToNextMock, focusSkill, focusPct, tasks
  };
}
