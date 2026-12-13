/** جستجوی فعل و نمایش جدول صرف؛ اگر فعل در واژگان نبود، با «تکمیل کامل» اضافه می‌شود */
import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Word } from '../types';
import { VerbTable } from './VerbTable';
import { CompletionIcon, COMPLETION_BTN } from './CompletionIcon';
import { AIP, aiToIMP, generateWithGemini, getDynamicCategories, parseAI } from '../utils/ai';
import { getCategories, isVerbPos } from '../utils/storage';
import { stripHeadAnnotation } from '../utils/conjugation';

export interface ConjSearchProps {
  words: Word[];
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  onCompleteWord?: (updated: Word) => void;
  onViewWord?: (word: Word) => void;
  onShowToast: (msg: string, isErr?: boolean) => void;
}

const key = (s: string): string =>
  stripHeadAnnotation(String(s || '')).normalize('NFC').trim().replace(/\s+/g, ' ')
    .toLocaleLowerCase('de').replace(/^sich\s+/, '');

/** فقط فعل‌ها (تا «das Essen» با «essen» اشتباه نشود) */
const isVerb = (w: Word): boolean => isVerbPos(w.pos) || !!w.conj;

export const ConjSearch: React.FC<ConjSearchProps> = ({ words, onSaveWord, onCompleteWord, onViewWord, onShowToast }) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState(''); // '' = خودکار
  const [busy, setBusy] = useState(false);

  const q = key(query);
  const verbs = useMemo(() => words.filter(isVerb), [words]);
  const found = q ? verbs.find(w => key(w.de) === q && w.conj) || verbs.find(w => key(w.de) === q) : undefined;
  const suggestions = q && !found ? verbs.filter(w => key(w.de).includes(q))
    .sort((a, b) => Number(!key(a.de).startsWith(q)) - Number(!key(b.de).startsWith(q)) || a.de.localeCompare(b.de, 'de'))
    .slice(0, 8) : [];

  const categories = useMemo(() => {
    const set = new Set<string>(getDynamicCategories(words));
    getCategories(words).forEach(([c]) => set.add(c));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fa'));
  }, [words]);

  const complete = async () => {
    if (busy || q.length < 2) return;
    setBusy(true);
    try {
      const text = await generateWithGemini(AIP(query.trim(), words, cat || undefined), { timeoutMs: 45000, retries: 1 });
      const raw = parseAI(text)[0];
      if (!raw) throw new Error('پاسخ هوش مصنوعی خالی بود؛ دوباره امتحان کنید.');
      const { ws, errs } = aiToIMP([raw], words, cat || undefined);
      const w = ws[0] as Word | undefined;
      if (!w) throw new Error(errs[0] || 'ساخت واژه ناموفق بود.');
      if (!w.conj) throw new Error('جدول صرفی برای این واژه ساخته نشد؛ املای فعل را بررسی کنید. چیزی ذخیره نشد.');

      const own = verbs.find(v => key(v.de) === key(w.de));
      if (own?.conj) {
        onViewWord?.(own);
      } else if (own) {
        // فعل هست ولی جدول ندارد: فقط جاهای خالی پر می‌شود و سابقهٔ مرور دست‌نخورده می‌ماند
        const merged: any = { ...own };
        Object.entries(w).forEach(([k, v]) => {
          if (k !== 'id' && v && (merged[k] === undefined || merged[k] === '')) merged[k] = v;
        });
        merged.needsFull = false;
        merged.fullAt = Date.now();
        onCompleteWord?.(merged as Word);
        onViewWord?.(merged as Word);
      } else {
        // ذخیره + باز شدن پروفایل؛ با بستن پروفایل همین صفحه می‌ماند
        onSaveWord({ ...w, needsFull: false, fullAt: Date.now() }, false);
      }
      setQuery(w.de);
    } catch (e: any) {
      onShowToast(e?.message || 'تکمیل فعل ناموفق بود.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
        <input
          dir="ltr"
          value={query}
          onChange={e => setQuery(e.target.value)}
          disabled={busy}
          placeholder="Verb eingeben…"
          aria-label="جستجوی فعل"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          className="w-full bg-card border border-line rounded-xl pl-9 pr-10 py-3 text-base font-sans outline-none focus:border-primary"
        />
        {query && !busy && (
          <button type="button" onClick={() => setQuery('')} aria-label="پاک کردن" className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted">
            <X size={16} />
          </button>
        )}
      </div>

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5" dir="ltr">
          {suggestions.map(w => (
            <button key={w.id} type="button" onClick={() => setQuery(w.de)} className="px-3 py-1.5 rounded-xl text-sm font-sans font-bold bg-slate-100 dark:bg-slate-800">
              {w.de}
            </button>
          ))}
        </div>
      )}

      {found?.conj && (
        <div>
          <div className="flex items-center justify-between gap-2 px-1">
            <button type="button" onClick={() => onViewWord?.(found)} dir="ltr" className="text-xl font-extrabold font-sans">{found.de}</button>
            <span className="text-sm font-bold text-primary">{found.fa}</span>
          </div>
          <VerbTable word={found} />
        </div>
      )}

      {q.length >= 2 && !found?.conj && (
        <div className="bg-card border border-line rounded-2xl p-4 space-y-3">
          <p className="text-sm font-bold leading-7">
            «<bdi>{query.trim()}</bdi>» {found ? 'در واژگان هست ولی جدول صرف ندارد. تکمیل شود؟' : 'در واژگان نیست. می‌خواهید اضافه شود؟'}
          </p>
          {!found && (
            <select
              value={cat}
              onChange={e => setCat(e.target.value)}
              disabled={busy}
              aria-label="انتخاب دسته"
              className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2.5 text-sm outline-none focus:border-primary"
            >
              <option value="">🤖 دسته: خودکار</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <button type="button" onClick={() => void complete()} disabled={busy} className={`w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${COMPLETION_BTN.full}`}>
            {busy ? <><span className="inline-block animate-spin">⏳</span> در حال تکمیل…</> : <><CompletionIcon depth="full" size={16} /> تکمیل کامل</>}
          </button>
        </div>
      )}
    </div>
  );
};
