/**
 * ExamHub.tsx — تب «Prüfung»: هدف و برنامه + شبیه‌سازی کامل ۴ مهارت (FullExam) + آزمون واژگان و گرامر (ComprehensiveExam).
 * هیچ‌یک از قابلیت‌های قبلی حذف نشده؛ «آزمون واژگان و گرامر» (نام قبلی: آزمون جامع) عیناً در همین هاب است.
 */
import React, { lazy, Suspense, useState } from 'react';
import type { AppSettings, Word } from '../types';
import { ExamGoalCard } from './ExamGoalCard';
import { EXAM_HISTORY, loadList, minutesFor } from '../utils/trainerKit';

const VocabCoverage = lazy(() => import('./VocabCoverage').then(m => ({ default: m.VocabCoverage })));

type Seg = 'goal' | 'full' | 'comp' | 'cover';
const SEGS: { id: Seg; label: string }[] = [{ id: 'goal', label: '🎯 هدف و برنامه' }, { id: 'full', label: '🏁 آزمون کامل ۴ مهارت' }, { id: 'cover', label: '📚 پوشش واژگان' }, { id: 'comp', label: '🧪 آزمون واژگان و گرامر' }];
const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';

export const ExamHub: React.FC<{
  words: Word[];
  settings: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onStartFull: () => void;
  onAddWords?: (ws: Partial<import('../types').Word>[]) => number;
  renderComp: () => React.ReactNode;
}> = ({ words, settings, onUpdateSettings, onStartFull, onAddWords, renderComp }) => {
  const [seg, setSeg] = useState<Seg>(() => (sessionStorage.getItem('wb_exam_seg') as Seg) || 'goal');
  const pick = (s: Seg) => { setSeg(s); try { sessionStorage.setItem('wb_exam_seg', s); } catch { /* ignore */ } };
  const level = settings.examLevel || 'B2';
  const hist = loadList<{ id: string; date: string; org: string; level: string; avg: number }>(EXAM_HISTORY).slice(0, 5);
  const goethe = (settings.examOrg || 'Goethe') === 'Goethe' && level === 'B2';

  return (
    <div className="space-y-3 text-right" dir="rtl">
      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] p-1 bg-slate-100 dark:bg-[#141923] rounded-xl border border-[#dde1ea] dark:border-[#333b4a]">
        {SEGS.map(s => (
          <button key={s.id} onClick={() => pick(s.id)} className={`flex-1 min-w-[110px] py-2 px-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${seg === s.id ? 'bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white shadow' : 'text-slate-700 dark:text-slate-300'}`}>{s.label}</button>
        ))}
      </div>

      {seg === 'goal' && <ExamGoalCard words={words} settings={settings} onUpdateSettings={onUpdateSettings} onOpenExamTab={() => pick('full')} />}

      {seg === 'full' && (
        <div className="space-y-3">
          <div className={card + ' space-y-3'}>
            <div className="font-extrabold text-sm">🏁 شبیه‌سازی کامل آزمون</div>
            <p className="text-xs leading-7 text-[#5d6676] dark:text-[#a3adbd]">چهار مهارت پشت‌سرهم به ترتیب آزمون واقعی (Lesen ← Hören ← Schreiben ← Sprechen)، با تایمر سخت، بدون ترجمه و راهنما و نتیجهٔ هر مهارت جدا. اگر وسط آزمون به تب دیگری بروی، آزمون در پس‌زمینه ادامه دارد و با برگشتن از همان‌جا ادامه می‌دهی.</p>
            {goethe && (
              <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">📖 Lesen — {minutesFor('B2', 'lesen')} دقیقه</div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">🎧 Hören — حدود {minutesFor('B2', 'hoeren')} دقیقه</div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">✍️ Schreiben — {minutesFor('B2', 'schreiben')} دقیقه (Forumbeitrag + formelle Nachricht)</div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">🗣️ Sprechen — {minutesFor('B2', 'sprechen')} دقیقه (Vortrag + Diskussion)</div>
              </div>
            )}
            {!goethe && <p className="text-[11px] text-amber-700 dark:text-amber-300">زمان‌بندی برای آزمون/سطح انتخابیِ تو تقریبی است؛ دقیق‌ترین مشخصات برای Goethe B2 ثبت شده.</p>}
            <button onClick={onStartFull} className="w-full bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white py-3 rounded-xl font-bold text-sm shadow-md">باز کردن آزمون کامل 🚀</button>
          </div>
          {hist.length > 0 && (
            <div className={card + ' space-y-2'}>
              <div className="font-bold text-sm">📈 آخرین آزمون‌ها</div>
              {hist.map(h => (
                <div key={h.id} className="flex items-center justify-between text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span dir="ltr">{h.date} · {h.org} {h.level}</span>
                  <span className={`font-bold ${h.avg >= 60 ? 'text-emerald-600' : 'text-rose-600'}`} dir="ltr">{h.avg}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {seg === 'cover' && (
        <Suspense fallback={<div className={card + ' text-center text-xs'}>در حال بارگذاری فهرست مرجع…</div>}>
          <VocabCoverage words={words} onAddWords={onAddWords} />
        </Suspense>
      )}

      {seg === 'comp' && renderComp()}
    </div>
  );
};
