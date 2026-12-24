import React from 'react';
import { useNavReport, useNavTarget } from '../utils/navBus';
import { AppState, Word } from '../types';
import {
  dayStart,
  dstr,
  formatGregorianMonthDayNumeric,
  formatShamsiDayMonthNumeric,
  formatGregorianNumeric,
  formatShamsiFullNumeric,
  ymd,
  dueText,
  DAY,
  today
} from '../utils/dates';
import { isLeech, isWeak, streakCount, auditWord, fullWord, doneToday } from '../utils/storage';
import { PageOverlay } from '../components/PageOverlay';
import { PageTabs, PageTitle } from '../components/PageTabs';
import { WeaknessHeatmap } from '../components/WeaknessHeatmap';
import { AchievementsPanel } from '../components/AchievementsPanel';
// درخواست‌های کاربر ۲/۷/۸/۹/۱۲/۱۳ — کارت‌ها و پنل‌های جدید
import { SuggestionCard } from '../components/SuggestionCard';
import { DailyChallengeCard } from '../components/DailyChallengeCard';
import { LatePracticesAccordion } from '../components/LatePracticesAccordion';
import { JourneyMapPanel } from '../components/JourneyMapPanel';
import { ForgettingCurvePanel } from '../components/ForgettingCurvePanel';
import { ExamGoalCard } from '../components/ExamGoalCard';
import { daysUntil } from '../utils/examPlan';
import type { DailyQuest } from '../utils/dailyQuest';

import { EyeOffG, EyeOn } from '../components/EyeGlyph';
interface DashboardViewProps {
  state: AppState;
  ignoredQualityIds: Record<string, number>;
  onNavigate: (view: string) => void;
  onOpenQualityModal?: () => void;
  onPracticeWords: (wordIds: string[], intent?: 'review' | 'targeted' | 'hard' | 'forgotten') => void;
  onUpdateDailyNewTarget: (target: number) => void;
  /** تغییر تنظیمات (برای کارت «هدف آزمون») */
  onUpdateSettings?: (patch: Partial<import('../types').AppSettings>) => void;
  onSelectWord: (word: Word) => void;
  /** شروع یک تمرین مستقیم (مثلاً "writing" / "listening" / "oral-exam" / "quick-review") */
  onQuickAction?: (action: string) => void;
  /** باز کردن مودال گزارش هفتگی */
  onOpenWeeklyReport?: () => void;
}

const LVL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
const LVL_CLS: Record<string, string> = {
  A1: 'bg-emerald-500',
  A2: 'bg-sky-500',
  B1: 'bg-primary-600',
  B2: 'bg-primary-500',
  C1: 'bg-primary-600',
  C2: 'bg-primary-600'
};

/** دقیقه‌ای یک‌بار به‌روز می‌شود — تا شمارش «سررسید» بدون رندر بی‌پایان تازه بماند */
const useMinuteTick = (): number => {
  const [minute, setMinute] = React.useState(() => Math.floor(Date.now() / 60000));
  React.useEffect(() => {
    const t = setInterval(() => setMinute(Math.floor(Date.now() / 60000)), 60000);
    return () => clearInterval(t);
  }, []);
  return minute * 60000;
};

/* ─────────────── صحنهٔ پویای زمان روز (درخواست کاربر ۱۳ + اصلاح ۱ این دور) ───────────────
 * عکس به‌عنوان پس‌زمینهٔ کل خوش‌آمدگویی. تاریخ + ۵ روز استمرار + ۱۱۲۹ واژه + متن سلام همگی به‌صورت
 * overlay روی عکس قرار می‌گیرند با گرادیان تیره که همیشه خوانا بمانند.
 */
const TimeScene: React.FC<{
  hour: number;
  greeting: string;
  todayWeekday: string;
  todayShamsi: string;
  todayGreg: string;
  streak: number;
  wordCount: number;
  userName?: string;
  children?: React.ReactNode;
}> = ({ hour, greeting, todayWeekday, todayShamsi, todayGreg, streak, wordCount, userName, children }) => {
  const phase: 'morning' | 'noon' | 'midday' | 'evening' | 'night' =
    hour < 5 ? 'night' :
    hour < 11 ? 'morning' :
    hour < 12 ? 'noon' :
    hour < 16 ? 'midday' :
    hour < 21 ? 'evening' : 'night';
  const img = {
    morning: '/scenes/morning.jpg',
    noon: '/scenes/noon.jpg',
    midday: '/scenes/midday.jpg',
    evening: '/scenes/evening.jpg',
    night: '/scenes/night.jpg'
  }[phase];
  const base = typeof import.meta !== 'undefined' && (import.meta as any).env?.BASE_URL;
  const prefix = base && base !== '/' ? base.replace(/\/$/, '') : '';
  const src = `${prefix}${img}`;
  return (
    <div
      className="relative w-full h-64 md:h-72 rounded-2xl overflow-hidden border border-primary-200/70 dark:border-primary-800/70 shadow-inner"
      role="img"
      aria-label={`صحنهٔ ${phase === 'night' ? 'شب' : phase === 'morning' ? 'صبح' : phase === 'noon' ? 'قبل از ظهر' : phase === 'midday' ? 'ظهر' : 'بعد از ظهر'}`}
    >
      <img src={src} alt="" className="absolute inset-0 w-full h-full object-cover" />
      {/* لایهٔ گرادیان تیره برای خوانایی متن — همهٔ عکس‌ها نتیجهٔ خوب */}
      <div className="absolute inset-0 bg-black/65" />
      {/* ردیف اول: تاریخ بالا-راست */}
      <div className="absolute top-2 right-2 left-2 flex items-start justify-between gap-2">
        <div />
        <p className="text-2xs md:text-xs text-white/95 drop-shadow text-left" dir="ltr">
          {todayWeekday} • {todayShamsi} • {todayGreg}
        </p>
      </div>
      {/* حلقه‌های پیشرفت روی عکس (وسط) */}
      {children && (
        <div className="absolute inset-x-0 top-9 bottom-14 flex items-center justify-around px-4 text-white">
          {children}
        </div>
      )}
      {/* ردیف پایین: سلام (راست) — استمرار و واژه (چپ) */}
      <div className="absolute bottom-2 right-2 left-2 flex items-end justify-between gap-2">
        <b className="text-xl md:text-2xl font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] tracking-wide">
          {greeting}{userName ? ` ${userName} عزیز` : ''} 👋
        </b>
        <div className="flex flex-col gap-0.5">
          <span className="bg-white/15 backdrop-blur-sm border border-white/20 px-2 py-0.5 rounded-lg text-2xs font-bold text-white drop-shadow flex items-center gap-1" title="روزهای پیاپی تمرین">
            🔥 {streak} روز
          </span>
          <span className="bg-white/15 backdrop-blur-sm border border-white/20 px-2 py-0.5 rounded-lg text-2xs font-bold text-white drop-shadow" title="کل واژگان">
            📚 {wordCount} واژه
          </span>
        </div>
      </div>
    </div>
  );
};

/* ─────────────── بخش جمع‌شوندهٔ داشبورد (درخواست کاربر ۳) ───────────────
 * همهٔ بخش‌ها به‌جز دو تای اول (خوش‌آمدگویی و فعالیت ۷ روزه) زیر عنوانشان جمع می‌شوند.
 * همیشه یا هیچ بخشی باز نیست یا فقط یکی. روی عنوان دیگری کلیک کنی قبلی بسته می‌شود. */
/** حالت نمایش داشبورد: true = هر بخش یک تب بالای صفحه (پیش‌فرض)، false = اکاردئون زیر هم (حالت کلاسیک) */
const DashTabsCtx = React.createContext<boolean>(true);

const AccordionSection: React.FC<{
  id: string;
  icon: string;
  title: string;
  badge?: React.ReactNode;
  openId: string | null;
  setOpenId: (id: string | null) => void;
  children: React.ReactNode;
}> = ({ id, icon, title, badge, openId, setOpenId, children }) => {
  const tabsMode = React.useContext(DashTabsCtx);
  const open = openId === id;
  // حالت تب: سربرگ اکاردئون لازم نیست؛ فقط بدنهٔ تبِ فعال نمایش داده می‌شود
  if (tabsMode) return open ? <div>{children}</div> : null;
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpenId(open ? null : id)}
        aria-expanded={open}
        className="w-full px-4 md:px-5 py-3.5 flex items-center justify-between gap-2 text-right rounded-2xl bg-card border border-line shadow-sm hover:bg-slate-50 dark:hover:bg-slate-800/40 transition active:scale-[0.99]"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="text-xl flex-shrink-0">{icon}</span>
          <span className="text-sm md:text-base font-bold text-slate-900 dark:text-slate-100 truncate">{title}</span>
        </span>
        <span className="flex items-center gap-2 flex-shrink-0">
          {badge}
          <span className={`text-slate-500 dark:text-slate-400 text-xs transition-transform duration-300 ${open ? 'rotate-180' : ''}`} aria-hidden="true">▼</span>
        </span>
      </button>
      {open && <div>{children}</div>}
    </div>
  );
};

/** تب‌های داشبورد در حالت «تب‌های بالا» — به همان ترتیب بخش‌های کلاسیک */
export const DASH_TABS = [
  { id: 'home', icon: '🏠', label: 'نمای کلی' },
  { id: 'exam-goal', icon: '🎯', label: 'هدف آزمون' },
  { id: 'late-practices', icon: '⏰', label: 'تمرین‌های انجام‌نشده' },
  { id: 'weakness', icon: '🧩', label: 'نقاط ضعف و مسیر' },
  { id: 'review-list', icon: '📋', label: 'آمادهٔ مرور' },
  { id: 'hard-words', icon: '🩸', label: 'واژه‌های سخت' },
  { id: 'analysis', icon: '🧠', label: 'تحلیل هوشمند' },
  { id: 'journey', icon: '🗺️', label: 'مسیر سفر A1 تا C2' },
  { id: 'forgetting', icon: '📉', label: 'منحنی فراموشی' },
  { id: 'weekly-report', icon: '📊', label: 'گزارش هفتگی' },
  { id: 'coach', icon: '💡', label: 'نکات مربی‌گری' },
  { id: 'achievements', icon: '🏅', label: 'استمرار و نشان‌ها' }
] as const;
type DashTabId = typeof DASH_TABS[number]['id'];

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  ignoredQualityIds,
  onNavigate,
  onPracticeWords,
  onUpdateDailyNewTarget,
  onUpdateSettings,
  onSelectWord,
  onQuickAction,
  onOpenWeeklyReport
}) => {
  const n = useMinuteTick();
  const [stageView, setStageView] = React.useState<string | null>(null);
  const [stageQuery, setStageQuery] = React.useState('');
  const [dueQuery, setDueQuery] = React.useState('');
  const [showAllDue, setShowAllDue] = React.useState(false);
  /* درخواست کاربر ۳: بخش‌های داشبورد به‌جز دو تای اول زیر عنوانشان جمع می‌شوند.
   * همیشه یا هیچ بخشی باز نیست یا فقط یکی. */
  const [openSection, setOpenSection] = React.useState<string | null>(null);
  /* نحوهٔ نمایش: پیش‌فرض «تب‌های بالا»؛ «کلاسیک» = همان اکاردئون‌های قبلی */
  const tabsMode = (state.set.dashLayout ?? 'tabs') === 'tabs';
  const [dashTab, setDashTab] = React.useState<DashTabId>(() => {
    try {
      const v = sessionStorage.getItem('wb_dash_tab') as DashTabId | null;
      if (v && DASH_TABS.some(t => t.id === v)) return v;
    } catch { /* ignore */ }
    return 'home';
  });
  const selectDashTab = (id: DashTabId) => {
    setDashTab(id);
    try { sessionStorage.setItem('wb_dash_tab', id); } catch { /* ignore */ }
  };
  const curId: string | null = tabsMode ? dashTab : openSection;
  const setCurId = (id: string | null) => { if (tabsMode) { if (id) selectDashTab(id as DashTabId); } else setOpenSection(id); };
  useNavReport('dash', curId ?? '');
  useNavTarget('dash', id => setCurId(id));
  /* معنی واژه‌ها در فهرست مراحل تسلط — پیش‌فرض مخفی، با آیکن چشم نمایش داده می‌شود */
  const [revealedFa, setRevealedFa] = React.useState<Set<string>>(new Set());
  const toggleFa = (id: string) => {
    setRevealedFa(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  /* ───────────── آمار — یک پاس روی داده‌ها، کش‌شده تا تیک دقیقه ───────────── */
  const s = React.useMemo(() => {
    const words = state.words;
    const hist = state.hist;
    const t0 = dayStart(0);

    const dailyToday = state.daily.d === today() ? state.daily : { d: today(), n: 0, r: 0, sn: 0, sr: 0 };
    const dailyNewDone = Math.max(0, dailyToday.sn || 0);
    const dailyReviewDone = Math.max(0, dailyToday.sr || 0);

    const activeCategorySet = new Set(state.set.activeCats || []);
    const dailyPool = words.filter(w =>
      (!activeCategorySet.size || activeCategorySet.has(w.cat)) &&
      (state.set.leechAct !== 'suspend' || !isLeech(w, state.set.leechN || 4))
    );

    const stageOf = (w: Word): 'mastered' | 'familiar' | 'learning' | 'newWords' | 'weak' =>
      (!w.last || w.ivl === 0) ? 'newWords' : isWeak(w) ? 'weak' : w.ivl >= 21 ? 'mastered' : w.ivl >= 3 ? 'familiar' : 'learning';
    const stageLists: Record<string, Word[]> = { mastered: [], familiar: [], learning: [], newWords: [], weak: [] };
    const lvlCounts: Record<string, number> = {};
    /* ۷ روز تقویمی: بستهٔ ۰ = امروز (از ۰۰:۰۰ تا ۲۳:۵۹)، بستهٔ ۶ = ۶ روز قبل، هر روز از نیمه‌شب تا نیمه‌شب */
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    const dayBounds = [0, 1, 2, 3, 4, 5, 6].map(off => ({ from: dayStart(-off), to: dayStart(-off + 1) }));
    let okTotal = 0;
    let clozeTotal = 0;
    let clozeOk = 0;
    let okLast7 = 0;
    let totalLast7 = 0;
    let matureOk = 0;
    let matureAll = 0;

    for (const w of words) {
      stageLists[stageOf(w)].push(w);
      if (w.lvl) {
        const k = w.lvl.trim().toUpperCase();
        if (LVL_ORDER.includes(k as any)) lvlCounts[k] = (lvlCounts[k] || 0) + 1;
      }
      if (w.ivl >= 7) { matureOk += w.ok; matureAll += w.ok + w.bad; }
    }
    for (const x of hist) {
      if (x.ok) okTotal++;
      if (x.type === 'cloze') { clozeTotal++; if (x.ok) clozeOk++; }
      const age = n - x.t;
      if (age < 7 * DAY) {
        totalLast7++;
        if (x.ok) okLast7++;
      }
      const di = dayBounds.findIndex(b => x.t >= b.from && x.t < b.to);
      if (di !== -1) buckets[di]++;
    }

    const dueWords = dailyPool.filter(w => w.last && w.due <= n).sort((a, b) => a.due - b.due);
    const dueReviewWords = dueWords.filter(w => !doneToday(w));
    const overdueWords = dueReviewWords.filter(w => w.due < t0);

    const dailyDueAvailable = dueWords.length;
    const dailyNewAvailable = dailyPool.filter(w => !w.last).length;
    const dailyReviewRemaining = state.set.rv > 0 ? Math.max(0, state.set.rv - dailyReviewDone) : 0;
    const dailyNewRemaining = state.set.nw > 0 ? Math.max(0, state.set.nw - dailyNewDone) : 0;
    const dailyReviewTasksLeft = Math.min(dailyReviewRemaining, dueReviewWords.length);
    /* همان صفی که جلسهٔ روزانه می‌سازد: قدیمی‌ترین سررسیدها، حداکثر به اندازهٔ سهمیهٔ مرور امروز */
    const dueQuotaWords = state.set.rv > 0 ? dueReviewWords.slice(0, dailyReviewRemaining) : dueReviewWords;
    const dailyNewTasksLeft = Math.min(dailyNewRemaining, dailyNewAvailable);
    const dailyTasksLeft = dailyReviewTasksLeft + dailyNewTasksLeft;
    const estimatedMins = Math.ceil((dailyReviewTasksLeft * 20 + dailyNewTasksLeft * 30) / 60);

    const last7Days = [6, 5, 4, 3, 2, 1, 0].map(offset => {
      const dateObj = new Date(dayStart(-offset) + 12 * 60 * 60 * 1000);
      return {
        offset,
        count: buckets[offset],
        weekdayFa: dateObj.toLocaleDateString('fa-IR', { weekday: 'long' }),
        shamsiNumeric: formatShamsiDayMonthNumeric(dateObj),
        gregNumeric: formatGregorianMonthDayNumeric(dateObj),
        isToday: offset === 0
      };
    });

    const weakList = stageLists.weak;
    const leechN = state.set.leechN || 4;
    const hardMistakenWords = words
      .filter(w => (w.bad || 0) >= leechN)
      .sort((a, b) => (b.bad || 0) - (a.bad || 0) || (a.ok || 0) - (b.ok || 0));

    const totalAuditedIssues = words
      .filter(w => !ignoredQualityIds[w.id])
      .filter(w => auditWord(w).length > 0).length;

    return {
      words,
      dailyNewDone,
      dailyReviewDone,
      dailyPool,
      dueWords,
      dueReviewWords,
      dueQuotaWords,
      overdueWords,
      dailyDueAvailable,
      dailyNewAvailable,
      dailyTasksLeft,
      dailyComplete: dailyTasksLeft === 0,
      estimatedMins,
      last7Days,
      okTotal,
      clozeTotal,
      clozeOk,
      acc7: totalLast7 ? okLast7 / totalLast7 : null,
      retentionRate: matureAll ? Math.round((matureOk / matureAll) * 100) : null,
      stageLists,
      lvlCounts,
      weakList,
      hardMistakenWords,
      totalAuditedIssues,
      overdueBacklog: dailyPool.filter(w => w.last && w.due < t0).length
    };
  }, [state.words, state.hist, state.daily, state.set, ignoredQualityIds, n]);

  const nextReviewWord = s.words.filter(w => w.last && w.due > n).sort((a, b) => a.due - b.due)[0];
  const weekTotal = s.last7Days.reduce((a, d) => a + d.count, 0);
  const maxActivity = Math.max(1, ...s.last7Days.map(d => d.count));
  const avgPerDay = Math.round(weekTotal / 7);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}٪` : '—');

  /* هدف آزمون — تعداد روز باقیمانده برای بج روی هدر آکاردئون (بدون باز کردن بخش هم دیده می‌شود) */
  const examDaysLeft = state.set.examDate ? daysUntil(state.set.examDate) : null;
  const examBadge = examDaysLeft === null ? undefined : (
    <span
      className={`text-2xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap ${
        examDaysLeft < 0
          ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
          : examDaysLeft === 0
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
            : examDaysLeft <= 7
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
              : 'bg-primary-100 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300'
      }`}
    >
      {examDaysLeft > 0 ? `${examDaysLeft} روز مانده` : examDaysLeft === 0 ? 'امروز روز آزمون' : 'تاریخ گذشته'}
    </span>
  );

  // هدف ترکیبی امروز برای حلقه‌های پیشرفت
  const totalTarget = state.set.nw + state.set.rv;
  // هدف مؤثر: هر مؤلفه فقط تا سقف هدفش شمرده می‌شود و اگر واژهٔ کافی در دسترس نیست، هدف به همان اندازه کم می‌شود
  const effNew = state.set.nw > 0 ? Math.min(state.set.nw, s.dailyNewDone + s.dailyNewAvailable) : 0;
  const effRev = state.set.rv > 0 ? Math.min(state.set.rv, s.dailyReviewDone + s.dueReviewWords.length) : 0;
  const effTotal = effNew + effRev;
  const totalDone = Math.min(s.dailyNewDone, effNew) + Math.min(s.dailyReviewDone, effRev);
  const ringProgress = effTotal > 0 ? Math.min(1, totalDone / effTotal) : 0;
  // دو حلقهٔ مجزا (درخواست کاربر ۳): کلمهٔ جدید و مرور
  const newProgress = state.set.nw > 0 ? Math.min(1, s.dailyNewDone / state.set.nw) : 0;
  const reviewProgress = state.set.rv > 0 ? Math.min(1, s.dailyReviewDone / state.set.rv) : 0;
  const RING_R = 26;
  const RING_C = 2 * Math.PI * RING_R;

  // پیشنهاد هوشمند سهمیه
  let suggestedNew = state.set.nw;
  if (s.acc7 !== null && (s.acc7 < 0.7 || s.dailyDueAvailable > 40)) {
    suggestedNew = Math.max(3, state.set.nw - 3);
  } else if (s.acc7 !== null && s.acc7 > 0.9 && s.dailyDueAvailable < 10) {
    suggestedNew = Math.min(500, state.set.nw + 2);
  }

  const stageDefs: { key: string; icon: string; label: string; cls: string; list: Word[] }[] = [
    { key: 'mastered', icon: '🏆', label: 'مسلط', cls: 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200', list: s.stageLists.mastered },
    { key: 'familiar', icon: '✨', label: 'آشنا', cls: 'bg-primary-50 border-primary-200 text-primary-800 dark:bg-primary-950/30 dark:border-primary-900 dark:text-primary-200', list: s.stageLists.familiar },
    { key: 'learning', icon: '🌱', label: 'در حال یادگیری', cls: 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-200', list: s.stageLists.learning },
    { key: 'newWords', icon: '🆕', label: 'کلمات جدید', cls: 'bg-primary-50 border-primary-200 text-primary-800 dark:bg-primary-950/30 dark:border-primary-900 dark:text-primary-200', list: s.stageLists.newWords },
    { key: 'weak', icon: '🩸', label: 'ضعیف / سخت', cls: 'bg-accent-soft border-accent/40 text-accent', list: s.stageLists.weak }
  ];

  // خوش‌آمدگویی بر اساس ساعت روز + تاریخ امروز (شمسی و میلادی)
  const nowDate = new Date(n);
  const hour = nowDate.getHours();
  const greeting = hour < 5 ? 'شب بخیر' : hour < 12 ? 'صبح بخیر' : hour < 16 ? 'ظهر بخیر' : hour < 19 ? 'عصر بخیر' : 'شب بخیر';
  const todayShamsi = formatShamsiFullNumeric(n);
  const todayGreg = formatGregorianNumeric(n);
  const todayWeekday = nowDate.toLocaleDateString('fa-IR', { weekday: 'long' });

  const dueBase = showAllDue ? s.dueReviewWords : s.dueQuotaWords;
  const dueFiltered = dueQuery.trim()
    ? dueBase.filter(w => {
        const q = dueQuery.trim().toLowerCase();
        return w.de.toLowerCase().includes(q) || (w.fa || '').includes(dueQuery.trim()) || (w.cat || '').includes(dueQuery.trim());
      })
    : dueBase;

  const lvls = LVL_ORDER.filter(l => (s.lvlCounts[l] || 0) > 0);
  const maxLvl = Math.max(1, ...lvls.map(l => s.lvlCounts[l] || 0));

  const activeStage = stageView ? stageDefs.find(x => x.key === stageView) : null;
  const stageFiltered = activeStage && stageQuery.trim()
    ? activeStage.list.filter(w => {
        const q = stageQuery.trim().toLowerCase();
        return w.de.toLowerCase().includes(q) || (w.fa || '').includes(stageQuery.trim()) || (w.cat || '').toLowerCase().includes(q);
      })
    : activeStage?.list;

  return (
    <DashTabsCtx.Provider value={tabsMode}>
    <div className="space-y-4 text-right">
      {/* سربرگ داشبورد — همان عنوان و تب‌های متنیِ «تمرین‌ها»، با همان چسبیدن به بالا */}
      <PageTitle>داشبورد</PageTitle>
      {tabsMode && (
        <div className="sticky top-16 md:top-[4.5rem] z-20 bg-page -mx-2 px-2 pb-2">
          <PageTabs tabs={DASH_TABS} active={dashTab} onSelect={selectDashTab} />
        </div>
      )}
      {/* ─────────── ۱) سربرگ خوش‌آمد فشرده (درخواست کاربر ۲ + اصلاح ۱ این دور) ───────────
          اطلاعات (تاریخ + استمرار + تعداد واژه + سلام) همگی روی عکس overlay می‌شوند. */}
      {(!tabsMode || dashTab === 'home') && (
      <div className="bg-primary-50 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-900 rounded-2xl p-3 md:p-4 text-primary-900 dark:text-primary-100 shadow-sm">
        {/* عکس پس‌زمینه با overlay همهٔ اطلاعات (تاریخ، استمرار، واژه، سلام) */}
        <TimeScene
          hour={hour}
          greeting={greeting}
          todayWeekday={todayWeekday}
          todayShamsi={todayShamsi}
          todayGreg={todayGreg}
          streak={streakCount(state.hist)}
          wordCount={s.words.length}
          userName={(state.set.userName || '').trim()}
        >
          {/* حلقهٔ کلمهٔ جدید */}
          <div className="flex flex-col items-center gap-1">
            <div className="relative w-[64px] h-[64px] flex-shrink-0" role="img" aria-label={`کلمهٔ جدید: ${Math.round(newProgress * 100)}٪`}>
              <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                <circle cx="36" cy="36" r={RING_R} fill="none" strokeWidth="8" className="stroke-white/25" />
                <circle
                  cx="36" cy="36" r={RING_R} fill="none" strokeWidth="8" strokeLinecap="round"
                  className="stroke-primary-300 transition-all duration-700"
                  strokeDasharray={RING_C}
                  strokeDashoffset={RING_C * (1 - newProgress)}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-white drop-shadow">
                {state.set.nw > 0 ? `${Math.round(newProgress * 100)}٪` : '—'}
              </span>
            </div>
            <b className="text-2xs font-bold text-white drop-shadow">🆕 کلمهٔ جدید</b>
            <span className="text-2xs text-white/80">{s.dailyNewDone}/{state.set.nw}</span>
          </div>
          {/* حلقهٔ مرور */}
          <div className="flex flex-col items-center gap-1">
            <div className="relative w-[64px] h-[64px] flex-shrink-0" role="img" aria-label={`مرور: ${Math.round(reviewProgress * 100)}٪`}>
              <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                <circle cx="36" cy="36" r={RING_R} fill="none" strokeWidth="8" className="stroke-white/25" />
                <circle
                  cx="36" cy="36" r={RING_R} fill="none" strokeWidth="8" strokeLinecap="round"
                  className="stroke-emerald-300 transition-all duration-700"
                  strokeDasharray={RING_C}
                  strokeDashoffset={RING_C * (1 - reviewProgress)}
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-white drop-shadow">
                {state.set.rv > 0 ? `${Math.round(reviewProgress * 100)}٪` : '—'}
              </span>
            </div>
            <b className="text-2xs font-bold text-white drop-shadow">🔁 مرور</b>
            <span className="text-2xs text-white/80">{s.dailyReviewDone}/{state.set.rv}</span>
          </div>
        </TimeScene>

        {/* دو دکمهٔ هم‌اندازه کوتاه (درخواست کاربر ۱): جلسه روزانه + چالش امروز */}
        <div className="grid grid-cols-2 gap-2 mt-3">
          {/* توصیه‌گر روزانه — فقط وقتی هدف روزانه به ۱۰۰٪ نرسیده */}
          {ringProgress < 1 && (
            <SuggestionCard
              state={state}
              onAction={(action) => {
                switch (action) {
                  case 'daily': onNavigate('daily'); break;
                  case 'review': if (s.dueQuotaWords.length > 0) onPracticeWords(s.dueQuotaWords.map(w => w.id), 'review'); else onNavigate('daily'); break;
                  case 'weak': if (s.weakList.length > 0) onPracticeWords(s.weakList.map(w => w.id), 'targeted'); else onNavigate('daily'); break;
                  case 'forgotten': onQuickAction?.('forgotten'); break;
                  case 'new': onNavigate('daily'); break;
                  default: break;
                }
              }}
            />
          )}
          {/* چالش روزانه */}
          <DailyChallengeCard
            state={state}
            onStart={(q: DailyQuest) => {
              switch (q.kind) {
                case 'review': if (s.dueQuotaWords.length > 0) onPracticeWords(s.dueQuotaWords.map(w => w.id), 'review'); else onNavigate('daily'); break;
                case 'weak': if (s.weakList.length > 0) onPracticeWords(s.weakList.map(w => w.id), 'targeted'); else onNavigate('daily'); break;
                case 'new': onNavigate('daily'); break;
                case 'writing': onQuickAction?.('schreiben'); break;
                case 'listening': onQuickAction?.('hoeren'); break;
                case 'speaking': onQuickAction?.('oral-exam'); break;
                case 'consecutive': onNavigate('daily'); break;
                default: onNavigate('daily'); break;
              }
            }}
          />
          {/* وقتی هدف ۱۰۰٪ شد، یک پیام تبریک نشان بده */}
          {ringProgress >= 1 && totalTarget > 0 && (
            <div className="rounded-xl px-2 h-9 border-2 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 flex items-center justify-center gap-1.5">
              <span className="text-base">🎉</span>
              <b className="text-xs font-extrabold text-emerald-900 dark:text-emerald-100">هدف امروز کامل شد!</b>
            </div>
          )}
        </div>

        {/* سه دکمهٔ ثانویه هم‌اندازه کوچک: مرور سررسید + نقاط ضعف + مرور ۶۰ ثانیه */}
        <div className="grid grid-cols-3 gap-1.5 mt-2">
          {s.dueQuotaWords.length > 0 && (
            <button
              onClick={() => onPracticeWords(s.dueQuotaWords.map(w => w.id), 'review')}
              className="bg-accent-solid text-on-accent hover:opacity-90 px-1.5 py-1.5 h-9 rounded-lg text-2xs font-bold transition active:scale-95 flex items-center justify-center gap-1"
            >
              ⚡ مرور سررسید ({s.dueQuotaWords.length})
            </button>
          )}
          {s.weakList.length > 0 && (
            <button
              onClick={() => onPracticeWords(s.weakList.map(w => w.id), 'targeted')}
              className="bg-card/70 border border-primary-200 hover:bg-card text-primary-900 dark:bg-primary-900/40 dark:border-primary-800 dark:hover:bg-primary-900/60 dark:text-primary-100 px-1.5 py-1.5 h-9 rounded-lg text-2xs font-bold transition active:scale-95 flex items-center justify-center gap-1"
            >
              🎯 نقاط ضعف ({s.weakList.length})
            </button>
          )}
          <button
            onClick={() => onQuickAction?.('quick-review')}
            className="bg-card/70 border border-primary-200 hover:bg-card text-primary-900 dark:bg-primary-900/40 dark:border-primary-800 dark:hover:bg-primary-900/60 dark:text-primary-100 px-1.5 py-1.5 h-9 rounded-lg text-2xs font-bold transition active:scale-95 flex items-center justify-center gap-1"
            title="مرور سریع ۵ واژه در ۶۰ ثانیه"
          >
            ⚡ مرور ۶۰ ثانیه
          </button>
        </div>
      </div>
      )}

      {/* ─────────── هدف آزمون — اکاردئونی مثل بقیهٔ بخش‌ها؛ تعداد روز باقیمانده روی هدر دیده می‌شود ─────────── */}
      <AccordionSection id="exam-goal" icon="🎯" title="هدف آزمون" badge={examBadge} openId={curId} setOpenId={setCurId}>
        <ExamGoalCard
          compact
          words={state.words}
          settings={state.set}
          onUpdateSettings={onUpdateSettings}
          onOpenExamTab={() => {
            try { sessionStorage.setItem('wb_main_tab', 'comp_exam'); sessionStorage.setItem('wb_exam_seg', 'full'); } catch { /* ignore */ }
            onNavigate('prac');
            setTimeout(() => window.dispatchEvent(new CustomEvent('wb-open-main-tab')), 120);
          }}
        />
      </AccordionSection>

      {/* ─────────── ۲) فعالیت ۷ روز اخیر (در حالت کلاسیک همیشه باز؛ در حالت تب، تب جدا) ─────────── */}
      {(!tabsMode || dashTab === 'home') && (
      <div className="bg-card border border-line rounded-2xl p-4 md:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-xl">🔥</span>
            <b className="text-base text-slate-900 dark:text-slate-100">فعالیت ۷ روز اخیر</b>
            <span className="text-2xs text-muted">(هر روز از ۰۰:۰۱ تا ۲۳:۵۹)</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-sunken" title="مجموع تمرین‌های هفته">
              مجموع ۷ روز اخیر: <b className="text-slate-800 dark:text-slate-200">{weekTotal}</b> تمرین
            </span>
            <span className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-sunken" title="میانگین تمرین در روز">
              میانگین روزانه: <b className="text-slate-800 dark:text-slate-200">{avgPerDay}</b> تمرین
            </span>
          </div>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-3 h-44 pt-4 px-1">
          {s.last7Days.map(item => {
            const barHeight = Math.max(6, Math.round((item.count / maxActivity) * 85));
            const isZero = item.count === 0;
            return (
              <div key={item.offset} className="flex-1 flex flex-col items-center justify-end h-full">
                <span className={`text-xs font-bold mb-1 ${isZero ? 'text-slate-400 dark:text-slate-600' : 'text-slate-700 dark:text-slate-300'}`}>
                  {item.count}
                </span>
                <div
                  title={`${item.weekdayFa} ${item.shamsiNumeric} (۰۰:۰۱ تا ۲۳:۵۹) — ${item.count} تمرین`}
                  aria-label={`${item.weekdayFa}: ${item.count} تمرین`}
                  className={`w-full max-w-[42px] rounded-t-lg transition-all duration-300 ${item.isToday ? 'ring-2 ring-primary ring-offset-1 ring-offset-white dark:ring-offset-card' : ''} ${
                    isZero
                      ? 'bg-slate-200 dark:bg-slate-700'
                      : 'bg-primary-solid hover:opacity-85'
                  }`}
                  style={{ height: `${barHeight}px` }}
                />
                <div className="mt-2 text-center flex flex-col items-center gap-0.5 leading-tight">
                  <span className={`text-2xs sm:text-xs font-bold whitespace-nowrap ${item.isToday ? 'text-primary dark:text-primary' : 'text-slate-800 dark:text-slate-200'}`}>
                    {item.weekdayFa}
                  </span>
                  <span className="text-2xs text-primary font-medium" dir="ltr">
                    {item.shamsiNumeric}
                  </span>
                  <span className="text-2xs text-muted" dir="ltr">
                    {item.gregNumeric}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* ─────────── اکاردئون‌های آبشاری (درخواست کاربر ۳) ───────────
          همهٔ بخش‌ها به‌جز خوش‌آمدگویی و فعالیت ۷ روزه، زیر عنوانشان جمع می‌شوند.
          همیشه یا هیچ بخشی باز نیست یا فقط یکی. */}

      {/* درخواست کاربر ۳: تمرین‌های ۴ روز اخیر انجام‌نشده — به‌صورت اکاردئونی */}
      <AccordionSection id="late-practices" icon="⏰" title="تمرین‌های ۴ روز اخیر انجام‌نشده" openId={curId} setOpenId={setCurId}>
        <LatePracticesAccordion
          state={state}
          onStartExercise={(nav) => onQuickAction?.(nav)}
        />
      </AccordionSection>

      <AccordionSection id="weakness" icon="🎯" title="تحلیل نقاط ضعف و مسیر یادگیری" openId={curId} setOpenId={setCurId}>
        {/* درخواست کاربر ۱۰: دکمهٔ شروع تمرین پیشنهادی فعال شود */}
        <WeaknessHeatmap
          state={state}
          onNavigate={onNavigate}
          onStartExercise={(mode) => onQuickAction?.(mode)}
        />
      </AccordionSection>

      <AccordionSection id="achievements" icon="🏅" title="استمرار و نشان‌ها" openId={curId} setOpenId={setCurId}>
        <AchievementsPanel state={state} />
      </AccordionSection>

      <AccordionSection id="journey" icon="🗺️" title="مسیر سفر از A1 تا C2" openId={curId} setOpenId={setCurId}>
        <JourneyMapPanel state={state} />
      </AccordionSection>

      <AccordionSection id="forgetting" icon="📉" title="منحنی فراموشی" openId={curId} setOpenId={setCurId}>
        <ForgettingCurvePanel state={state} onSelectWord={onSelectWord} />
      </AccordionSection>

      <AccordionSection id="weekly-report" icon="📊" title="گزارش هفتگی با معلم" openId={curId} setOpenId={setCurId}>
        {onOpenWeeklyReport && (
          <button
            onClick={onOpenWeeklyReport}
            className="w-full bg-primary-500 hover:bg-primary-600 text-white px-4 py-3 rounded-2xl text-sm font-bold shadow-sm transition flex items-center justify-center gap-2"
          >
            🚀 ساخت/مشاهدهٔ گزارش هفتگی
          </button>
        )}
      </AccordionSection>

      <AccordionSection id="analysis" icon="🧠" title="تحلیل هوشمند یادگیری و حافظه" badge={s.retentionRate !== null ? (
        <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
          نرخ ماندگاری: {s.retentionRate}٪
        </span>
      ) : undefined} openId={curId} setOpenId={setCurId}>
        <div className="bg-card border border-line rounded-2xl p-5 shadow-sm space-y-4">
        <p className="text-xs text-muted">
          آمار کلی تمرین‌ها، ارزیابی مرحله‌به‌مرحلهٔ تسلط، راندمان تثبیت و برنامهٔ مرور لایتنر
        </p>

        {/* آمار کلی — ادغام‌شده (واژگان کل و مسلط در باکس‌های مراحل تسلط پایین‌تر هست) */}
        {(() => {
          const tiles = [
            { label: 'کل واژگان', value: s.words.length, cls: 'text-slate-800 dark:text-slate-200' },
            { label: 'پاسخ‌های درست', value: s.okTotal, cls: 'text-emerald-600' },
            { label: 'پاسخ‌های نادرست', value: state.hist.length - s.okTotal, cls: 'text-red-500' },
            { label: 'دقت کلی', value: pct(s.okTotal, state.hist.length), cls: 'text-primary' },
            ...(s.retentionRate !== null ? [{ label: 'نرخ ماندگاری', value: `${s.retentionRate}٪`, cls: 'text-emerald-600' }] : [])
          ];
          return (
            <div className={`grid ${tiles.length === 5 ? 'grid-cols-5' : 'grid-cols-4'} gap-1 sm:gap-2`}>
              {tiles.map(tile => (
                <div key={tile.label} className="bg-slate-50 dark:bg-sunken border border-line p-1.5 sm:p-2.5 rounded-xl text-center flex flex-col justify-center gap-0.5">
                  <span className="text-xs leading-tight text-muted">{tile.label}</span>
                  <b className={`text-sm sm:text-base ${tile.cls}`}>{tile.value}</b>
                </div>
              ))}
            </div>
          );
        })()}

        {/* باکس‌های مرحلهٔ تسلط */}
        <div className="grid grid-cols-5 gap-1 sm:gap-1.5 text-center">
          {stageDefs.map(b => (
            <button key={b.key} type="button" onClick={() => { setStageView(b.key); setStageQuery(''); }}
              className={`${b.cls} border rounded-xl py-2 px-0.5 flex flex-col items-center gap-0.5 active:scale-95 transition`}
              aria-label={`${b.label}: ${b.list.length} واژه`}>
              <span className="text-xl leading-none" aria-hidden="true">{b.icon}</span>
              <b className="text-base leading-tight">{b.list.length}</b>
              <span className="text-xs font-bold leading-tight">{b.label}</span>
              {s.words.length > 0 && (
                <span className="text-xs opacity-70 leading-tight">{Math.round((b.list.length / s.words.length) * 100)}٪ از کل</span>
              )}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted -mt-1">روی هر باکس بزن تا فهرست واژه‌هایش را ببینی.</p>

        {/* توزیع سطح CEFR */}
        {lvls.length > 0 && (
          <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
            <b className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5 pt-2">
              <span>📶</span> توزیع سطح واژگان (CEFR)
            </b>
            {lvls.map(l => (
              <div key={l} className="flex items-center gap-2 text-xs">
                <span className="w-6 font-extrabold text-slate-600 dark:text-slate-300" dir="ltr">{l}</span>
                <div className="flex-1 h-2.5 bg-slate-100 dark:bg-sunken rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${LVL_CLS[l]}`}
                    style={{ width: `${Math.max(4, Math.round(((s.lvlCounts[l] || 0) / maxLvl) * 100))}%` }}
                  />
                </div>
                <b className="w-10 text-left text-slate-600 dark:text-slate-300" title={`${s.lvlCounts[l] || 0} واژه در سطح ${l}`}>
                  {s.lvlCounts[l] || 0}
                </b>
              </div>
            ))}
          </div>
        )}

        {/* درخواست کاربر ۱۲: حذف تکرار «تمرین نقاط ضعف» از اینجا — در بالا به‌صورت جداگانه هست */}

        {/* پیشنهاد هوشمند سهمیه */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {suggestedNew !== state.set.nw ? (
            <div className="flex items-center gap-2 text-xs bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-2 rounded-xl">
              <span>
                پیشنهاد هوشمند سهمیه کلمه روزانه: <b>{suggestedNew}</b> (فعلی: {state.set.nw})
              </span>
              <button
                onClick={() => onUpdateDailyNewTarget(suggestedNew)}
                className="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-lg font-bold"
              >
                اعمال سهمیه
              </button>
            </div>
          ) : (
            <div className="text-xs text-muted">سهمیه روزانه شما ({state.set.nw} واژه) متناسب با عملکرد فعلی است.</div>
          )}
        </div>
        </div>
      </AccordionSection>

      <AccordionSection id="coach" icon="💡" title="نکات مربی‌گری" openId={curId} setOpenId={setCurId}>
        <div className="bg-card border border-line rounded-2xl shadow-sm p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            مرورهای عقب‌افتاده: <b className="text-red-500">{s.overdueBacklog}</b> • سررسید همین حالا:{' '}
            <b className="text-primary">{s.dueReviewWords.length}</b> • زمان تقریبی جلسه:{' '}
            <b>{s.estimatedMins} دقیقه</b>
          </span>
          {s.acc7 !== null && (
            <span>
              دقت ۷ روز اخیر: <b>{Math.round(s.acc7 * 100)}٪</b>
            </span>
          )}
        </div>
        <p className="text-xs text-muted">
          💡 طبق الگوریتم فاصله، واژه‌های جدید بعد از اتمام مرورهای سررسیدشده ارائه می‌شوند تا حافظه اشباع نشود.
        </p>
        </div>
      </AccordionSection>

      <AccordionSection id="review-list" icon="📋" title="فهرست واژه‌های آماده برای مرور" badge={<span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">{s.dueQuotaWords.length} واژه</span>} openId={curId} setOpenId={setCurId}>
        <div className="bg-card border border-line rounded-2xl p-5 shadow-sm space-y-3">
        {dueBase.length > 0 && (
          <button
            onClick={() => onPracticeWords(dueBase.map(w => w.id), 'review')}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-1.5 w-full sm:w-auto"
          >
            <span>⚡ همین حالا مرور کن ({dueBase.length} واژه)</span>
          </button>
        )}

        {s.dueReviewWords.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2 py-1 rounded-lg bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 font-bold border border-primary-100 dark:border-primary-900">
              سررسید امروز: {s.dueReviewWords.length - s.overdueWords.length}
            </span>
            {s.overdueWords.length > 0 && (
              <span className="px-2 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 font-bold border border-red-100 dark:border-red-900">
                عقب‌افتاده: {s.overdueWords.length}
              </span>
            )}
            {s.dueReviewWords.length > s.dueQuotaWords.length && (
              <button
                type="button"
                onClick={() => setShowAllDue(v => !v)}
                className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-sunken text-slate-700 dark:text-slate-300 font-bold border border-line"
              >
                {showAllDue
                  ? 'فقط سهمیهٔ امروز'
                  : `+${s.dueReviewWords.length - s.dueQuotaWords.length} واژهٔ دیگر در صف — نمایش همه`}
              </button>
            )}
            {dueBase.length > 8 && (
              <input
                type="text"
                value={dueQuery}
                onChange={e => setDueQuery(e.target.value)}
                placeholder="جست‌وجو در فهرست مرور…"
                aria-label="جست‌وجو در فهرست واژه‌های آمادهٔ مرور"
                className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg border border-line bg-card dark:bg-sunken text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
          </div>
        )}

        {dueBase.length === 0 ? (
          <div className="text-xs text-emerald-600 dark:text-emerald-400 py-3 text-center bg-emerald-50/70 dark:bg-emerald-950/20 rounded-xl">
            {s.dueReviewWords.length > 0
              ? `✅ سهمیهٔ مرور امروز تمام شد — ${s.dueReviewWords.length} واژهٔ دیگر در صف است (برای نمایش، «نمایش همه» را بزن).`
              : s.dailyDueAvailable > 0
              ? `✅ همهٔ ${s.dailyDueAvailable} سررسید امروز مرور شده‌اند — جلسهٔ امروز کامل است!`
              : '✅ در فهرست فعلی واژهٔ سررسیدشده‌ای برای مرور وجود ندارد.'}
          </div>
        ) : (
          <div className="max-h-52 overflow-y-auto bg-card rounded-xl border border-line">
            <table className="w-full table-fixed text-xs border-collapse">
              <colgroup>
                <col style={{ width: '36%' }} />
                <col style={{ width: '11%' }} />
                <col style={{ width: '24%' }} />
                <col style={{ width: '29%' }} />
              </colgroup>
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <tr>
                  <th scope="col" className="px-2 py-1.5 text-left font-bold">واژه</th>
                  <th scope="col" className="px-1 py-1.5 text-center font-bold">سطح</th>
                  <th scope="col" className="px-2 py-1.5 text-right font-bold">دسته</th>
                  <th scope="col" className="px-2 py-1.5 text-right font-bold">سررسید</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {dueFiltered.map((w, idx) => {
                  const isOverdue = w.due < dayStart(0);
                  const overdueDays = Math.max(1, Math.ceil((dayStart(0) - w.due) / DAY));
                  return (
                    <tr
                      key={w.id || idx}
                      onClick={() => onSelectWord(w)}
                      className="align-middle cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                      title={`مشاهدهٔ پروفایل واژهٔ ${fullWord(w)}`}
                    >
                      <td className="px-2 py-2 text-left font-bold text-slate-900 dark:text-slate-100 text-sm truncate" dir="ltr">
                        {fullWord(w)}
                      </td>
                      <td className="px-1 py-2 text-center">
                        {w.lvl ? (
                          <span className="px-1.5 py-0.5 rounded-lg bg-primary-100 dark:bg-primary-950/70 text-primary-700 dark:text-primary-300 text-2xs font-bold">
                            {w.lvl}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-2 py-2 text-right text-xs text-muted truncate">
                        {w.cat || '—'}
                      </td>
                      <td className="px-2 py-2 text-right text-xs whitespace-nowrap">
                        {isOverdue ? (
                          <span className="px-1.5 py-0.5 rounded-lg bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-300 font-bold">
                            {overdueDays} روز عقب‌افتاده
                          </span>
                        ) : (
                          <b className="text-slate-700 dark:text-slate-300">امروز</b>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {dueFiltered.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-2 py-3 text-center text-slate-500 dark:text-slate-400">
                      واژه‌ای با این جست‌وجو پیدا نشد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
        </div>
      </AccordionSection>

      <AccordionSection id="hard-words" icon="🩸" title="واژه‌های پر اشتباه و سخت" badge={s.hardMistakenWords.length > 0 ? (
        <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300">
          {s.hardMistakenWords.length} واژه دشوار
        </span>
      ) : undefined} openId={curId} setOpenId={setCurId}>
        <div className="bg-card border border-red-200 dark:border-red-950/60 rounded-2xl p-5 shadow-sm space-y-4">
        <p className="text-xs text-muted">
          واژگانی با بیش از ۳ بار خطا، مرتب‌شده بر اساس بیشترین تکرار اشتباه
        </p>

        {s.hardMistakenWords.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-sunken text-center text-xs text-slate-600 dark:text-slate-400">
            👏 عالی است! در حال حاضر هیچ واژه‌ای با بیش از ۳ بار اشتباه در کتابخانه شما وجود ندارد.
          </div>
        ) : (
          <>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50 dark:bg-sunken rounded-xl border border-line px-3 py-1">
              {s.hardMistakenWords.map(w => (
                <button
                  key={w.id}
                  onClick={() => onSelectWord(w)}
                  className="w-full py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-right hover:bg-slate-100/70 dark:hover:bg-slate-800/40 rounded-lg px-1 transition"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-slate-900 dark:text-slate-100 text-sm" dir="ltr">
                      {fullWord(w)}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      : {w.fa}
                    </span>
                    {w.cat && (
                      <span className="text-2xs text-muted">
                        ({w.cat})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span className="px-2 py-0.5 rounded-lg bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-300 font-bold text-xs">
                      ❌ {w.bad} بار اشتباه
                    </span>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs">
                      ✅ {w.ok} بار درست
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-1">
              <button
                onClick={() => onPracticeWords(s.hardMistakenWords.map(w => w.id), 'hard')}
                className="w-full bg-red-600 hover:bg-red-700 text-white py-3 px-4 rounded-xl text-xs md:text-sm font-bold shadow-sm transition flex items-center justify-center gap-2"
              >
                <span>🎯 تمرین اختصاصی این واژه‌های سخت ({s.hardMistakenWords.length} واژه)</span>
              </button>
            </div>
          </>
        )}
        </div>
      </AccordionSection>

      {/* ─────────── لایهٔ فهرست واژه‌های هر مرحلهٔ تسلط (با جست‌وجو) ─────────── */}
      {activeStage && (() => {
        const artCls = (a: string) => a === 'der' ? 'bg-blue-100 text-blue-800' : a === 'die' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800';
        const sorted = [...(stageFiltered || [])].sort((a, b) => a.de.localeCompare(b.de, 'de'));
        return (
          <PageOverlay icon={activeStage.icon} title={`${activeStage.label} (${activeStage.list.length})`} onClose={() => { setStageView(null); setStageQuery(''); }}>
            {activeStage.list.length > 8 && (
              <input
                type="text"
                value={stageQuery}
                onChange={e => setStageQuery(e.target.value)}
                placeholder="جست‌وجو در این فهرست…"
                aria-label={`جست‌وجو در فهرست ${activeStage.label}`}
                className="w-full mb-2 px-3.5 py-2.5 rounded-xl border border-line bg-card dark:bg-sunken text-sm text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary"
              />
            )}
            {sorted.length === 0 ? (
              <div className="p-4 rounded-xl bg-card text-center text-sm text-muted">
                {activeStage.list.length === 0 ? 'واژه‌ای در این گروه نیست.' : 'واژه‌ای با این جست‌وجو پیدا نشد.'}
              </div>
            ) : (
              <div className="bg-card border border-line rounded-2xl overflow-hidden">
                {sorted.map(w => {
                  const shown = revealedFa.has(w.id);
                  return (
                    <button key={w.id} onClick={() => onSelectWord(w)} className="w-full flex items-center justify-between gap-2 sm:gap-3 px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0 text-right hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <span dir="ltr" className="flex items-center gap-2 min-w-0">
                        {w.art && <span className={`text-xs font-bold px-1.5 py-0.5 rounded-lg flex-shrink-0 ${artCls(w.art)}`}>{w.art}</span>}
                        <b className="text-base sm:text-lg font-sans truncate" dir="ltr">{w.de}</b>
                        {w.lvl && <span className="text-xs bg-slate-100 dark:bg-slate-800 px-1.5 rounded-full flex-shrink-0" dir="ltr">{w.lvl}</span>}
                      </span>
                      <span className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                        {shown && (
                          <span className="text-xs sm:text-sm text-muted max-w-[38vw] sm:max-w-[220px] truncate" title={w.fa}>
                            {w.fa}
                          </span>
                        )}
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={e => { e.stopPropagation(); toggleFa(w.id); }}
                          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggleFa(w.id); } }}
                          aria-label={shown ? 'پنهان کردن معنی' : 'نمایش معنی'}
                          aria-pressed={shown}
                          title={shown ? 'پنهان کردن معنی' : 'نمایش معنی'}
                          className="text-lg sm:text-xl leading-none px-1 py-0.5 rounded-lg opacity-75 hover:opacity-100 active:scale-90 transition cursor-pointer select-none flex-shrink-0"
                        >
                          {shown ? <EyeOffG size={16} /> : <EyeOn size={16} />}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </PageOverlay>
        );
      })()}
    </div>
    </DashTabsCtx.Provider>
  );
};
