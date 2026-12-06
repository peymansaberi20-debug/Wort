import React from 'react';
import { markForm } from '../utils/irrDiff';
import { stripHeadAnnotation } from '../utils/conjugation';

const PRON = new Set(['ich', 'du', 'er', 'sie', 'es', 'wir', 'ihr', 'er/sie/es', 'sie/er/es']);

/** Präteritum: same rule as the irregular-verbs exercise (irrDiff.markForm) — only changed letters are red. */
export const pratParts = (inf: string, prat: string, sep?: string): { text: string; changed: boolean }[] => {
  const raw = (prat || '').trim();
  if (!raw) return [];
  const toks = raw.split(/\s+/);
  while (toks.length > 1 && PRON.has(toks[0].toLowerCase())) toks.shift();
  const form = toks.join(' ');
  let base = '';
  try { base = stripHeadAnnotation(inf || '') || inf || ''; } catch { base = inf || ''; }
  base = base.trim().toLowerCase().replace(/^sich\s+/, '');
  base = base.split(/\s+/).filter(Boolean).pop() || base;
  try {
    const segs = markForm(form, { inf: base, kind: 'prt', sep });
    return segs.length ? segs : [{ text: form, changed: false }];
  } catch {
    return [{ text: form, changed: false }];
  }
};

/** Same red style as MarkedForm in IrregularVerbsTrainer */
const CHANGED_CLS = 'text-red-600 dark:text-red-400 font-black underline decoration-red-500/60 decoration-2 underline-offset-4';

export const PratText: React.FC<{ inf: string; prat: string; sep?: string }> = ({ inf, prat, sep }) => (
  <span dir="ltr" className="font-sans">
    {pratParts(inf, prat, sep).map((p, i) => p.changed
      ? <span key={i} className={CHANGED_CLS}>{p.text}</span>
      : <span key={i}>{p.text}</span>)}
  </span>
);