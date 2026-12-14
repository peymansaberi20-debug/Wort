import React, { useEffect, useRef, useState } from 'react';
import { Word } from '../types';
import { AIP, buildSinglePromptDepth, generateWithGemini, parseAI, aiToIMP, PromptDepth } from '../utils/ai';
import { getCategories, resolveCat } from '../utils/storage';
import { isDuplicateEntry } from '../utils/duplicates';
import { CompletionIcon, COMPLETION_BTN } from './CompletionIcon';

export interface QuickAddTarget { de: string; art: string; meaning?: string }

interface Props {
  target: QuickAddTarget;
  words: Word[];
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  /** همان رفتار قبلی: باز کردن فرم «افزودن واژه» */
  onOpenForm: () => void;
  onClose: () => void;
  onShowToast: (msg: string, isErr?: boolean) => void;
}

const DEPTHS: { id: PromptDepth; label: string }[] = [
  { id: 'light', label: 'سبک' },
  { id: 'mid', label: 'نیمه' },
  { id: 'full', label: 'کامل' }
];

/** افزودن مستقیم واژه از جستجوی بی‌نتیجه: انتخاب دسته + عمق تکمیل → ذخیره */
export const QuickAddPopup: React.FC<Props> = ({ target, words, onSaveWord, onOpenForm, onClose, onShowToast }) => {
  const [cat, setCat] = useState('');
  const [newCat, setNewCat] = useState('');
  const [busy, setBusy] = useState<PromptDepth | null>(null);
  const [error, setError] = useState('');
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const full = target.art ? `${target.art} ${target.de}` : target.de;

  const add = async (depth: PromptDepth) => {
    if (busy) return;
    if (cat === '__new' && !newCat.trim()) { setError('نام دستهٔ جدید را بنویس.'); return; }
    if (isDuplicateEntry({ de: target.de, art: target.art }, words)) { setError('این واژه از قبل در کتابخانه هست.'); return; }
    setBusy(depth);
    setError('');
    try {
      const category = cat === '__new' ? resolveCat(newCat, words) : cat || undefined;
      const base = depth === 'full' ? AIP(full, words, category) : buildSinglePromptDepth(full, words, depth, category);
      const hint = target.meaning ? `\n\nIMPORTANT: the intended meaning (Persian) is "${target.meaning}". Use exactly this sense.` : '';
      const out = await generateWithGemini(base + hint, { timeoutMs: depth === 'full' ? 40000 : 25000 });
      if (!alive.current) return; // پنجره بسته شده → چیزی ذخیره نشود
      const { ws, errs } = aiToIMP(parseAI(out), words, category);
      const item = ws[0];
      if (!item) throw new Error(errs[0] || 'پاسخ هوش مصنوعی خالی بود.');
      if (isDuplicateEntry(item, words)) throw new Error(`«${item.de}» از قبل در کتابخانه هست.`);
      const { id: _id, added: _added, ...data } = item;
      const now = Date.now();
      onSaveWord({
        ...data,
        needsFull: depth !== 'full',
        fullAt: depth === 'full' ? now : undefined,
        midAt: depth === 'mid' ? now : undefined
      }, false);
      onClose();
    } catch (e: any) {
      if (!alive.current) return;
      const msg = e?.message || 'خطا در تکمیل با هوش مصنوعی';
      setError(msg);
      onShowToast(msg, true);
      setBusy(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div dir="rtl" className="w-full max-w-md max-h-[80vh] overflow-y-auto rounded-2xl bg-card dark:bg-slate-900 border border-line shadow-2xl p-4 space-y-3" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-bold text-slate-800 dark:text-slate-100">افزودن «<bdi dir="ltr">{full}</bdi>»</div>
          <button type="button" onClick={onClose} aria-label="بستن" className="px-2 py-1 text-lg text-muted">✕</button>
        </div>
        <label className="block text-xs font-bold">
          دستهٔ واژه:
          <select value={cat} onChange={e => setCat(e.target.value)} disabled={!!busy} className="mt-1 w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none">
            <option value="">انتخاب خودکار (هوش مصنوعی)</option>
            {getCategories(words).map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
            <option value="__new">➕ دستهٔ جدید…</option>
          </select>
        </label>
        {cat === '__new' && (
          <input type="text" value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="نام دستهٔ جدید..." className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 text-xs outline-none" />
        )}
        <div className="grid grid-cols-3 gap-2">
          {DEPTHS.map(d => (
            <button key={d.id} type="button" disabled={!!busy} onClick={() => void add(d.id)}
              className={`${COMPLETION_BTN[d.id]} h-11 rounded-xl text-xs font-bold shadow-sm disabled:opacity-40 flex items-center justify-center gap-1`}>
              {busy === d.id ? <span className="inline-block animate-spin">⏳</span> : <><CompletionIcon depth={d.id} size={14} /><span>{d.label}</span></>}
            </button>
          ))}
        </div>
        {error && <p className="text-xs text-red-600 dark:text-red-300 text-center">{error}</p>}
        <button type="button" disabled={!!busy} onClick={onOpenForm} className="w-full text-xs text-muted underline disabled:opacity-40">افزودن دستی در فرم</button>
      </div>
    </div>
  );
};
