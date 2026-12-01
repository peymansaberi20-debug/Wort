/**
 * ExamGoalCard.tsx — هدف آزمون: تاریخ + نوع + سطح → شمارش معکوس، فاز، سهمیهٔ روزانهٔ پیشنهادی و کارهای امروز.
 * در داشبورد (compact) و تب Prüfung (کامل) استفاده می‌شود. فقط تنظیمات اختیاری examDate/examOrg/examLevel/examWordTarget را می‌نویسد.
 */
import React, { useMemo, useState } from 'react';
import type { AppSettings, Word } from '../types';
import { buildPlan, DEFAULT_WORD_TARGET, PHASE_FA, type PlanSkill } from '../utils/examPlan';
import { EXAM_HISTORY, loadList } from '../utils/trainerKit';

interface HistRec { id: string; results: Partial<Record<PlanSkill, { score: number; max: number }>> }
const pct = (r?: { score: number; max: number }) => (r && r.max > 0 ? Math.round((r.score / r.max) * 100) : undefined);
const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';
const inp = 'w-full bg-slate-50 dark:bg-[#141923] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-sm font-bold';

export const ExamGoalCard: React.FC<{
  words: Word[];
  settings: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  compact?: boolean;
  onOpenExamTab?: () => void;
}> = ({ words, settings, onUpdateSettings, compact, onOpenExamTab }) => {
  const [editing, setEditing] = useState(false);
  const [org, setOrg] = useState<NonNullable<AppSettings['examOrg']>>(settings.examOrg || 'Goethe');
  const [level, setLevel] = useState<'B2' | 'C1'>(settings.examLevel || 'B2');
  const [date, setDate] = useState(settings.examDate || '');
  const [target, setTarget] = useState(String(settings.examWordTarget || ''));

  const hist = useMemo(() => loadList<HistRec>(EXAM_HISTORY), []);
  const plan = useMemo(() => {
    const seen = words.filter(w => w.last).length;
    const last = hist[0];
    const lastMockAt = last ? parseInt(String(last.id).replace(/\D/g, ''), 10) || undefined : undefined;
    const lastSkillPct: Partial<Record<PlanSkill, number>> = {};
    if (last) (['lesen', 'hoeren', 'schreiben', 'sprechen'] as PlanSkill[]).forEach(k => { const v = pct(last.results?.[k]); if (v !== undefined) lastSkillPct[k] = v; });
    return buildPlan({
      examDate: settings.examDate, level: settings.examLevel || 'B2', seenWords: seen, unseenWords: words.length - seen,
      wordTarget: settings.examWordTarget, curNew: settings.nw, curRev: settings.rv, lastMockAt, lastSkillPct
    });
  }, [words, settings.examDate, settings.examLevel, settings.examWordTarget, settings.nw, settings.rv, hist]);

  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const t = parseInt(target, 10);
    onUpdateSettings?.({ examDate: date, examOrg: org, examLevel: level, examWordTarget: Number.isFinite(t) && t >= 100 ? t : undefined });
    setEditing(false);
  };
  const clear = () => { onUpdateSettings?.({ examDate: undefined, examOrg: undefined, examLevel: undefined, examWordTarget: undefined }); setEditing(false); setDate(''); };

  const form = (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1"><span className="text-[11px] font-bold">نوع آزمون</span>
          <select value={org} onChange={e => setOrg(e.target.value as typeof org)} className={inp}><option value="Goethe">Goethe</option><option value="telc">telc</option><option value="ÖSD">ÖSD</option><option value="EPD">EPD</option></select></label>
        <label className="space-y-1"><span className="text-[11px] font-bold">سطح</span>
          <select value={level} onChange={e => setLevel(e.target.value as 'B2' | 'C1')} className={inp}><option value="B2">B2</option><option value="C1">C1</option></select></label>
      </div>
      <label className="block space-y-1"><span className="text-[11px] font-bold">تاریخ آزمون</span>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inp} dir="ltr" /></label>
      <label className="block space-y-1"><span className="text-[11px] font-bold">هدف تعداد واژه (اختیاری — پیش‌فرض {DEFAULT_WORD_TARGET[level]})</span>
        <input type="number" min={100} step={100} value={target} onChange={e => setTarget(e.target.value)} className={inp} dir="ltr" placeholder={String(DEFAULT_WORD_TARGET[level])} /></label>
      <div className="flex gap-2">
        <button onClick={save} disabled={!date} className="flex-1 py-2.5 rounded-xl bg-[#1f5fbf] disabled:opacity-40 text-white text-sm font-bold">ذخیره</button>
        {settings.examDate && <button onClick={clear} className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 text-sm font-bold">حذف هدف</button>}
        {settings.examDate && <button onClick={() => setEditing(false)} className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">لغو</button>}
      </div>
    </div>
  );

  if (!settings.examDate || !plan || editing) {
    return (
      <div className={card + ' space-y-3 text-right'} dir="rtl">
        <div className="font-extrabold text-sm">🎯 هدف آزمون</div>
        {!editing && !settings.examDate && <p className="text-xs leading-6 text-[#5d6676] dark:text-[#a3adbd]">تاریخ آزمونت را ثبت کن؛ برنامه سهمیهٔ روزانهٔ واژه و مرور، زمان آزمون‌های آزمایشی و تمرکز هفته را خودکار پیشنهاد می‌دهد.</p>}
        {form}
      </div>
    );
  }

  const barPct = Math.min(100, Math.round((plan.seen / plan.target) * 100));
  const diff = plan.suggestedNew !== settings.nw || plan.suggestedRev !== settings.rv;
  return (
    <div className={card + ' space-y-3 text-right'} dir="rtl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-extrabold text-sm">🎯 {settings.examOrg || 'Goethe'} {settings.examLevel || 'B2'}</div>
          <div className="text-[11px] text-[#5d6676] dark:text-[#a3adbd] mt-0.5">{PHASE_FA[plan.phase]}</div>
        </div>
        <div className="text-center shrink-0">
          <div className="text-2xl font-black text-[#1f5fbf] leading-none" dir="ltr">{plan.daysLeft >= 0 ? plan.daysLeft : '—'}</div>
          <div className="text-[10px] font-bold text-[#5d6676]">{plan.daysLeft > 0 ? 'روز مانده' : plan.daysLeft === 0 ? 'امروز' : 'گذشته'}</div>
        </div>
      </div>
      {plan.phase !== 'past' && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-bold" dir="ltr"><span>{plan.seen} / {plan.target}</span><span>{barPct}%</span></div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div className="h-full bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8]" style={{ width: `${barPct}%` }} /></div>
        </div>
      )}
      {plan.phase !== 'past' && plan.phase !== 'today' && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs leading-6 space-y-1.5">
          <div>پیشنهاد روزانه: <b>{plan.suggestedNew}</b> واژهٔ جدید + <b>{plan.suggestedRev}</b> مرور <span className="text-[#5d6676]">(فعلی: {settings.nw} + {settings.rv})</span></div>
          {plan.unrealistic && <div className="text-amber-700 dark:text-amber-300">⚠️ برای رسیدن به هدف با این زمان باید روزی بیش از {plan.suggestedNew} واژه بیاموزی؛ هدف را کمتر کن یا تاریخ را دیرتر بگذار.</div>}
          {plan.libraryGap > 0 && <div className="text-amber-700 dark:text-amber-300">📚 برای تکمیل برنامه حدود {plan.libraryGap} واژهٔ جدید باید به کتابخانه اضافه کنی.</div>}
          {diff && onUpdateSettings && <button onClick={() => onUpdateSettings({ nw: plan.suggestedNew, rv: plan.suggestedRev })} className="mt-1 px-3 py-1.5 rounded-lg bg-[#1f5fbf] text-white font-bold">اعمال پیشنهاد</button>}
        </div>
      )}
      {plan.mockEvery > 0 && (
        <div className="text-xs leading-6">🏁 آزمون کامل: {plan.mockDue ? <b className="text-rose-600">زمانش رسیده</b> : <>تا آزمون بعدی <b>{plan.daysToNextMock}</b> روز</>}{onOpenExamTab && plan.mockDue && <button onClick={onOpenExamTab} className="mr-2 px-2.5 py-1 rounded-lg bg-[#1f5fbf] text-white font-bold">شروع</button>}</div>
      )}
      {!compact && plan.tasks.length > 0 && (
        <ul className="text-xs leading-7 list-disc pr-5 text-slate-700 dark:text-slate-300">{plan.tasks.map((t, i) => <li key={i}>{t}</li>)}</ul>
      )}
      <button onClick={() => setEditing(true)} className="text-[11px] font-bold text-[#1f5fbf]">✏️ ویرایش هدف</button>
    </div>
  );
};
