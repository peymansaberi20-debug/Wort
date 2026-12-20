/** جدول صرف فعل (مشترک بین پروفایل واژه و جستجوی تمرین «صرف فعل») */
import React, { useEffect, useState } from 'react';
import type { Word } from '../types';
import { P6 } from '../data/seed';
import { splitConj } from '../utils/conjugation';
import { ConjugatedForm, ConjLegendButton } from './ConjugatedForm';
import { PratText } from './PratText';
import { PerfektText } from './PerfektText';
import { PratSix, PerfektSix, EndingSix } from './PastTables';
import { pratSix, perfektSix, konj2Six, konj1Six, partizip1, zuInfinitiv, compoundTenses, withReflexive } from '../utils/pastForms';
import { wiktEntry, ensurePerfAux, perfHasAux, wiktConjFor, type WiktEntry } from '../utils/wiktionary';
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

  // مدخل ویکی‌واژه برای فرم‌های بیشتر (Konjunktiv II، Imperativ…) — فقط نمایش، ذخیره نمی‌شود
  const [wk, setWk] = useState<WiktEntry | null>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    setWk(null);
    if (!(isVerbPos(word.pos) || word.conj || word.prat || word.perf)) return;
    let alive = true;
    wiktEntry(word.de, { kind: 'verb' })
      .then(e => { if (alive && e && e.kind === 'verb') setWk(e); })
      .catch(() => null);
    return () => { alive = false; };
  }, [word.de, word.pos]);

  if (!word.conj && !wiktConj && !word.prat && !word.perf && !word.imperativDu && !word.imperativIhr && !word.imperativSie) return null;
  // Shared splitter: accepts "a|b|c|d|e|f" and also comma-separated data
  const presForms = word.conj ? splitConj(word.conj) : wiktConj ? splitConj(wiktConj) : [];

    const reflexive = /^sich\s/i.test((word.de || '').trim());
    const sepShown = word.sep || wk?.sep || '';
    const infMain = (word.de || '').trim().replace(/^sich\s+/i, '');

    // Imperativ: ذخیره‌شده، وگرنه از ویکی‌واژه (فعل بازتابی حدس زده نمی‌شود)
    const wImp = !reflexive && !word.imperativDu && !word.imperativIhr && !word.imperativSie && wk ? wk : null;
    const impDu = word.imperativDu || wImp?.impDu || '';
    const impIhr = word.imperativIhr || wImp?.impIhr || '';
    const impSie = word.imperativSie || (wImp && (wImp.impDu || wImp.impIhr)
      ? (sepShown && infMain.startsWith(sepShown) ? `${infMain.slice(sepShown.length)} Sie ${sepShown}` : `${infMain} Sie`)
      : '');

    // فرم‌های بیشتر
    const wirCore = (presForms[3] || '').trim().split(/\s+/)[0] || '';
    const ichCore = (presForms[0] || '').trim().split(/\s+/)[0] || '';
    const konj2 = wk?.konj2 || '';
    const tailTok = [...(reflexive ? ['sich'] : []), ...(sepShown ? [sepShown] : [])];
    const konj1 = wirCore ? konj1Six(ichCore, wirCore, tailTok) : null;
    const tenses = perfShown ? compoundTenses(perfShown, word.de) : null;
    const pp = perfektSix(perfShown || '')?.[2]?.pp || '';
    const otherForms: [string, string][] = [];
    const p1 = partizip1(word.de); if (p1) otherForms.push(['Partizip I', reflexive ? `sich ${p1}` : p1]);
    if (pp) otherForms.push(['Partizip II', pp]);
    const zu = zuInfinitiv(word.de, sepShown); if (zu) otherForms.push(['zu-Infinitiv', zu]);
    if (tenses) { otherForms.push(['Plusquamperf.', tenses.plusq], ['Futur I', tenses.fut1], ['Futur II', tenses.fut2]); }
    const hasMore = !!(konj2 || konj1 || otherForms.length > 0);

    return (
      <div className="bg-slate-50 dark:bg-sunken border border-line rounded-2xl p-4 my-3 text-right">
        <h4 className="font-bold text-sm text-muted mb-3 flex flex-wrap items-center justify-between gap-y-1">
          <span>جدول صرف فعل</span>
          <span className="text-xs font-normal inline-flex items-center gap-1.5">
            {word.sep ? `جداشدنی (${word.sep})` : 'فعل استاندارد'}
            <ConjLegendButton />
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
            </div>
          )}

          {word.prat && (
            <div className="bg-card border border-line rounded-xl p-3">
              <div className="font-bold text-xs text-amber-600 dark:text-amber-400 border-b pb-1 mb-2 flex justify-between">
                <span>Präteritum</span>
                <span className="text-muted">گذشته ساده</span>
              </div>
              {pratSix(word.prat) ? (
                <PratSix inf={word.de} prat={word.prat} sep={word.sep} />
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

          {(impDu || impIhr || impSie) && (
            <div className="bg-card border border-line rounded-xl p-3">
              <div className="font-bold text-xs text-primary-600 dark:text-primary-400 border-b pb-1 mb-2 flex justify-between">
                <span>Imperativ</span><span className="text-muted">{!word.imperativDu && !word.imperativIhr && !word.imperativSie ? 'وجه امری · از ویکی‌واژه' : 'وجه امری'}</span>
              </div>
              <div className="space-y-2 text-xs" dir="ltr">
                {impDu && <div className="flex justify-between gap-3"><span className="text-slate-500">du</span><strong>{impDu}</strong></div>}
                {impIhr && <div className="flex justify-between gap-3"><span className="text-slate-500">ihr</span><strong>{impIhr}</strong></div>}
                {impSie && <div className="flex justify-between gap-3"><span className="text-slate-500">Sie</span><strong>{impSie}</strong></div>}
              </div>
            </div>
          )}
        </div>

        {/* فرم‌های بیشتر: پیش‌فرض بسته تا صفحه (به‌ویژه موبایل) شلوغ نشود */}
        {hasMore && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setMore(m => !m)}
              aria-expanded={more}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-card border border-line text-xs font-bold text-muted active:scale-[0.99]"
            >
              <span>فرم‌های بیشتر <span className="font-normal text-2xs">· Konjunktiv، Partizip، zu-Infinitiv، Futur…</span></span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`flex-shrink-0 transition-transform ${more ? 'rotate-180' : ''}`}><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {more && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                {konj2 && (
                  <div className="bg-card border border-line rounded-xl p-3">
                    <div className="font-bold text-xs text-violet-600 dark:text-violet-400 border-b pb-1 mb-2 flex justify-between">
                      <span>Konjunktiv II</span><span className="text-muted">وجه شرطی/آرزو</span>
                    </div>
                    <PratSix inf={word.de} prat={reflexive ? withReflexive(konj2) : konj2} sep={sepShown} />
                  </div>
                )}
                {konj1 && (
                  <div className="bg-card border border-line rounded-xl p-3">
                    <div className="font-bold text-xs text-violet-600 dark:text-violet-400 border-b pb-1 mb-2 flex justify-between">
                      <span>Konjunktiv I</span><span className="text-muted">نقل‌قول غیرمستقیم</span>
                    </div>
                    <EndingSix persons={konj1} />
                  </div>
                )}
                {otherForms.length > 0 && (
                  <div className="bg-card border border-line rounded-xl p-3">
                    <div className="font-bold text-xs text-slate-600 dark:text-slate-300 border-b pb-1 mb-2 flex justify-between">
                      <span>Weitere Formen</span><span className="text-muted">سایر</span>
                    </div>
                    <div className="space-y-1 text-xs">
                      {otherForms.map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-2 border-b border-dashed border-slate-100 dark:border-slate-800 pb-0.5" dir="ltr">
                          <span className="text-slate-400 text-2xs flex-shrink-0">{k}</span>
                          <span className="min-w-0 text-right font-semibold font-sans">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
};
