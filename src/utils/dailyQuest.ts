/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * dailyQuest.ts — چالش روزانه (درخواست کاربر ۸) — نسخهٔ اصلاح‌شده (دور ۳)
 *
 * هر روز یک چالش کوچک و متفاوت تولید می‌شود:
 *   - نوع: review / new / weak / writing / listening / speaking / consecutive
 *   - هدف کمی
 *   - پیشرفت و تکمیل در همان روز ذخیره می‌شود
 *
 * اصلاحات این نسخه:
 *   ۱) فقط پاسخ «درست» پیشرفت می‌دهد (قبلاً پاسخ غلط هم می‌شمرد).
 *   ۲) چالش «واژهٔ جدید» فقط با واژه‌ای که واقعاً برای اولین بار دیده می‌شود پیش می‌رود، نه مرور قدیمی‌ها.
 *   ۳) چالش «مرور» فقط با مرور واژه‌های قبلاً دیده‌شده پیش می‌رود.
 *   ۴) چالش «نقاط ضعف» با هر نوع تمرین پیش می‌رود به شرطی که واژه پیش از پاسخ ضعیف/سخت بوده باشد
 *      (قبلاً با دکمهٔ ▶ خودش هیچ‌وقت پیش نمی‌رفت).
 *   ۵) چالشی که اصلاً قابل انجام نیست انتخاب نمی‌شود (مثلاً «نقاط ضعف» وقتی واژهٔ ضعیفی نیست)؛
 *      هدف هم هیچ‌وقت از تعداد واژهٔ در دسترس بیشتر نمی‌شود.
 *   ۶) (دور ۱۰) چالش‌های نوشتن / شنیدن / گفتار بر پایهٔ «دقیقهٔ فعالِ واقعی» در همان تمرین‌اند
 *      (SkillQuestTimer در ExercisesView): نوشتن ۴ دقیقه، شنیدن ۴ دقیقه، گفتار ۲ دقیقه.
 *      پیشرفت = دقیقه‌های فعال امروز؛ زمان بی‌حرکتی یا پنهان‌بودن صفحه شمرده نمی‌شود.
 *
 * نگه‌داری در localStorage با کلید wb_daily_quest_v1.
 * سازگار با کلاینت — هیچ وابستگی به سمت سرور ندارد.
 */
import { AppState } from '../types';
import { today } from './dates';
import { isLeech, isWeak } from './storage';

const KEY = 'wb_daily_quest_v1';

export type QuestKind = 'review' | 'new' | 'weak' | 'writing' | 'listening' | 'speaking' | 'consecutive';

export interface DailyQuest {
  date: string;       // YYYY-MM-DD (تقویم میلادی)
  kind: QuestKind;
  icon: string;
  title: string;
  desc: string;
  target: number;     // تعداد/مقدار هدف
  progress: number;   // پیشرفت فعلی
  completed: boolean;
  startedAt?: number; // timestamp شروع
  completedAt?: number;
}

/** رویداد یک پاسخ — از handleRecordResult ساخته می‌شود (وضعیت واژه «پیش از» اعمال نتیجه) */
export interface QuestEvent {
  /** پاسخ درست بود؟ */
  ok: boolean;
  /** واژه پیش از این پاسخ هرگز مرور نشده بود؟ */
  isNew: boolean;
  /** واژه پیش از این پاسخ ضعیف/سخت بود؟ */
  wasWeak: boolean;
}

interface SavedShape { date: string; quest: Omit<DailyQuest, 'progress' | 'completed' | 'completedAt' | 'startedAt'>; progress: number; completed: boolean; startedAt?: number; completedAt?: number }

/** تاریخ شمول یک چالش — در همان روز ذخیره و بازخوانی می‌شود. */
export const loadDailyQuest = (): DailyQuest | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SavedShape;
    if (s?.date !== today()) return null;
    return { ...s.quest, date: s.date, progress: s.progress || 0, completed: !!s.completed, startedAt: s.startedAt, completedAt: s.completedAt };
  } catch { return null; }
};

const save = (q: DailyQuest): void => {
  try {
    const s: SavedShape = { date: q.date, quest: { date: q.date, kind: q.kind, icon: q.icon, title: q.title, desc: q.desc, target: q.target }, progress: q.progress, completed: q.completed, startedAt: q.startedAt, completedAt: q.completedAt };
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch { /* ignore */ }
};

/* ───────── زمان فعال در تمرین‌های مهارتی (نوشتن / شنیدن / گفتار) ───────── */
export type SkillKind = 'writing' | 'listening' | 'speaking';
/** دقیقهٔ لازم برای کامل‌شدن چالش هر مهارت */
export const SKILL_MINUTES: Record<SkillKind, number> = { writing: 4, listening: 4, speaking: 2 };
const TIME_KEY = 'wb_skill_time_v1';
interface SkillTime { d: string; writing: number; listening: number; speaking: number }
const loadSkillTime = (): SkillTime => {
  try {
    const t = JSON.parse(localStorage.getItem(TIME_KEY) || 'null') as SkillTime | null;
    if (t && t.d === today()) return { d: t.d, writing: t.writing || 0, listening: t.listening || 0, speaking: t.speaking || 0 };
  } catch { /* ignore */ }
  return { d: today(), writing: 0, listening: 0, speaking: 0 };
};
/** ثانیه‌های فعالِ امروز در یک مهارت */
export const getSkillSeconds = (kind: SkillKind): number => loadSkillTime()[kind];
/** افزودن ثانیهٔ فعال؛ مجموع امروز را برمی‌گرداند */
export const addSkillSeconds = (kind: SkillKind, sec: number): number => {
  const t = loadSkillTime();
  t[kind] = Math.max(0, t[kind] + Math.max(0, sec));
  try { localStorage.setItem(TIME_KEY, JSON.stringify(t)); } catch { /* ignore */ }
  return t[kind];
};
/** پیشرفت چالش (اگر نوعش همین مهارت است) را از دقیقه‌های فعالِ امروز تنظیم می‌کند. */
export const setSkillQuestProgress = (kind: SkillKind, minutes: number): DailyQuest | null => {
  const q = loadDailyQuest();
  if (!q || q.kind !== kind || q.completed) return q;
  const need = SKILL_MINUTES[kind];
  const np = q.target > 1 ? Math.min(q.target, minutes) : (minutes >= need ? 1 : 0);
  if (np === q.progress) return q;
  const nc = np >= q.target;
  const nq: DailyQuest = { ...q, progress: np, completed: nc, completedAt: nc ? Date.now() : undefined, startedAt: q.startedAt ?? Date.now() };
  save(nq);
  return nq;
};

/** روزی به ازای هر کاربر یک چالش متفاوت تولید می‌کند. seeded بر اساس تاریخ. */
export const generateDailyQuest = (state: AppState): DailyQuest => {
  const d = today();
  // seed روزانه: ۰ تا ۶
  const seed = parseInt(d.replace(/-/g, ''), 10);
  const kinds: QuestKind[] = ['review', 'new', 'weak', 'writing', 'listening', 'speaking', 'consecutive'];
  let kind = kinds[seed % kinds.length];

  const leechN = state.set.leechN || 4;
  const dueReviewCount = state.words.filter(w => w.last && w.due <= Date.now()).length;
  const newAvailable = state.words.filter(w => !w.last).length;
  const weakCount = state.words.filter(w => w.last && (isWeak(w) || isLeech(w, leechN))).length;

  // چالشی که امروز قابل انجام نیست، جایگزین می‌شود (مثلاً «نقاط ضعف» وقتی واژهٔ ضعیفی وجود ندارد)
  if (kind === 'weak' && weakCount < 1) kind = dueReviewCount >= 3 ? 'review' : 'consecutive';
  if (kind === 'review' && dueReviewCount < 3) kind = newAvailable >= 1 ? 'new' : 'consecutive';
  if (kind === 'new' && newAvailable < 1) kind = dueReviewCount >= 3 ? 'review' : 'consecutive';

  let quest: Omit<DailyQuest, 'progress' | 'completed' | 'startedAt' | 'completedAt'>;
  switch (kind) {
    case 'review': {
      const target = Math.min(15, dueReviewCount);
      quest = { date: d, kind, icon: '⚡', title: 'مرور سریع', desc: `${target} واژهٔ سررسید را درست مرور کن`, target };
      break;
    }
    case 'new': {
      const target = Math.min(5, newAvailable);
      quest = { date: d, kind, icon: '🆕', title: 'یادگیری واژهٔ جدید', desc: `${target} واژهٔ جدید امروز را درست پاسخ بده`, target };
      break;
    }
    case 'weak': {
      const target = Math.min(10, weakCount);
      quest = { date: d, kind, icon: '🎯', title: 'حمله به نقاط ضعف', desc: `${target} پاسخ درست روی واژه‌های سخت بده`, target };
      break;
    }
    case 'writing':
      quest = {
        date: d, kind, icon: '✍️', title: `نوشتن آلمانی (${SKILL_MINUTES.writing} دقیقه)`,
        desc: `${SKILL_MINUTES.writing} دقیقه فعالانه در تمرین نوشتن (Schreiben / جمله‌سازی) کار کن`, target: SKILL_MINUTES.writing
      };
      break;
    case 'listening':
      quest = {
        date: d, kind, icon: '🎧', title: `گوش دادن فعال (${SKILL_MINUTES.listening} دقیقه)`,
        desc: `${SKILL_MINUTES.listening} دقیقه فعالانه در تمرین شنیداری (Hören) کار کن`, target: SKILL_MINUTES.listening
      };
      break;
    case 'speaking':
      quest = {
        date: d, kind, icon: '🎙️', title: `صحبت کردن (${SKILL_MINUTES.speaking} دقیقه)`,
        desc: `${SKILL_MINUTES.speaking} دقیقه فعالانه با معلم شفاهی (Sprechen) صحبت کن`, target: SKILL_MINUTES.speaking
      };
      break;
    case 'consecutive':
    default:
      quest = {
        date: d, kind: 'consecutive', icon: '🔥', title: 'زنجیرهٔ استمرار', desc: 'روی استمرارت ادامه بده — امروز یک پاسخ درست بده',
        target: 1
      };
      break;
  }
  let progress = 0;
  if (kind === 'writing' || kind === 'listening' || kind === 'speaking') {
    // زمانی که امروز پیش از ساخته‌شدن چالش در همین تمرین گذشته، حساب می‌شود
    progress = Math.min(quest.target, Math.floor(getSkillSeconds(kind) / 60));
  }
  const q: DailyQuest = { ...quest, progress, completed: progress >= quest.target, completedAt: progress >= quest.target ? Date.now() : undefined };
  save(q);
  return q;
};

/** گرفتن یا تولیدٔ چالش امروز. */
export const getOrCreateDailyQuest = (state: AppState): DailyQuest => {
  const existing = loadDailyQuest();
  if (existing) return existing;
  return generateDailyQuest(state);
};

/** افزودن به پیشرفت چالش امروز. completed=true وقتی progress به target برسد.
 *  - `practiceMode`: نوع تمرین (فیلتر ارتباط تمرین با چالش — درخواست کاربر ۴).
 *  - `event`: درست/غلط، جدید و ضعیف بودن واژه. اگر داده نشود، رفتار قدیمی (فقط فیلتر نوع تمرین) حفظ می‌شود.
 */
export const advanceDailyQuest = (delta: number, practiceMode?: string, event?: QuestEvent): DailyQuest | null => {
  const q = loadDailyQuest();
  if (!q) return null;
  if (q.completed) return q;
  if (!isEventRelevant(q.kind, practiceMode, event)) return q;
  const np = Math.max(0, Math.min(q.target, q.progress + delta));
  const nc = np >= q.target;
  const nq: DailyQuest = { ...q, progress: np, completed: nc, completedAt: nc ? Date.now() : undefined, startedAt: q.startedAt ?? Date.now() };
  save(nq);
  return nq;
};

/** آیا این پاسخ (نوع تمرین + رویداد) به چالش فعلی پیشرفت می‌دهد؟ */
const isEventRelevant = (kind: QuestKind, mode?: string, event?: QuestEvent): boolean => {
  if (!event) return isModeRelevant(kind, mode); // رفتار قدیمی
  if (!event.ok) return false;                   // پاسخ غلط هیچ چالشی را جلو نمی‌برد
  switch (kind) {
    case 'new': return event.isNew;                                  // فقط واژهٔ واقعاً جدید
    case 'review': return !event.isNew && isModeRelevant(kind, mode); // فقط مرور واژهٔ قبلاً دیده‌شده
    case 'weak': return event.wasWeak;                               // هر تمرینی روی واژهٔ ضعیف
    case 'writing': case 'listening': case 'speaking': return false; // فقط با دقیقهٔ فعالِ واقعی (SkillQuestTimer)
    default: return isModeRelevant(kind, mode);
  }
};

/**
 * درخواست کاربر ۴: تشخیص اینکه آیا یک mode تمرین به نوع چالش فعلی مرتبط است.
 * بدون این فیلتر، باز/بستن تب مکالمه یا انجام یک تمرین نامرتبط چالش را اشتباهاً کامل می‌کرد.
 */
const isModeRelevant = (kind: QuestKind, mode?: string): boolean => {
  if (!mode) return false;
  switch (kind) {
    case 'review': return ['review', 'daily', 'flash', 'free', 'cloze', 'dict', 'prod', 'act', 'art', 'plural', 'conj', 'tense', 'sent'].includes(mode);
    case 'new': return ['daily', 'new', 'flash'].includes(mode);
    case 'weak': return ['hard', 'review', 'targeted'].includes(mode) || mode.startsWith('hard') || mode.startsWith('targeted');
    case 'writing': return ['schreiben', 'schreiben_exam', 'freesent', 'puzzle', 'dikt'].includes(mode);
    case 'listening': return ['hoeren', 'hoeren_new', 'hoeren_archive', 'dikt', 'dict'].includes(mode);
    case 'speaking': return ['sprechen', 'oral-exam', 'dialog'].includes(mode);
    case 'consecutive': return true; // هر تمرین موفق زنجیره را حفظ می‌کند
    default: return false;
  }
};

/** علامت‌گذاری کامل چالش (برای موارد qualitative مثل نوشتن/شنیداری/گفتار). */
export const markDailyQuestDone = (): DailyQuest | null => {
  const q = loadDailyQuest();
  if (!q) return null;
  const nq: DailyQuest = { ...q, progress: q.target, completed: true, completedAt: Date.now(), startedAt: q.startedAt ?? Date.now() };
  save(nq);
  return nq;
};

/** شروع چالش (برای نشان دادن دکمهٔ شروع). */
export const startDailyQuest = (): DailyQuest | null => {
  const q = loadDailyQuest();
  if (!q) return null;
  if (q.startedAt) return q;
  const nq: DailyQuest = { ...q, startedAt: Date.now() };
  save(nq);
  return nq;
};
