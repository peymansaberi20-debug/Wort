import { useSyncExternalStore } from 'react';
import type { Word } from '../types';
import { normToken } from './shadowScore';

/** فرم‌های شناخته‌شدهٔ واژه‌های کتابخانه (ریشه، صرف، جمع، …) برای تشخیص «واژهٔ جدید» */
export function buildKnown(words: Word[]): { known: Set<string>; hard: Set<string> } {
  const known = new Set<string>();
  const hard = new Set<string>();
  const add = (form: string | undefined, isHard: boolean) => {
    if (!form) return;
    form.split(/[|,/;]/).forEach(p => {
      const t = normToken(p.replace(/\[[^\]]*\]|\([^)]*\)|\*/g, ' ').trim().split(/\s+/).pop() || '');
      if (t.length >= 2) { known.add(t); if (isHard) hard.add(t); }
    });
  };
  for (const w of words) {
    const isHard = (w.bad || 0) > 3;
    add(w.de, isHard); add(w.pl, isHard); add(w.prat, isHard); add(w.perf, isHard);
    add(w.conj, isHard); add(w.komparativ, isHard); add(w.superlativ, isHard);
    add(w.imperativDu, isHard); add(w.imperativIhr, isHard); add(w.imperativSie, isHard);
  }
  return { known, hard };
}

let known = new Set<string>();
let vocab: Word[] = [];
export const vocabList = () => vocab;
const subs = new Set<() => void>();
export const setKnownWords = (words: Word[]) => { vocab = words; known = buildKnown(words).known; subs.forEach(f => f()); };
export const useKnownWords = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => known);
