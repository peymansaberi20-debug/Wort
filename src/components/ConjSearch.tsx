/** جستجوی فعل (مصدر، Präteritum، Perfekt یا معنی فارسی) و نمایش جدول صرف؛ اگر فعل در واژگان نبود، با «تکمیل کامل» اضافه می‌شود */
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

const isFa = (s: string): boolean => /[\u0600-\u06FF]/.test(s);

/** یکسان‌سازی متن فارسی (ی/ک عربی، اعراب، نیم‌فاصله و فاصله) */
const faKey = (s: string): string =>
  String(s || '').normalize('NFC').replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u064B-\u065F\u0670\u0640\u200C\s]/g, '');

/** معنی‌های جداگانهٔ یک واژه، با و بدون توضیح داخل پرانتز */
const faMeanings = (fa: string): string[] =>
  [fa, fa.replace(/[(（][^)）]*[)）]/g, '')]
    .flatMap(s => s.split(/[،,؛;\/|\n]/)).map(faKey).filter(Boolean);

/** شکل‌های Präteritum و Perfekt (با و بدون فعل کمکی، ضمیر و sich) */
const pastForms = (w: Word): string[] => {
  const clean = (s: string) => s.toLocaleLowerCase('de').replace(/\bsich\b/g, ' ').replace(/\s+/g, ' ').trim();
  const prat = clean(String(w.prat || '').normalize('NFC')).split(/\s*[\/,;]\s*/)
    .map(f => f.replace(/^(er|sie|es|ich)\s+/, ''));
  const perfFull = clean(String(w.perf || '').normalize('NFC').replace(/\b(hat|ist)\s*\/\s*(hat|ist)\b/gi, '$1'))
    .split(/\s*[\/,;]\s*/).map(f => f.replace(/^(er|sie|es)\s+/, ''));
  const partizip = perfFull.map(f => f.replace(/^(hat|ist|habe|bin)\s+/, ''));
  return [...prat, ...perfFull, ...partizip].filter(Boolean);
};

export const ConjSearch: React.FC<ConjSearchProps> = ({ words, onSaveWord, onCompleteWord, onViewWord, onShowToast }) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState(''); // '' = خودکار
  const [busy, setBusy] = useState(false);

  const fa = isFa(query);
  const q = fa ? faKey(query) : key(query);
  const verbs = useMemo(() => words.filter(isVerb), [words]);
  const index = useMemo(() => verbs.map(w => ({ w, de: key(w.de), past: pastForms(w), fa: faMeanings(String(w.fa || '')) })), [verbs]);

  // اول مصدر دقیق؛ بعد شکل گذشته یا معنی دقیق (فقط اگر یک فعل باشد)
  const byInf = q && !fa ? verbs.find(w => key(w.de) === q && w.conj) || verbs.find(w => key(w.de) === q) : undefined;
  const exact = q && !byInf ? index.filter(x => (fa ? x.fa : x.past).includes(q)).map(x => x.w) : [];
  const found = byInf || (exact.length === 1 ? exact[0] : undefined);

  const rank = (x: (typeof index)[number]): number => {
    const list = fa ? x.fa : [x.de, ...x.past];
    return list.includes(q) ? 0 : list.some(f => f.startsWith(q)) ? 1 : list.some(f => f.includes(q)) ? 2 : 3;
  };
  const suggestions = q && !found ? index.map(x => ({ w: x.w, r: rank(x) })).filter(x => x.r < 3)
    .sort((a, b) => a.r - b.r || a.w.de.localeCompare(b.w.de, 'de'))
    .slice(0, 8).map(x => x.w) : [];
  const ambiguous = exact.length > 1; // چند فعل با همین شکل/معنی: کاربر از پیشنهادها انتخاب کند

  const categories = useMemo(() => {
    const set = new Set<string>(getDynamicCategories(words));
    getCategories(words).forEach(([c]) => set.add(c));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fa'));
  }, [words]);

  const complete = async () => {
    if (busy || q.length < 2) return;
    setBusy(true);
    try {
      const target = found ? found.de : query.trim();
      const hint = '\n\nThe TARGET may be a Persian meaning or a Präteritum/Perfekt form. In that case, create the entry for the matching German verb and set "de" to its infinitive.';
      const text = await generateWithGemini(AIP(target, words, cat || undefined) + hint, { timeoutMs: 45000, retries: 1 });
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
          dir="auto"
          value={query}
          onChange={e => setQuery(e.target.value)}
          disabled={busy}
          placeholder="Verb / Präteritum / Perfekt / معنی"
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
              {w.de}{fa && <span className="font-normal text-xs text-muted" dir="rtl"> — {w.fa}</span>}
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

      {q.length >= 2 && !found?.conj && !ambiguous && (
        <div className="bg-card border border-line rounded-2xl p-4 space-y-3">
          <p className="text-sm font-bold leading-7">
            «<bdi>{found ? found.de : query.trim()}</bdi>» {found ? 'در واژگان هست ولی جدول صرف ندارد. تکمیل شود؟' : 'در واژگان نیست. می‌خواهید اضافه شود؟'}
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
