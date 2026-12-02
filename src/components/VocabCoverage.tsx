/**
 * VocabCoverage.tsx — ردیاب پوشش واژگان «wichtige B2» (فهرست مرجع از کتاب Werkstatt B2، بخش Lesen).
 * درصد پوشش کلی + پوشش هر بخش (Test/Teil)، نمایش بخش‌های خالی، و دکمهٔ افزودن واژه‌های نداشته به برنامه.
 * فهرست مرجع (≈۱۳۰KB) فقط وقتی این بخش باز شود بارگذاری می‌شود (lazy).
 */
import React, { useMemo, useState } from 'react';
import type { Word } from '../types';
import { REF_B2, REF_B2_CAT, REF_B2_SECTIONS, type RefB2Row } from '../data/refB2';
import { computeCoverage } from '../utils/vocabCoverage';

const card = 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-2xl p-4';
const bar = (p: number) => p >= 80 ? 'bg-emerald-500' : p >= 40 ? 'bg-amber-500' : 'bg-rose-500';

const toWord = (r: RefB2Row): Partial<Word> => ({ de: r[0], art: r[1], fa: r[2], pl: r[3], pos: r[4], sep: r[5], cat: REF_B2_CAT, lvl: 'B2' });
const show = (r: RefB2Row) => (r[1] ? r[1] + ' ' : '') + r[0];

export const VocabCoverage: React.FC<{ words: Word[]; onAddWords?: (ws: Partial<Word>[]) => number }> = ({ words, onAddWords }) => {
  const [onlyWeak, setOnlyWeak] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  const cov = useMemo(
    () => computeCoverage(words, REF_B2.map(r => ({ de: r[0], art: r[1], pos: r[4] })), i => REF_B2[i][6], REF_B2_SECTIONS.length),
    [words]
  );
  const missingAll = useMemo(() => cov.sections.flatMap(s => s.missing), [cov]);
  const tests = useMemo(() => {
    const m = new Map<number, number[]>();
    REF_B2_SECTIONS.forEach((s, i) => { m.set(s.test, [...(m.get(s.test) || []), i]); });
    return [...m.entries()];
  }, []);
  const emptyCount = cov.sections.filter(s => s.covered === 0).length;

  const add = (idxs: number[]) => { if (idxs.length && onAddWords) onAddWords(idxs.map(i => toWord(REF_B2[i]))); };

  return (
    <div className="space-y-3 text-right" dir="rtl">
      <div className={card + ' space-y-3'}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-extrabold text-sm">📚 پوشش واژگان «{REF_B2_CAT}»</div>
            <div className="text-[11px] text-[#5d6676] dark:text-[#a3adbd] mt-0.5 leading-5">فهرست مرجع: Werkstatt B2 (Lesen، تست ۱ تا ۱۰). مقایسه با واژه‌های کتابخانهٔ تو، فارغ از دسته‌ای که در آن ذخیره کرده‌ای.</div>
          </div>
          <div className="text-center shrink-0"><div className="text-2xl font-black text-[#1f5fbf] leading-none" dir="ltr">{cov.pct}%</div><div className="text-[10px] font-bold text-[#5d6676]" dir="ltr">{cov.covered}/{cov.total}</div></div>
        </div>
        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div className={`h-full ${bar(cov.pct)}`} style={{ width: `${cov.pct}%` }} /></div>
        <div className="text-xs leading-6">{emptyCount > 0 ? <>🕳️ <b>{emptyCount}</b> بخش کاملاً خالی است.</> : '✅ هیچ بخش خالی‌ای نمانده.'}</div>
        <button
          onClick={() => add(missingAll)}
          disabled={!onAddWords || missingAll.length === 0}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] disabled:opacity-40 text-white text-sm font-bold shadow-md"
        >
          {missingAll.length === 0 ? 'همه‌چیز در برنامه هست ✅' : `اضافه کردن واژه‌های نداشته‌ام به برنامه (${missingAll.length})`}
        </button>
        <p className="text-[11px] leading-5 text-[#5d6676] dark:text-[#a3adbd]">واژه‌ها با دستهٔ «{REF_B2_CAT}» و سطح B2 اضافه می‌شوند؛ ترجمه‌های فارسی را خودم نوشته‌ام و ممکن است جای بازبینی داشته باشند.</p>
      </div>

      <div className="flex gap-1.5">
        <button onClick={() => setOnlyWeak(false)} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${!onlyWeak ? 'bg-[#1f5fbf] text-white border-[#1f5fbf]' : 'bg-white dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a]'}`}>همهٔ بخش‌ها</button>
        <button onClick={() => setOnlyWeak(true)} className={`px-3 py-1.5 rounded-full text-xs font-bold border ${onlyWeak ? 'bg-[#1f5fbf] text-white border-[#1f5fbf]' : 'bg-white dark:bg-[#141923] border-[#dde1ea] dark:border-[#333b4a]'}`}>فقط ضعیف/خالی (زیر ۵۰٪)</button>
      </div>

      {tests.map(([test, secIdx]) => {
        const rows = secIdx.map(i => cov.sections[i]).filter(s => !onlyWeak || s.pct < 50);
        if (rows.length === 0) return null;
        const tt = secIdx.reduce((a, i) => a + cov.sections[i].total, 0);
        const tc = secIdx.reduce((a, i) => a + cov.sections[i].covered, 0);
        return (
          <div key={test} className={card + ' !p-3 space-y-2'}>
            <div className="flex items-center justify-between text-xs font-extrabold"><span>Test {test}</span><span dir="ltr" className="text-[#5d6676]">{tc}/{tt} · {tt ? Math.round((tc / tt) * 100) : 0}%</span></div>
            {rows.map(s => {
              const sec = REF_B2_SECTIONS[s.sec];
              return (
                <div key={sec.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <button onClick={() => setOpen(open === s.sec ? null : s.sec)} className="text-right font-bold leading-5 flex-1">Teil {sec.teil} · {sec.label}</button>
                    <span dir="ltr" className="shrink-0 font-bold">{s.covered}/{s.total}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div className={`h-full ${bar(s.pct)}`} style={{ width: `${s.pct}%` }} /></div>
                  <div className="flex items-center gap-2 text-[11px]">
                    {s.covered === 0 && <span className="px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-700 font-bold">خالی</span>}
                    {s.missing.length > 0 && <button onClick={() => add(s.missing)} disabled={!onAddWords} className="px-2.5 py-1 rounded-lg bg-[#1f5fbf] text-white font-bold disabled:opacity-40">افزودن {s.missing.length} واژه</button>}
                    {s.missing.length > 0 && <button onClick={() => setOpen(open === s.sec ? null : s.sec)} className="text-[#1f5fbf] font-bold">{open === s.sec ? 'بستن' : 'دیدن نداشته‌ها'}</button>}
                  </div>
                  {open === s.sec && s.missing.length > 0 && (
                    <ul className="text-[12px] leading-6 text-left pt-1" dir="ltr">
                      {s.missing.slice(0, 60).map(i => <li key={i} className="flex justify-between gap-3 border-t border-slate-200/70 dark:border-slate-700/70"><span className="font-bold">{show(REF_B2[i])}</span><span className="text-[#5d6676] dark:text-[#a3adbd] text-right" dir="rtl">{REF_B2[i][2]}</span></li>)}
                      {s.missing.length > 60 && <li className="text-center text-[#5d6676]">… و {s.missing.length - 60} واژهٔ دیگر</li>}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
};
