/**
 * FamilyPicker.tsx — انتخاب دستی خانوادهٔ یک واژه (انتقال/افزودن)
 */
import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Word } from '../types';
import { buildWordFamilies } from '../utils/wordFamily';

export const pinToFamily = (id: string, root: string) =>
  window.dispatchEvent(new CustomEvent('wb-pin-family', { detail: { id, root } }));

const Sheet: React.FC<{
  title: React.ReactNode;
  query: string;
  onQuery: (v: string) => void;
  placeholder: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, query, onQuery, placeholder, onClose, children }) =>
  createPortal(
    <div className="fixed inset-0 z-[1200] bg-black/60 flex items-start justify-center p-4 pt-12" onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" dir="rtl" className="bg-card rounded-2xl p-4 w-full max-w-sm max-h-[75vh] flex flex-col gap-3 shadow-lg text-right">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-7">{title}</h3>
          <button type="button" onClick={onClose} className="text-red-500 text-sm font-bold px-2 py-1" aria-label="بستن">✕</button>
        </div>
        <input
          value={query}
          onChange={e => onQuery(e.target.value)}
          placeholder={placeholder}
          className="w-full px-3 py-2.5 rounded-xl border border-line bg-card dark:bg-sunken text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary"
          style={{ fontSize: 16 }}
        />
        <div className="overflow-y-auto min-h-0 divide-y divide-slate-100 dark:divide-slate-800">{children}</div>
      </div>
    </div>,
    document.body
  );

const ROW = 'w-full px-2 py-2.5 flex items-center justify-between gap-2 text-right hover:bg-primary-50 dark:hover:bg-primary-950/30';

/** انتخاب خانواده (یا ساخت سر خانوادهٔ تازه) برای یک واژه */
export const FamilyPicker: React.FC<{
  word: Word;
  words: Word[];
  currentId?: string;
  onPick: (root: string, label: string) => void;
  onClose: () => void;
}> = ({ word, words, currentId, onPick, onClose }) => {
  const [q, setQ] = useState('');
  const families = useMemo(() => buildWordFamilies(words), [words]);
  const term = q.trim().toLowerCase();
  const list = families
    .filter(f => f.id !== currentId)
    .filter(f => !term || f.head.toLowerCase().includes(term) || (f.headFa || '').includes(term) || f.members.some(m => m.word.de.toLowerCase().includes(term)))
    .sort((a, b) => a.id.localeCompare(b.id, 'de'));
  const newRoot = term.replace(/^sich\s+/, '');
  const canCreate = /^[a-zäöüß]{3,}$/.test(newRoot) && newRoot !== currentId && !families.some(f => f.id === newRoot);

  return (
    <Sheet title={<>خانوادهٔ «<b dir="ltr">{word.de}</b>» را انتخاب کن</>} query={q} onQuery={setQ} placeholder="جست‌وجو یا نوشتن سر خانوادهٔ تازه…" onClose={onClose}>
      {canCreate && (
        <button type="button" className={ROW} onClick={() => onPick(newRoot, newRoot)}>
          <span className="text-sm font-bold text-primary">➕ ساخت خانوادهٔ تازه: <span dir="ltr">{newRoot}</span></span>
        </button>
      )}
      {list.map(f => (
        <button key={f.id} type="button" className={ROW} onClick={() => onPick(f.id, f.head)}>
          <span className="min-w-0">
            <b className="block truncate text-slate-900 dark:text-slate-100" dir="ltr">{f.head}</b>
            {f.headFa && <span className="block truncate text-xs text-muted">{f.headFa}</span>}
          </span>
          <span className="text-2xs text-muted flex-shrink-0">{f.count} عضو</span>
        </button>
      ))}
      {!canCreate && list.length === 0 && <div className="p-3 text-center text-sm text-muted">خانواده‌ای پیدا نشد.</div>}
    </Sheet>
  );
};

/** انتخاب یک واژه از واژگان برای افزودن به خانوادهٔ باز */
export const AddToFamilyPicker: React.FC<{
  words: Word[];
  memberIds: Set<string>;
  title: string;
  onPick: (w: Word) => void;
  onClose: () => void;
}> = ({ words, memberIds, title, onPick, onClose }) => {
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const list = term
    ? words.filter(w => !memberIds.has(w.id) && (w.de.toLowerCase().includes(term) || (w.fa || '').includes(term))).slice(0, 40)
    : [];

  return (
    <Sheet title={<>افزودن واژه به خانوادهٔ «<b dir="ltr">{title}</b>»</>} query={q} onQuery={setQ} placeholder="واژه را به آلمانی یا فارسی بنویس…" onClose={onClose}>
      {list.map(w => (
        <button key={w.id} type="button" className={ROW} onClick={() => onPick(w)}>
          <b className="truncate text-slate-900 dark:text-slate-100" dir="ltr">{w.art && !w.de.startsWith(w.art + ' ') ? `${w.art} ${w.de}` : w.de}</b>
          <span className="truncate text-xs text-muted">{w.fa}</span>
        </button>
      ))}
      {list.length === 0 && <div className="p-3 text-center text-sm text-muted">{term ? 'واژه‌ای پیدا نشد؛ اول آن را به واژگان اضافه کن.' : 'برای جست‌وجو تایپ کن.'}</div>}
    </Sheet>
  );
};
