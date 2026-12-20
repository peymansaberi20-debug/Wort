/** جدول صرف فعل (مشترک بین پروفایل واژه و جستجوی تمرین «صرف فعل») */
import React, { useEffect, useState } from 'react';
import type { Word } from '../types';
import { P6 } from '../data/seed';
import { splitConj } from '../utils/conjugation';
import { ConjugatedForm, ConjugationLegend } from './ConjugatedForm';
import { PratText } from './PratText';
import { PerfektText } from './PerfektText';
import { PratSix, PerfektSix } from './PastTables';
import { pratSix, perfektSix } from '../utils/pastForms';
import { wiktEntry, ensurePerfAux, perfHasAux, wiktConjFor } from '../utils/wiktionary';
import { isVerbPos } from '../utils/storage';

export const VerbTable: React.FC<{ word: Word }> = ({ word }) => {
  // Perfekt بدون Hilfsverb (واژه‌های قدیمی/خروجی ناقص مدل): Hilfsverb از de.wiktionary گرفته و فقط نمایش داده می‌شود
  const [wiktPerf, setWiktPerf] = useState('');
  useEffect(() => {
    setWiktPerf('');
    if (!word.perf || perfHasAux(word.perf)) return;
    let alive = true;
    const reflexive = /^sich\s/i.test((word.de || '').trim());
    wiktEntry(word.de, { kind: 'verb' })
      .then(e => {
        if (!alive || !e) return;
        const fixed = ensurePerfAux(word.perf, e, reflexive);
        if (fixed && fixed !== word.perf) setWiktPerf(fixed);
      })
      .catch(() => null);
    return () => { alive = false; };
  }, [word.de, word.perf]);
  const perfShown = wiktPerf || word.perf;

  // Präsens خالی (واژهٔ تکمیل‌نشده): از de.wiktionary خوانده و فقط نمایش داده می‌شود (ذخیره نمی‌شود) — با همان رنگ‌بندی آبی/قرمز
  const [wiktConj, setWiktConj] = useState('');
  useEffect(() => {
    setWiktConj('');
    if (word.conj || !(isVerbPos(word.pos) || word.prat || word.perf)) return;
    let alive = true;
    wiktEntry(word.de, { kind: 'verb' })
      .then(e => {
        if (!alive || !e) return;
        const c = wiktConjFor(e, word.de, word.sep || '', !word.sep);
        if (c) setWiktConj(c);
      })
      .catch(() => null);
    return () => { alive = false; };
  }, [word.de, word.conj, word.sep, word.pos]);

  if (!word.conj && !wiktConj && !word.prat && !word.perf && !word.imperativDu && !word.imperativIhr && !word.imperativSie) return null;
  // Shared splitter: accepts "a|b|c|d|e|f" and also comma-separated data
  const presForms = word.conj ? splitConj(word.conj) : wiktConj ? splitConj(wiktConj) : [];

    return (
      <div className="bg-slate-50 dark:bg-sunken border border-line rounded-2xl p-4 my-3 text-right">
        <h4 className="font-bold text-sm text-muted mb-3 flex items-center justify-between">
          <span>جدول صرف فعل</span>
          <span className="text-xs font-normal">
            {word.sep ? `جداشدنی (${word.sep})` : 'فعل استاندارد'}
          </span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {presForms.length > 0 && (
            <div className="bg-card border border-line rounded-xl p-3">
              <div className="font-bold text-xs text-primary border-b pb-1 mb-2 flex justify-between">
                <span>Präsens</span>
                <span className="text-muted">{!word.conj && wiktConj ? 'زمان حال · از ویکی‌واژه' : 'زمان حال'}</span>
              </div>
              <div className="space-y-1 text-xs">
                {presForms.map((f, i) => (
                  <div key={i} className="flex justify-between gap-2 border-b border-dashed border-slate-100 dark:border-slate-800 pb-0.5" dir="ltr">
                    <span className="text-slate-400 text-2xs flex-shrink-0">{P6[i]}</span>
                    <span className="min-w-0 text-right">
                      <ConjugatedForm verb={word.de} form={f} pronounIndex={i} sep={word.sep} />
                    </span>
                  </div>
                ))}
              </div>
              <ConjugationLegend />
            </div>
          )}

          {word.prat && (
            <div className="bg-card border border-line rounded-xl p-3">
              <div className="font-bold text-xs text-amber-600 dark:text-amber-400 border-b pb-1 mb-2 flex justify-between">
                <span>Präteritum</span>
                <span className="text-muted">گذشته ساده</span>
              </div>
              {pratSix(word.prat) ? (
                <>
                  <PratSix inf={word.de} prat={word.prat} sep={word.sep} />
                  <ConjugationLegend />
                </>
              ) : (
              <div className="text-xs space-y-1" dir="ltr">
                <div className="text-slate-500 text-2xs">3. Person (er/sie/es):</div>
                {/* فاز ۴ #۵: فونت خنثی تا قرمزیِ بخش تغییرکرده دیده شود */}
                <div className="font-bold text-sm text-slate-800 dark:text-slate-200"><PratText inf={word.de} prat={word.prat} /></div>
              </div>
              )}
            </div>
          )}

          {perfShown && (
            <div className="bg-card border border-line rounded-xl p-3">
              <div className="font-bold text-xs text-emerald-600 dark:text-emerald-400 border-b pb-1 mb-2 flex justify-between">
                <span>Perfekt</span>
                <span className="text-muted">گذشته نقلی</span>
              </div>
              {perfektSix(perfShown) ? (
                <PerfektSix inf={word.de} perf={perfShown} sep={word.sep} />
              ) : (
              <div className="text-xs space-y-1" dir="ltr">
                <div className="text-slate-500 text-2xs">Hilfsverb + Partizip II:</div>
                <div className="font-bold text-sm text-slate-800 dark:text-slate-200"><PerfektText inf={word.de} perf={perfShown} sep={word.sep} /></div>
              </div>
              )}
            </div>
          )}

          {(word.imperativDu || word.imperativIhr || word.imperativSie) && (
            <div className="bg-card border border-line rounded-xl p-3">
              <div className="font-bold text-xs text-primary-600 dark:text-primary-400 border-b pb-1 mb-2 flex justify-between">
                <span>Imperativ</span><span className="text-muted">وجه امری</span>
              </div>
              <div className="space-y-2 text-xs" dir="ltr">
                {word.imperativDu && <div className="flex justify-between gap-3"><span className="text-slate-500">du</span><strong>{word.imperativDu}</strong></div>}
                {word.imperativIhr && <div className="flex justify-between gap-3"><span className="text-slate-500">ihr</span><strong>{word.imperativIhr}</strong></div>}
                {word.imperativSie && <div className="flex justify-between gap-3"><span className="text-slate-500">Sie</span><strong>{word.imperativSie}</strong></div>}
              </div>
            </div>
          )}
        </div>
      </div>
    );
};
