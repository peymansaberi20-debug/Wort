/**
 * چک ثانویهٔ Rektion (حرف اضافه + حالت) با de.wiktionary — فقط تأیید/هشدار؛ هرگز بی‌اجازه چیزی را عوض نمی‌کند.
 * منبع اصلی همان داده‌های برنامه (دیتاست فعل+حرف اضافه، «ساختار:» در notes از مدل) می‌ماند.
 *  • ✓ همخوان   → یک خط کوچک سبز
 *  • ⚠ متفاوت   → هر دو را نشان می‌دهد؛ تصمیم با کاربر
 *  • ذخیره‌نشده → پیشنهاد ویکی‌واژه
 *  • ویکی‌واژه ساکت (الگوی صریح نداشت) → چیزی نمایش داده نمی‌شود
 */
import React, { useEffect, useState } from 'react';
import type { Word } from '../types';
import { compareRektion, wiktEntry, type RektStatus, type WiktRekt } from '../utils/wiktionary';
import { verbPrepOf, type VP } from '../data/verbPrep';
import { isVerbPos } from '../utils/storage';

const CASE_NAME: Record<string, string> = { A: 'Akk', D: 'Dat', G: 'Gen' };
const fmt = (r: WiktRekt) => `${r.prep} + ${CASE_NAME[r.kase]}`;

/** خط «ساختار:» را در notes جایگزین/اضافه می‌کند (همان قالبی که prepCaseFromNotes می‌خواند) */
const withStructure = (notes: string, word: Word, r: WiktRekt): string => {
  const refl = /^sich\s/i.test((word.de || '').trim());
  const base = (word.de || '').replace(/^sich\s+/i, '').replace(/\s*\+.*$/, '').trim().split(/\s+/)[0];
  const line = `ساختار: ${refl ? 'sich ' : ''}${base} ${fmt(r)}`;
  const lines = String(notes || '').split(/\r?\n/);
  const idx = lines.findIndex(l => l.trim().startsWith('ساختار') || /^(struktur|rektion)\b/i.test(l.trim()));
  if (idx >= 0) lines[idx] = line; else lines.unshift(line);
  return lines.join('\n').trim();
};

export const WiktRektionCheck: React.FC<{
  word: Word;
  /** Rektion فعلیِ نمایش‌داده‌شده در برنامه (headVPFor) */
  current: VP | null;
  onPatchWord?: (word: Word, patch: Partial<Word>) => void;
}> = ({ word, current, onPatchWord }) => {
  const [res, setRes] = useState<RektStatus>({ status: 'silent' });
  useEffect(() => {
    setRes({ status: 'silent' });
    if (!isVerbPos(word.pos)) return;
    let alive = true;
    wiktEntry(word.de, { kind: 'verb' })
      .then(e => { if (alive && e && e.kind === 'verb') setRes(compareRektion(current, e.rekt)); })
      .catch(() => null);
    return () => { alive = false; };
  }, [word.de, word.pos, current?.prep, current?.kase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (res.status === 'silent') return null;
  if (res.status === 'confirmed') {
    return <div className="text-2xs text-emerald-700 dark:text-emerald-400 px-1 my-1" dir="rtl">✓ حرف اضافه و حالت با ویکی‌واژه همخوان است</div>;
  }

  // دیتاستِ ثابت برنامه منبع این فعل است؛ دکمهٔ جایگزینی از notes اثری روی نمایش نمی‌گذارد، پس فقط اطلاع می‌دهیم
  const fromDataset = !!verbPrepOf(word.de) && !/ساختار/.test(word.notes || '');
  const canApply = !!onPatchWord && !fromDataset;
  const isDiff = res.status === 'differs';

  return (
    <div className={`rounded-2xl border p-3 my-2 text-right space-y-2 ${isDiff ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60' : 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-900/60'}`} dir="rtl">
      <p className={`text-xs font-bold leading-6 ${isDiff ? 'text-amber-800 dark:text-amber-200' : 'text-sky-800 dark:text-sky-200'}`}>
        {isDiff ? '⚠ حرف اضافه/حالت با ویکی‌واژه فرق دارد' : 'ویکی‌واژه برای این فعل حرف اضافه/حالت دارد'}
      </p>
      <div className="text-xs leading-6" dir="ltr">
        {current && (current.prep || current.kase) && <div className="text-slate-700 dark:text-slate-300">برنامه: <b>{[current.prep, current.kase && `+ ${current.kase}`].filter(Boolean).join(' ')}</b></div>}
        <div className="text-slate-700 dark:text-slate-300">ویکی‌واژه: <b>{res.cands.map(fmt).join(' · ')}</b></div>
      </div>
      <p className="text-2xs text-muted leading-5">ویکی‌واژه برای Rektion فیلد ساختاریافته ندارد و متنش را کاربران می‌نویسند؛ قبل از تغییر، با کتاب درسی/Duden هم بسنجید.</p>
      {canApply && (
        <div className="flex flex-wrap gap-2">
          {res.cands.map(c => (
            <button key={fmt(c)} type="button" onClick={() => onPatchWord!(word, { notes: withStructure(word.notes || '', word, c) })} className="px-3 py-1.5 rounded-xl text-xs font-bold bg-primary text-white" dir="ltr">
              استفاده از «{fmt(c)}»
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
