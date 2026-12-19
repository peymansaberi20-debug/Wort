/**
 * SynAntFilters.tsx — بلوک فیلترهای مشترکِ تب «تمرین» و تب «لیست» در تمرین مترادف و متضاد.
 * هر دو تب دقیقاً همین ترتیب را دارند: منبع (بانک داخلی / واژه‌های من) ← دسته ← سطح ← نوع.
 * بعد از این بلوک، هر تب فقط بخش مخصوص خودش را می‌آورد (تمرین: قالب و تعداد و شروع؛ لیست: جستجو و چاپ).
 */
import React, { useMemo } from 'react';
import type { Word } from '../types';
import { CategoryMultiSelect } from './CategoryMultiSelect';
import { LevelChips } from './LevelChips';
import { splitList } from '../utils/synAnt';
import { chip } from './ui';

export type Kinds = 'both' | 'syn' | 'ant';
const NONE = '';
const toFa = (n: number) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d]);

/** دسته‌های دارای واژهٔ مترادف/متضاددار — مستقل از «دسته‌های فعال» تنظیمات */
export const useSynAntCats = (words: Word[]): [string, number][] =>
  useMemo(() => {
    const m = new Map<string, number>();
    words.forEach(w => { if (splitList(w.syn).length || splitList(w.ant).length) m.set(w.cat || NONE, (m.get(w.cat || NONE) || 0) + 1); });
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], 'fa'));
  }, [words]);

interface Props {
  words: Word[];
  src: { bank: boolean; words: boolean };
  onSrc: (v: { bank: boolean; words: boolean }) => void;
  /** تمرین اختصاصی روی واژه‌های انتخاب‌شده: بانک داخلی و سطح ندارد */
  focus?: boolean;
  counts?: { bank: number; words: number };
  /** «سؤال» در تمرین، «سطر» در لیست */
  unit: string;
  cats: Set<string>;
  onCats: (v: Set<string>) => void;
  level: string;
  onLevel: (v: string) => void;
  kinds: Kinds;
  onKinds: (v: Kinds) => void;
}

export const SynAntFilters: React.FC<Props> = ({ words, src, onSrc, focus, counts, unit, cats, onCats, level, onLevel, kinds, onKinds }) => {
  const catCounts = useSynAntCats(words);
  return (
    <>
      <div className="space-y-1.5">
        <div className="text-2xs font-bold text-muted">منبع</div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={src.words} onChange={e => onSrc({ ...src, words: e.target.checked })} /> <span>📚 واژه‌های من (فیلد مترادف/متضاد)</span>{counts && <span className="mr-auto text-2xs text-muted">{toFa(counts.words)} {unit}</span>}</label>
        {!focus && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={src.bank} onChange={e => onSrc({ ...src, bank: e.target.checked })} /> <span>🏦 بانک داخلی A1→C1</span>{counts && <span className="mr-auto text-2xs text-muted">{toFa(counts.bank)} {unit}</span>}</label>}
      </div>

      {src.words && catCounts.length > 0 && (
        <div className="space-y-1.5">
          <CategoryMultiSelect
            unit="واژه"
            total={catCounts.reduce((t, c) => t + c[1], 0)}
            options={catCounts.map(([c, n]) => ({ value: c, label: c || 'بدون دسته', count: n }))}
            selected={cats}
            onChange={onCats}
          />
          <div className="text-2xs text-muted pt-1">فیلتر دسته فقط روی «واژه‌های من» اثر دارد.</div>
        </div>
      )}
      {src.words && catCounts.length === 0 && !focus && <div className="text-2xs leading-5 text-muted">هنوز واژه‌ای با فیلد مترادف/متضاد نداری؛ بانک داخلی کار را راه می‌اندازد.</div>}

      {!focus && <LevelChips value={level} onChange={onLevel} />}

      <div className="space-y-1.5"><div className="text-2xs font-bold text-muted">نوع</div>
        <div className="flex gap-1.5 flex-wrap">{([['both', '🔀 هر دو'], ['syn', '🟰 مترادف'], ['ant', '↔️ متضاد']] as [Kinds, string][]).map(([k, l]) => <button key={k} onClick={() => onKinds(k)} className={chip(kinds === k)}>{l}</button>)}</div></div>
    </>
  );
};
