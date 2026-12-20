/**
 * جدول شش‌شخصهٔ Präteritum و Perfekt (پروفایل واژه و جستجوی صرف فعل).
 * فلش‌کارت‌ها همان سوم‌شخص را با PratText/PerfektText نشان می‌دهند و اینجا دست نمی‌خورند.
 * رنگ‌ها هم‌قاعدهٔ Präsens: پایانهٔ منظم شخصی آبی، تغییر ریشه قرمز (PratText/markForm)؛
 * Hilfsverb: haben نارنجی / sein آبی‌آسمانی (مثل PerfektText) با پایانهٔ منظمِ haben به رنگ آبی.
 */
import React, { useState } from 'react';
import { markForm } from '../utils/irrDiff';
import { stripHeadAnnotation } from '../utils/conjugation';
import { P6 } from '../data/seed';
import { pratSix, perfektSix, type PratPerson } from '../utils/pastForms';
import { pratParts } from './PratText';

const ENDING_CLS = 'text-blue-700 dark:text-blue-400 font-extrabold';
const CHANGED_CLS = 'text-red-600 dark:text-red-400 font-black underline decoration-red-500/60 decoration-2 underline-offset-4';
const AUX_SEIN_CLS = 'text-sky-600 dark:text-sky-400 font-black underline decoration-sky-500/70 decoration-2 underline-offset-4';
const AUX_HABEN_CLS = 'text-amber-600 dark:text-amber-400 font-black';
const HABEN_ENDINGS = ['e', 'st', 't', 'en', 't', 'en'];

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex justify-between gap-2 border-b border-dashed border-slate-100 dark:border-slate-800 pb-0.5" dir="ltr">
    <span className="text-slate-400 text-2xs flex-shrink-0">{label}</span>
    <span className="min-w-0 text-right font-semibold font-sans whitespace-pre-wrap">{children}</span>
  </div>
);

/**
 * فهرست ۶ شخص. روی دسکتاپ (sm به بالا) همیشه همه دیده می‌شوند؛ روی موبایل فقط سوم‌شخص (er/sie/es)
 * و با زدن فلش پایین همهٔ ۶ شخص باز می‌شود — تا کارت‌ها شلوغ نشوند.
 */
export const Collapsible6: React.FC<{ children: React.ReactNode[] }> = ({ children }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="text-xs">
      <div className="space-y-1">
        {children.map((c, i) => (
          <div key={i} className={i === 2 || open ? '' : 'hidden sm:block'}>{c}</div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="sm:hidden mt-1.5 w-full flex items-center justify-center gap-1 py-1 rounded-lg text-2xs font-bold text-muted bg-slate-100 dark:bg-slate-800 active:scale-[0.98]"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`transition-transform ${open ? 'rotate-180' : ''}`}><path d="M6 9l6 6 6-6" /></svg>
        {open ? 'جمع کردن' : 'همهٔ ۶ شخص'}
      </button>
    </div>
  );
};

/** ۶ شخص بدون رنگ تغییر ریشه؛ فقط پایانهٔ منظم آبی (Konjunktiv I) */
export const EndingSix: React.FC<{ persons: PratPerson[] }> = ({ persons }) => (
  <Collapsible6>
    {persons.map((p, i) => (
      <Row key={i} label={P6[i]}>
        <span className="text-slate-900 dark:text-slate-100">{p.core}</span>
        {p.ending && <span className={ENDING_CLS}>{p.ending}</span>}
        {p.rest && <span className="text-slate-600 dark:text-slate-300 font-normal">{p.rest}</span>}
      </Row>
    ))}
  </Collapsible6>
);

/** Präteritum برای ۶ شخص؛ اگر از شکل ذخیره‌شده ساخته نشد null */
export const PratSix: React.FC<{ inf: string; prat: string; sep?: string }> = ({ inf, prat, sep }) => {
  const six = pratSix(prat);
  if (!six) return null;
  const segs = pratParts(inf, prat, sep);
  if (six[0].rest && segs.length > 1 && segs[segs.length - 1].text.startsWith(' ')) segs.pop(); // «ذره/ضمیر» جداگانه می‌آید
  return (
    <Collapsible6>
      {six.map((p, i) => (
        <Row key={i} label={P6[i]}>
          {segs.map((s, k) => <span key={k} className={s.changed ? CHANGED_CLS : 'text-slate-900 dark:text-slate-100'}>{s.text}</span>)}
          {p.ending && <span className={ENDING_CLS}>{p.ending}</span>}
          {p.rest && <span className="text-slate-600 dark:text-slate-300 font-normal">{p.rest}</span>}
        </Row>
      ))}
    </Collapsible6>
  );
};

const guessSep = (inf: string, pp: string): string | undefined => {
  for (let n = 2; n <= 6; n++) {
    const p = inf.slice(0, n);
    if (inf.length > n + 2 && pp.startsWith(p + 'ge')) return p;
  }
  return undefined;
};

/** Perfekt برای ۶ شخص؛ اگر perf Hilfsverb ندارد یا نامعتبر است null */
export const PerfektSix: React.FC<{ inf: string; perf: string; sep?: string }> = ({ inf, perf, sep }) => {
  const six = perfektSix(perf);
  if (!six) return null;
  let base = '';
  try { base = stripHeadAnnotation(inf || '') || inf || ''; } catch { base = inf || ''; }
  base = base.trim().toLowerCase().replace(/^sich\s+/, '');
  base = base.split(/\s+/).filter(Boolean).pop() || base;

  const ppNodes = (pp: string): React.ReactNode => {
    const toks = pp.split(' ');
    const last = toks[toks.length - 1];
    let segs: { text: string; changed: boolean }[];
    try { segs = markForm(last, { inf: base, kind: 'pp', sep: sep || guessSep(base, last) }); } catch { segs = [{ text: last, changed: false }]; }
    return (
      <>
        {toks.slice(0, -1).join(' ')}{toks.length > 1 ? ' ' : ''}
        {segs.map((s, k) => <span key={k} className={s.changed ? CHANGED_CLS : ''}>{s.text}</span>)}
      </>
    );
  };

  return (
    <Collapsible6>
      {six.map((p, i) => (
        <Row key={i} label={P6[i]}>
          {p.aux.map((a, k) => (
            <React.Fragment key={k}>
              {k > 0 && <span>/</span>}
              {a.aux === 'sein'
                ? <span className={AUX_SEIN_CLS}>{a.word}</span>
                : <span className={AUX_HABEN_CLS}>{a.word.slice(0, a.word.length - HABEN_ENDINGS[i].length)}<span className={ENDING_CLS}>{HABEN_ENDINGS[i]}</span></span>}
            </React.Fragment>
          ))}
          {p.refl && <span className="text-slate-600 dark:text-slate-300 font-normal">{' ' + p.refl}</span>}
          {' '}{ppNodes(p.pp)}
        </Row>
      ))}
    </Collapsible6>
  );
};
