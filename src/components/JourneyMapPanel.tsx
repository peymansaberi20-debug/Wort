/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * journeyMap.ts — مسیر سفر A1 → C2 (نسخهٔ اصلاح‌شده)
 *
 * تغییرات نسبت به نسخهٔ قبل:
 *   ۱) هدف هر سطح قابل تنظیم است و با بانک واژگان واقعی (B1–C2-محور) جور شده؛ دیگر عددهای ثابت ۲۰۰…۵۰۰۰ نیست
 *   ۲) مسیر قفل‌شده نیست: همهٔ سطوح مستقل پیشرفت دارند؛ «ایستگاه فعلی» = بالاترین سطحی که حداقل ۵۰٪ پیشرفته
 *   ۳) «مسلط» سخت‌گیرانه‌تر: ivl ≥ ۲۱ و دقت ≥ ۷۵٪ (از ۳ پاسخ به بالا) و لیچ نبودن
 *   ۴) سطح واژه نرمال می‌شود (A1–A2 ← A1)؛ واژه‌های بدون سطح جداگانه شمرده می‌شوند
 *   ۵) تخمین روز از سرعت واقعی «واژه‌های مسلط‌شده» (عکس‌های روزانه در localStorage)؛ بدون داده کافی، عدد ساختگی نمی‌دهد
 *   ۶) دقت ۳۰ روزه با یک Map و یک پیمایش (بدون words.find تو در تو)
 *   ۷) «چند واژه باید به بانک اضافه شود» جدا از «چند واژه باید مسلط شود» نشان داده می‌شود
 *
 * هیچ خروجی قبلی حذف نشده؛ فقط فیلدهای جدید اضافه شده‌اند (سازگار با کدهای قبلی).
 */
import { AppState, Word } from '../types';
import { DAY } from './dates';
import { isLeech } from './storage';

export type Station = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';

export const STATIONS: Station[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export type EtaState = 'ok' | 'no-data' | 'no-progress' | 'done';

export interface JourneyStation {
  level: Station;
  icon: string;
  title: string;
  /** تعداد واژگان مسلط در این سطح */
  mastered: number;
  /** تعداد کل واژگان این سطح در بانک */
  total: number;
  /** هدف تعداد واژگان مسلط برای این سطح (قابل تنظیم) */
  target: number;
  /** درصد پیشرفت = مسلط ÷ هدف */
  progress: number;
  /** دقت در این سطح (۰ تا ۱۰۰) بر اساس state.hist در ۳۰ روز اخیر */
  accuracy: number;
  /** آیا این ایستگاه فعلی است؟ */
  current: boolean;
  /** آیا این ایستگاه کامل شده است؟ (progress >= 100) */
  completed: boolean;
  /** پیشرفت دارد ولی هنوز کامل نشده */
  partial: boolean;
  /** حداقل چند واژهٔ جدید از این سطح باید به بانک اضافه شود تا هدف شدنی باشد */
  toAdd: number;
  /** رنگ مرحله */
  color: string;
}

export interface JourneyMap {
  stations: JourneyStation[];
  /** ایستگاه فعلی (بالاترین سطح با ≥ ۵۰٪ پیشرفت) */
  current: Station;
  /** ایستگاهی که الان باید رویش کار کرد (فعلی، یا بعدی اگر فعلی کامل شده) */
  focus: Station;
  /** درصد کلی مسیر (۰ تا ۱۰۰) = مجموع مسلط‌های محدود به هدف ÷ مجموع اهداف */
  overall: number;
  /** تعداد واژهٔ مسلط لازم برای کامل‌شدن ایستگاه focus */
  remaining: number;
  /** واژهٔ جدیدی که باید به بانک اضافه شود (ایستگاه focus) */
  toAdd: number;
  /** تخمین روز برای کامل‌شدن focus؛ اگر etaState !== 'ok' برابر ۰ است */
  estimatedDays: number;
  etaState: EtaState;
  /** سرعت تسلط (واژه در روز) از عکس‌های روزانه */
  dailyRate: number;
  /** مجموع واژگان مسلط (همهٔ سطوح) */
  totalMastered: number;
  /** تعداد واژه‌های بدون سطح (یا سطح نامعتبر) */
  unleveled: number;
}

const LVL_META: Record<Station, { icon: string; title: string; color: string }> = {
  A1: { icon: '🌱', title: 'بنیاد', color: 'from-emerald-400 to-emerald-600' },
  A2: { icon: '🌿', title: 'مقدماتی', color: 'from-sky-400 to-sky-600' },
  B1: { icon: '🌳', title: 'متوسط', color: 'from-blue-400 to-blue-600' },
  B2: { icon: '🏔️', title: 'پیشرفته', color: 'from-violet-400 to-violet-600' },
  C1: { icon: '⛰️', title: 'حرفه‌ای', color: 'from-purple-500 to-purple-700' },
  C2: { icon: '👑', title: 'تسلط', color: 'from-amber-500 to-fuchsia-600' }
};

/**
 * هدف پیش‌فرض (واژهٔ مسلط در هر سطح). A1/A2 کوچک‌اند چون بانک تو عمداً واژه‌های ساده را کم دارد.
 * از داخل پنل قابل تغییر است.
 */
export const DEFAULT_TARGETS: Record<Station, number> = {
  A1: 100,
  A2: 250,
  B1: 600,
  B2: 1000,
  C1: 1500,
  C2: 2000
};

/** آستانهٔ «مسلط» برای واژه: ivl >= 21 روز */
const MASTERY_IVL = 21;
/** حداقل دقت واژه برای مسلط‌شدن (وقتی حداقل ۳ پاسخ دارد) */
const MASTERY_MIN_ACC = 0.75;
/** حداقل سن داده برای تخمین سرعت (روز) */
const MIN_RATE_DAYS = 5;

const TARGETS_KEY = 'wb_journey_targets';
const SNAP_KEY = 'wb_journey_snap';

/* ----------------------------- اهداف ----------------------------- */

export const loadTargets = (): Record<Station, number> => {
  const out: Record<Station, number> = { ...DEFAULT_TARGETS };
  try {
    const raw = localStorage.getItem(TARGETS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      for (const l of STATIONS) {
        const n = Number(p?.[l]);
        if (Number.isFinite(n) && n >= 1 && n <= 20000) out[l] = Math.round(n);
      }
    }
  } catch {
    /* localStorage در دسترس نیست → پیش‌فرض */
  }
  return out;
};

export const saveTargets = (t: Record<Station, number>): void => {
  try {
    localStorage.setItem(TARGETS_KEY, JSON.stringify(t));
  } catch {
    /* نادیده */
  }
};

/* ----------------------------- سطح و تسلط ----------------------------- */

/** A1–A2 / B1-B2 / b2 / «سطح B1» → اولین سطح معتبر؛ خالی/نامعتبر → null */
export const normalizeLevel = (lvl?: string): Station | null => {
  const m = String(lvl || '').toUpperCase().match(/[ABC][12]/);
  return m ? (m[0] as Station) : null;
};

export const isMasteredWord = (w: Word, leechN: number): boolean => {
  if ((w.ivl || 0) < MASTERY_IVL) return false;
  if (isLeech(w, leechN)) return false;
  const ok = w.ok || 0;
  const t = ok + (w.bad || 0);
  return t < 3 || ok / t >= MASTERY_MIN_ACC;
};

/* ----------------------------- عکس‌های روزانهٔ تسلط ----------------------------- */

interface Snap {
  d: string; // YYYY-MM-DD (محلی)
  t: number; // زمان آخرین ثبت
  m: number; // مجموع واژگان مسلط در آن روز
}

const dayKey = (ts: number): string => {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const readSnaps = (): Snap[] => {
  try {
    const raw = localStorage.getItem(SNAP_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter(s => s && typeof s.d === 'string' && Number.isFinite(s.t) && Number.isFinite(s.m))
      .sort((a: Snap, b: Snap) => a.t - b.t);
  } catch {
    return [];
  }
};

/** هر بار که داشبورد باز می‌شود صدا زده شود؛ برای هر روز فقط یک رکورد نگه می‌دارد. */
export const recordMasterySnapshot = (mastered: number): void => {
  try {
    const now = Date.now();
    const d = dayKey(now);
    const snaps = readSnaps();
    const last = snaps[snaps.length - 1];
    if (last && last.d === d) {
      last.t = now;
      last.m = mastered;
    } else {
      snaps.push({ d, t: now, m: mastered });
    }
    localStorage.setItem(SNAP_KEY, JSON.stringify(snaps.slice(-90)));
  } catch {
    /* نادیده */
  }
};

/** سرعت تسلط (واژه/روز) در ۲۱ روز اخیر؛ اگر داده کافی نیست null */
const masteryRate = (now: number, currentMastered: number): number | null => {
  const snaps = readSnaps().filter(s => s.t >= now - 21 * DAY);
  if (!snaps.length) return null;
  const first = snaps[0];
  const days = (now - first.t) / DAY;
  if (days < MIN_RATE_DAYS) return null;
  return (currentMastered - first.m) / days;
};

/* ----------------------------- محاسبهٔ اصلی ----------------------------- */

const zero = (): Record<Station, number> => ({ A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 });

export const computeJourneyMap = (
  state: AppState,
  targets: Record<Station, number> = loadTargets()
): JourneyMap => {
  const words = state.words || [];
  const leechN = state.set?.leechN || 4;
  const now = Date.now();

  // یک پیمایش روی واژه‌ها: شمارش کل/مسلط هر سطح + Map برای دقت
  const total = zero();
  const mastered = zero();
  const lvlById = new Map<string, Station>();
  let unleveled = 0;
  for (const w of words) {
    const l = normalizeLevel(w.lvl);
    if (!l) {
      unleveled++;
      continue;
    }
    lvlById.set(w.id, l);
    total[l]++;
    if (isMasteredWord(w, leechN)) mastered[l]++;
  }

  // یک پیمایش روی تاریخچه: دقت ۳۰ روز اخیر هر سطح
  const accAll = zero();
  const accOk = zero();
  const since = now - 30 * DAY;
  for (const h of state.hist || []) {
    if (!(h.t > since)) continue;
    const l = lvlById.get(h.id);
    if (!l) continue;
    accAll[l]++;
    if (h.ok) accOk[l]++;
  }

  const stations: JourneyStation[] = STATIONS.map(level => {
    const target = Math.max(1, targets[level] || DEFAULT_TARGETS[level]);
    const progress = Math.min(100, Math.round((mastered[level] / target) * 100));
    const completed = progress >= 100;
    return {
      level,
      icon: LVL_META[level].icon,
      title: LVL_META[level].title,
      mastered: mastered[level],
      total: total[level],
      target,
      progress,
      accuracy: accAll[level] ? Math.round((accOk[level] / accAll[level]) * 100) : 0,
      current: false,
      completed,
      partial: progress > 0 && !completed,
      toAdd: Math.max(0, target - total[level]),
      color: LVL_META[level].color
    };
  });

  // ایستگاه فعلی: بالاترین سطح با ≥ ۵۰٪؛ وگرنه سطحی که بیشترین پیشرفت را دارد؛ وگرنه A1
  let currentIdx = -1;
  stations.forEach((s, i) => {
    if (s.progress >= 50) currentIdx = i;
  });
  if (currentIdx < 0) {
    let best = 0;
    stations.forEach((s, i) => {
      if (s.progress > stations[best].progress) best = i;
    });
    currentIdx = best;
  }
  stations[currentIdx].current = true;

  // ایستگاه هدف: اگر فعلی کامل شده، بعدی
  const focusIdx =
    stations[currentIdx].completed && currentIdx < stations.length - 1 ? currentIdx + 1 : currentIdx;
  const focus = stations[focusIdx];

  // درصد کلی: مسلط‌های محدود به هدف ÷ مجموع اهداف
  let capped = 0;
  let sumTargets = 0;
  stations.forEach(s => {
    capped += Math.min(s.mastered, s.target);
    sumTargets += s.target;
  });
  const overall = sumTargets ? Math.round((capped / sumTargets) * 100) : 0;

  const totalMastered = STATIONS.reduce((a, l) => a + mastered[l], 0);
  const remaining = Math.max(0, focus.target - focus.mastered);

  let etaState: EtaState = 'ok';
  let estimatedDays = 0;
  let dailyRate = 0;
  if (remaining === 0) {
    etaState = 'done';
  } else {
    const r = masteryRate(now, totalMastered);
    if (r === null) etaState = 'no-data';
    else if (r <= 0) etaState = 'no-progress';
    else {
      dailyRate = r;
      estimatedDays = Math.max(1, Math.ceil(remaining / r));
    }
  }

  return {
    stations,
    current: stations[currentIdx].level,
    focus: focus.level,
    overall,
    remaining,
    toAdd: focus.toAdd,
    estimatedDays,
    etaState,
    dailyRate,
    totalMastered,
    unleveled
  };
};
