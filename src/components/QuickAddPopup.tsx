import React, { useEffect, useRef, useState } from 'react';
import { Word } from '../types';
import { AIP, buildSinglePromptDepth, generateWithGemini, parseAI, aiToIMP, PromptDepth } from '../utils/ai';
import { getCategories, resolveCat } from '../utils/storage';
import { isDuplicateEntry } from '../utils/duplicates';
import { CompletionIcon, COMPLETION_BTN } from './CompletionIcon';
import { showToast } from '../utils/feedback';
import { CategoryMultiSelect } from './CategoryMultiSelect';

import { ModalBackdrop } from './ModalBackdrop';
import { getFa, translateOne } from '../utils/podFa';
export interface QuickAddTarget { de: string; art: string; meaning?: string }

interface Props {
  target: QuickAddTarget;
  words: Word[];
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  /** همان رفتار قبلی: باز کردن فرم «افزودن واژه» */
  onOpenForm: () => void;
  onClose: () => void;
}

const DEPTHS: { id: PromptDepth; label: string }[] = [
  { id: 'light', label: 'سبک' },
  { id: 'mid', label: 'نیمه' },
  { id: 'full', label: 'کامل' }
];

/** تکمیل یک واژه با هوش مصنوعی (مشترک بین افزودن تکی و گروهی) */
export async function completeWord(t: QuickAddTarget, words: Word[], depth: PromptDepth, category?: string): Promise<Partial<Word>> {
  const full = t.art ? `${t.art} ${t.de}` : t.de;
  const base = depth === 'full' ? AIP(full, words, category) : buildSinglePromptDepth(full, words, depth, category);
  const hint = t.meaning ? `\n\nIMPORTANT: the intended meaning (Persian) is "${t.meaning}". Use exactly this sense.` : '';
  const out = await generateWithGemini(base + hint, { timeoutMs: depth === 'full' ? 40000 : 25000 });
  const { ws, errs } = aiToIMP(parseAI(out), words, category);
  const item = ws[0];
  if (!item) throw new Error(errs[0] || 'پاسخ هوش مصنوعی خالی بود.');
  if (isDuplicateEntry(item, words)) throw new Error(`«${item.de}» از قبل در کتابخانه هست.`);
  const { id: _id, added: _added, ...data } = item;
  const now = Date.now();
  return { ...data, needsFull: depth !== 'full', fullAt: depth === 'full' ? now : undefined, midAt: depth === 'mid' ? now : undefined };
}

/** واژه‌های کتابخانه برای پنل‌هایی که به آن‌ها دسترسی مستقیم ندارند (AddWordHost پر می‌کند) */
export const wordPool: { current: Word[] } = { current: [] };

/** انتخاب دسته + دکمه‌های سبک/نیمه/کامل */
export const QuickAddFields: React.FC<{ words: Word[]; cat: string; setCat: (v: string) => void; newCat: string; setNewCat: (v: string) => void; busy: PromptDepth | null; onAdd: (d: PromptDepth) => void }> = ({ words, cat, setCat, newCat, setNewCat, busy, onAdd }) => (
  <>
        <div className="block text-xs font-bold">
          دستهٔ واژه:
          <CategoryMultiSelect options={getCategories(words).map(([c, n]) => ({ value: c, label: c, count: n }))}
  single={{ value: cat, onSelect: setCat, extra: [{ value: '', label: 'انتخاب خودکار (هوش مصنوعی)' }, { value: '__new', label: '➕ دستهٔ جدید…' }] }} disabled={!!busy} className="mt-1" />
        </div>
        {cat === '__new' && (
          <input type="text" value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="نام دستهٔ جدید..." className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 text-xs outline-none" />
        )}
        <div className="grid grid-cols-3 gap-2">
          {DEPTHS.map(d => (
            <button key={d.id} type="button" disabled={!!busy} onClick={() => onAdd(d.id)}
              className={`${COMPLETION_BTN[d.id]} h-11 rounded-xl text-xs font-bold shadow-sm disabled:opacity-40 flex items-center justify-center gap-1`}>
              {busy === d.id ? <span className="inline-block animate-spin">⏳</span> : <><CompletionIcon depth={d.id} size={14} /><span>{d.label}</span></>}
            </button>
          ))}
        </div>
  </>
);

/** افزودن مستقیم واژه از جستجوی بی‌نتیجه: انتخاب دسته + عمق تکمیل → ذخیره */
export const QuickAddPopup: React.FC<Props> = ({ target, words, onSaveWord, onOpenForm, onClose, }) => {
  const [cat, setCat] = useState('');
  const [newCat, setNewCat] = useState('');
  const [busy, setBusy] = useState<PromptDepth | null>(null);
  const [error, setError] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const full = target.art ? `${target.art} ${target.de}` : target.de;

  // ترجمه همین که پنجره باز شد نشان داده می‌شود (همان مسیر و کش حباب زیرنویس)
  const [fa, setFa] = useState(() => target.meaning || getFa(full));
  const [faError, setFaError] = useState('');
  const [faTry, setFaTry] = useState(0);
  useEffect(() => {
    const known = target.meaning || getFa(full);
    setFa(known);
    setFaError('');
    if (known) return;
    let on = true;
    translateOne(full)
      .then(() => { if (!on) return; const t = getFa(full); if (t) setFa(t); else setFaError('ترجمه‌ای پیدا نشد.'); })
      .catch((e: any) => { if (on) setFaError(e?.message || 'ترجمه ناموفق بود.'); });
    return () => { on = false; };
  }, [full, target.meaning, faTry]);

  const add = async (depth: PromptDepth) => {
    if (busy) return;
    if (cat === '__new' && !newCat.trim()) { setError('نام دستهٔ جدید را بنویس.'); return; }
    if (isDuplicateEntry({ de: target.de, art: target.art }, words)) { setError('این واژه از قبل در کتابخانه هست.'); return; }
    setBusy(depth);
    setError('');
    try {
      const category = cat === '__new' ? resolveCat(newCat, words) : cat || undefined;
      const data = await completeWord(target, words, depth, category);
      if (!alive.current) return; // پنجره بسته شده → چیزی ذخیره نشود
      onSaveWord(data, false);
      onClose();
    } catch (e: any) {
      if (!alive.current) return;
      const msg = e?.message || 'خطا در تکمیل با هوش مصنوعی';
      setError(msg);
      showToast(msg, true);
      setBusy(null);
    }
  };

  return (
    <ModalBackdrop className="bg-black/50 flex items-center justify-center p-4" onClose={onClose}>
      <div dir="rtl" className="w-full max-w-md max-h-[80vh] overflow-y-auto rounded-2xl bg-card dark:bg-slate-900 border border-line shadow-2xl p-4 space-y-3" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-800 dark:text-slate-100">افزودن «<bdi dir="ltr">{full}</bdi>»</div>
          <button type="button" onClick={onClose} aria-label="بستن" className="px-2 py-1 text-lg text-muted">✕</button>
        </div>
        <div aria-live="polite" className="rounded-xl border border-line bg-slate-50 dark:bg-sunken p-3 text-center">
          {fa ? (
            <p className="text-lg font-bold text-slate-800 dark:text-slate-100">{fa}</p>
          ) : faError ? (
            <p className="text-xs text-red-600 dark:text-red-300">
              {faError}{' '}
              <button type="button" onClick={() => setFaTry(n => n + 1)} className="underline font-bold">تلاش دوباره</button>
            </p>
          ) : (
            <p className="text-xs text-muted">در حال ترجمه…</p>
          )}
        </div>
        <QuickAddFields words={words} cat={cat} setCat={setCat} newCat={newCat} setNewCat={setNewCat} busy={busy} onAdd={d => void add(d)} />
        {error && <p className="text-xs text-red-600 dark:text-red-300 text-center">{error}</p>}
        <button type="button" disabled={!!busy} onClick={onOpenForm} className="w-full text-xs text-muted underline disabled:opacity-40">افزودن دستی در فرم</button>
      </div>
    </ModalBackdrop>
  );
};
