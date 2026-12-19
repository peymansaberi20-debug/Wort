import React from 'react';
import { markForm } from '../utils/irrDiff';
import { stripHeadAnnotation } from '../utils/conjugation';

const CHANGED_CLS = 'text-red-600 dark:text-red-400 font-black underline decoration-red-500/60 decoration-2 underline-offset-4';
const AUX_SEIN_CLS = 'text-sky-600 dark:text-sky-400 font-black underline decoration-sky-500/70 decoration-2 underline-offset-4';
const AUX_HABEN_CLS = 'text-amber-600 dark:text-amber-400 font-black underline decoration-amber-500/70 decoration-2 underline-offset-4';

const SEIN = new Set(['ist', 'sind', 'bin', 'bist', 'seid']);
const HABEN = new Set(['hat', 'haben', 'habe', 'hast', 'habt']);

/** جداشدنی بودن را از خود شکل حدس می‌زند: angekommen ↔ ankommen → «an» */
const guessSep = (inf: string, pp: string): string | undefined => {
  for (let n = 2; n <= 6; n++) {
    const p = inf.slice(0, n);
    if (inf.length > n + 2 && pp.startsWith(p + 'ge')) return p;
  }
  return undefined;
};

/** Perfekt مثل تمرین افعال بی‌قاعده: ist آبی، hat نارنجی، بخش تغییرکردهٔ Partizip II قرمز */
export const PerfektText: React.FC<{ inf: string; perf: string; sep?: string }> = ({ inf, perf, sep }) => {
  const toks = (perf || '').trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return null;

  let base = '';
  try { base = stripHeadAnnotation(inf || '') || inf || ''; } catch { base = inf || ''; }
  base = base.trim().toLowerCase().replace(/^sich\s+/, '');
  base = base.split(/\s+/).filter(Boolean).pop() || base;

  const auxCls = (t: string): string | null => {
    const l = t.toLowerCase();
    return SEIN.has(l) ? AUX_SEIN_CLS : HABEN.has(l) ? AUX_HABEN_CLS : null;
  };

  return (
    <span dir="ltr" className="font-sans inline-flex flex-wrap items-baseline gap-x-1.5">
      {toks.map((t, i) => {
        const cls = i === 0 ? auxCls(t) : null;
        if (cls) return <span key={i} className={cls}>{t}</span>;
        // دو Hilfsverb (ویکی‌واژه): «hat/ist gestanden» — هر کدام با رنگ خودش
        if (i === 0 && toks.length > 1 && t.includes('/')) {
          const parts = t.split('/');
          if (parts.every(x => auxCls(x))) {
            return (
              <span key={i}>
                {parts.map((x, k) => (
                  <React.Fragment key={k}>{k > 0 && <span>/</span>}<span className={auxCls(x) as string}>{x}</span></React.Fragment>
                ))}
              </span>
            );
          }
        }
        if (i !== toks.length - 1 || i === 0) return <span key={i}>{t}</span>;
        let segs: { text: string; changed: boolean }[];
        try {
          segs = markForm(t, { inf: base, kind: 'pp', sep: sep || guessSep(base, t) });
        } catch {
          segs = [{ text: t, changed: false }];
        }
        return (
          <span key={i}>
            {segs.map((s, k) => s.changed ? <span key={k} className={CHANGED_CLS}>{s.text}</span> : <span key={k}>{s.text}</span>)}
          </span>
        );
      })}
    </span>
  );
};