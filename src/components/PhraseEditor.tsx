/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * PhraseEditor.tsx — پنجرهٔ افزودن / ویرایش یک عبارت در تب Redemittel (همهٔ ۴ نوع)
 * فیلدها بر اساس نوع: همه: آلمانی + معنی + مثال + ترجمهٔ مثال + دسته؛
 * Redewendungen: ترجمهٔ تحت‌اللفظی + سطح؛ Redemittel: کاربرد (نوشتاری/گفتاری).
 */
import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { CATS, KIND_LABEL, type Phrase, type PhraseKind } from '../data/phrasebank';

export type PhraseDraft = Omit<Phrase, 'id' | 'kind'>;

interface PhraseEditorProps {
  kind: PhraseKind;
  /** اگر داده شود، حالت ویرایش است */
  initial?: Phrase;
  /** دستهٔ پیش‌فرض برای عبارت تازه */
  defaultCat?: string;
  onSave: (d: PhraseDraft) => void;
  onClose: () => void;
}

const inp = 'w-full bg-slate-50 dark:bg-[#141923] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-sm outline-none focus:border-[#1f5fbf]';
const LEVELS = ['A2', 'B1', 'B2', 'C1'];

export const PhraseEditor: React.FC<PhraseEditorProps> = ({ kind, initial, defaultCat, onSave, onClose }) => {
  const cats = CATS[kind] || [];
  const [de, setDe] = useState(initial?.de || '');
  const [fa, setFa] = useState(initial?.fa || '');
  const [ex, setEx] = useState(initial?.ex || '');
  const [exFa, setExFa] = useState(initial?.exFa || '');
  const [cat, setCat] = useState(initial?.cat || (defaultCat && defaultCat !== 'all' ? defaultCat : cats[0]?.id || ''));
  const [literal, setLiteral] = useState(initial?.literal || '');
  const [level, setLevel] = useState(initial?.level || 'B2');
  const [use, setUse] = useState<'S' | 'M' | 'SM' | ''>(initial?.use || '');
  const [err, setErr] = useState('');

  const submit = () => {
    if (!de.trim()) { setErr('متن آلمانی را بنویس.'); return; }
    if (!fa.trim()) { setErr('معنی فارسی را بنویس.'); return; }
    const d: PhraseDraft = { cat: cat || cats[0]?.id || '', de: de.trim(), fa: fa.trim() };
    if (ex.trim()) d.ex = ex.trim();
    if (exFa.trim()) d.exFa = exFa.trim();
    if (kind === 'idiom') {
      d.level = level;
      if (literal.trim()) d.literal = literal.trim();
    }
    if (kind === 'redemittel' && use) d.use = use;
    onSave(d);
  };

  return createPortal(
    <div className="fixed inset-0 z-[1002] bg-black/60 flex items-center justify-center p-3" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] p-4 space-y-3 text-right shadow-2xl" dir="rtl">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-slate-900 dark:text-slate-100">
            {initial ? '✏️ ویرایش' : '➕ افزودن'} — {KIND_LABEL[kind]}
          </h3>
          <button onClick={onClose} className="text-red-500 text-sm font-bold px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30" aria-label="بستن">✕</button>
        </div>

        <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
          آلمانی
          <input dir="ltr" value={de} onChange={e => setDe(e.target.value)} className={inp + ' mt-1 text-left font-sans'} placeholder={kind === 'idiom' ? 'مثلاً: die Daumen drücken' : 'مثلاً: Meiner *Meinung* nach ...'} />
        </label>
        {kind !== 'idiom' && (
          <p className="text-[11px] leading-5 text-[#5d6676] dark:text-[#a3adbd]">
            کلمه‌ای که در تمرین «جای خالی» پنهان شود را بین <b>*ستاره*</b> بگذار (اختیاری؛ بدون ستاره، بلندترین کلمه انتخاب می‌شود).
          </p>
        )}

        <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
          {kind === 'idiom' ? 'معنی (فارسی)' : 'فارسی'}
          <input dir="rtl" value={fa} onChange={e => setFa(e.target.value)} className={inp + ' mt-1'} />
        </label>

        {kind === 'idiom' && (
          <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
            ترجمهٔ تحت‌اللفظی (اختیاری)
            <input dir="rtl" value={literal} onChange={e => setLiteral(e.target.value)} className={inp + ' mt-1'} />
          </label>
        )}

        <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
          مثال آلمانی (اختیاری)
          <input dir="ltr" value={ex} onChange={e => setEx(e.target.value)} className={inp + ' mt-1 text-left font-sans'} />
        </label>
        <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
          ترجمهٔ مثال (اختیاری)
          <input dir="rtl" value={exFa} onChange={e => setExFa(e.target.value)} className={inp + ' mt-1'} />
        </label>

        {cats.length > 1 && (
          <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
            دسته
            <select value={cat} onChange={e => setCat(e.target.value)} className={inp + ' mt-1'}>
              {cats.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
        )}

        {kind === 'idiom' && (
          <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
            سطح
            <select value={level} onChange={e => setLevel(e.target.value)} className={inp + ' mt-1'}>
              {LEVELS.map(l => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
        )}

        {kind === 'redemittel' && (
          <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd]">
            کاربرد
            <select value={use} onChange={e => setUse(e.target.value as any)} className={inp + ' mt-1'}>
              <option value="">طبق دسته</option>
              <option value="S">✍️ نوشتاری</option>
              <option value="M">🗣️ گفتاری</option>
              <option value="SM">✍️🗣️ نوشتاری و گفتاری</option>
            </select>
          </label>
        )}

        {err && <div className="text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2">{err}</div>}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button onClick={onClose} className="h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-bold">انصراف</button>
          <button onClick={submit} className="h-11 rounded-xl bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white text-sm font-bold shadow-xs">{initial ? '💾 ذخیره' : '✚ افزودن'}</button>
        </div>
      </div>
    </div>,
    document.body
  );
};
