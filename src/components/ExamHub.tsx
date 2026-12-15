/**
 * ExamHub.tsx — تب «Prüfung»: هدف و برنامه + شبیه‌سازی کامل ۴ مهارت (FullExam) + آزمون واژگان و گرامر (ComprehensiveExam).
 * هیچ‌یک از قابلیت‌های قبلی حذف نشده؛ «آزمون واژگان و گرامر» (نام قبلی: آزمون جامع) عیناً در همین هاب است.
 */
import React, { useState } from 'react';
import type { AppSettings, Word } from '../types';
import { ExamGoalCard } from './ExamGoalCard';
import { ExHero, faNum } from './ExUI';
import { EXAM_HISTORY, loadList, minutesFor } from '../utils/trainerKit';

type Seg = 'goal' | 'full' | 'comp';
const SEGS: { id: Seg; icon: string; label: string; desc: string }[] = [
  { id: 'goal', icon: '🎯', label: 'هدف و برنامه', desc: 'آزمون و سطح هدف، تاریخ آزمون و برنامهٔ مطالعه' },
  { id: 'full', icon: '🏁', label: 'آزمون کامل ۴ مهارت', desc: 'شبیه‌سازی کامل Lesen ← Hören ← Schreiben ← Sprechen' },
  { id: 'comp', icon: '🧪', label: 'آزمون واژگان و گرامر', desc: 'آزمون چندبخشی از تمرین‌های واژگان و گرامر' },
];
const card = 'bg-card border border-line rounded-2xl p-4';

export const ExamHub: React.FC<{
  words: Word[];
  settings: AppSettings;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onStartFull: () => void;
  renderComp: () => React.ReactNode;
}> = ({ words, settings, onUpdateSettings, onStartFull, renderComp }) => {
  // پیش‌فرض: لیست گزینه‌ها (مثل بقیهٔ تب‌ها). فقط اگر جای دیگری (مثلاً داشبورد) مقصد مشخص کرده باشد، یک‌بار مستقیم همان را باز می‌کند.
  const [seg, setSeg] = useState<Seg | null>(() => {
    try {
      const v = sessionStorage.getItem('wb_exam_seg');
      sessionStorage.removeItem('wb_exam_seg');
      return v === 'full' || v === 'comp' || v === 'goal' ? v : null;
    } catch { return null; }
  });
  const pick = (s: Seg | null) => setSeg(s);
  const level = settings.examLevel || 'B2';
  const hist = loadList<{ id: string; date: string; org: string; level: string; avg: number }>(EXAM_HISTORY).slice(0, 5);
  const goethe = (settings.examOrg || 'Goethe') === 'Goethe' && level === 'B2';

  return (
    <div className="space-y-3 text-right" dir="rtl">
      {seg === null ? (
        <div className="space-y-3">
          <ExHero icon="🏁" title="Prüfung" subtitle="هدف و برنامهٔ آزمون، شبیه‌سازی کامل ۴ مهارت و آزمون واژگان و گرامر" chips={[`${faNum(SEGS.length)} بخش`]} />
          {SEGS.map(it => (
            <button
              key={it.id}
              onClick={() => pick(it.id)}
              className="w-full p-3 rounded-xl bg-card border border-line hover:border-primary text-right transition flex items-center gap-2.5 shadow-sm"
            >
              <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg flex-shrink-0">{it.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold leading-snug">{it.label}</div>
                <div className="text-2xs leading-5 text-muted mt-0.5">{it.desc}</div>
              </div>
              <span className="text-slate-400 text-base flex-shrink-0">›</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-2 bg-card border border-line rounded-xl px-3 py-2 shadow-sm">
          <button onClick={() => pick(null)} aria-label="بستن" title="بستن"
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-lg flex items-center justify-center flex-shrink-0 order-last">✕</button>
          <h2 className="flex-1 text-sm font-extrabold truncate">{SEGS.find(x => x.id === seg)?.icon} {SEGS.find(x => x.id === seg)?.label}</h2>
        </div>
      )}

      {seg === 'goal' && <ExamGoalCard words={words} settings={settings} onUpdateSettings={onUpdateSettings} onOpenExamTab={() => pick('full')} />}

      {seg === 'full' && (
        <div className="space-y-3">
          <div className={card + ' space-y-3'}>
            <div className="font-extrabold text-sm">🏁 شبیه‌سازی کامل آزمون</div>
            <p className="text-xs leading-7 text-muted">چهار مهارت پشت‌سرهم به ترتیب آزمون واقعی (Lesen ← Hören ← Schreiben ← Sprechen)، با تایمر سخت، بدون ترجمه و راهنما و نتیجهٔ هر مهارت جدا. اگر وسط آزمون به تب دیگری بروی، آزمون در پس‌زمینه ادامه دارد و با برگشتن از همان‌جا ادامه می‌دهی.</p>
            {goethe && (
              <div className="grid grid-cols-2 gap-2 text-2xs font-bold">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">📖 Lesen — {minutesFor('B2', 'lesen')} دقیقه</div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">🎧 Hören — حدود {minutesFor('B2', 'hoeren')} دقیقه</div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">✍️ Schreiben — {minutesFor('B2', 'schreiben')} دقیقه (Forumbeitrag + formelle Nachricht)</div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">🗣️ Sprechen — {minutesFor('B2', 'sprechen')} دقیقه (Vortrag + Diskussion)</div>
              </div>
            )}
            {!goethe && <p className="text-2xs text-amber-700 dark:text-amber-300">زمان‌بندی برای آزمون/سطح انتخابیِ تو تقریبی است؛ دقیق‌ترین مشخصات برای Goethe B2 ثبت شده.</p>}
            <button onClick={onStartFull} className="w-full bg-primary-solid text-white py-3 rounded-xl font-bold text-sm shadow-md">باز کردن آزمون کامل 🚀</button>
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

      {seg === 'comp' && renderComp()}
    </div>
  );
};
