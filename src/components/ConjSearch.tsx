/**
 * جستجوی فعل (مصدر، Präteritum، Perfekt یا معنی فارسی) و نمایش جدول صرف.
 * جدول Präsens مستقیم از de.wiktionary خوانده می‌شود (با همان رنگ‌بندی آبی/قرمز)؛ لازم نیست فعل در واژگان یا «کامل» باشد.
 * فعلی که در واژگان نیست با همان پنجرهٔ ترجمهٔ سریع (دسته + سه حالت سریع/نیمه/کامل) اضافه می‌شود.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { Word } from '../types';
import { VerbTable } from './VerbTable';
import { CompletionIcon, COMPLETION_BTN } from './CompletionIcon';
import { AIP, aiToIMP, generateWithGemini, getDynamicCategories, parseAI } from '../utils/ai';
import { getCategories, isVerbPos } from '../utils/storage';
import { stripHeadAnnotation } from '../utils/conjugation';
import { PageOverlay } from './PageOverlay';
import { relatedIrregular } from '../utils/irrRelated';
import type { IrrVerb } from '../data/irregularVerbs';
import { showToast } from '../utils/feedback';
import { CategoryMultiSelect } from './CategoryMultiSelect';
import { SearchInput } from './SearchInput';
import { QuickTranslatePopup } from './QuickTranslatePopup';
import { ConjWiktSync } from './ConjWiktSync';
import { conjDiffers, wiktConjFor, wiktEntry, type WiktEntry } from '../utils/wiktionary';

export interface ConjSearchProps {
  words: Word[];
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  onCompleteWord?: (updated: Word) => void;
  onViewWord?: (word: Word) => void;
  onShowToast?: (msg: string, isErr?: boolean) => void;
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

/** Word موقت فقط برای نمایش جدول (ذخیره نمی‌شود) */
const displayWord = (de: string, patch: Partial<Word>): Word => ({
  id: `wikt-${de}`, de, art: '', fa: '', syn: '', synFa: '', ant: '', antFa: '', pl: '', pos: 'Verb', lvl: '',
  ex: '', exFa: '', ex2: '', ex2Fa: '', conj: '', prat: '', perf: '', sep: '', cat: '', cloze: '', ans: '', acc: [], tags: '', notes: '', img: '',
  added: 0, last: 0, due: 0, ivl: 0, ease: 0, stage: 0, ok: 0, ...patch
} as unknown as Word);

/** فعل بی‌قاعدهٔ بانک/کاربر → Word برای نمایش جدول (اگر در واژگان کاربر جدول کامل دارد، همان) */
const asWord = (v: IrrVerb, verbs: Word[]): Word => {
  const own = verbs.find(w => key(w.de) === key(v.inf) && (w.conj || w.prat || w.perf));
  if (own) return own;
  return {
    id: `irr-${v.inf}`, de: v.inf, art: '', fa: v.fa, syn: '', synFa: '', ant: '', antFa: '', pl: '', pos: 'Verb', lvl: v.lvl,
    ex: '', exFa: '', ex2: '', ex2Fa: '', conj: '', prat: v.prt, perf: `${v.aux === 'sein' ? 'ist' : 'hat'} ${v.pp}`,
    sep: v.sep || '', cat: '', cloze: '', ans: '', acc: [], tags: '', notes: '', img: '', added: 0, last: 0, due: 0, ivl: 0, ease: 0, stage: 0, ok: 0
  } as unknown as Word;
};

/** فعل‌های بی‌قاعدهٔ خودِ کاربر در واژگان، به شکل بانک */
const userIrregulars = (verbs: Word[]): IrrVerb[] => verbs.filter(w => w.prat && w.perf).map(w => {
  const pp = w.perf.replace(/\b(hat|ist)\s*\/\s*(hat|ist)\b/gi, '$1').trim().split(/\s*[\/,;]\s*/)[0];
  const lead = pp.split(/\s+/)[0]?.toLowerCase();
  return {
    inf: stripHeadAnnotation(w.de).trim().replace(/^sich\s+/i, ''), fa: w.fa, aux: lead === 'ist' || lead === 'bin' ? 'sein' : 'haben',
    prt: w.prat.split(/\s*[\/,;]\s*/)[0].replace(/^(er|sie|es|ich)\s+/i, '').trim(), pp: pp.replace(/^(hat|ist|habe|bin)\s+/i, '').trim(),
    lvl: (w.lvl || 'B1') as IrrVerb['lvl'], sep: w.sep || undefined, src: 'lib' as const
  };
});

/** فهرست فعل‌های بی‌قاعدهٔ هم‌آهنگ زیر جدول صرف؛ هر ردیف جدول صرف خودش را (با ✕ برگشت) باز می‌کند */
const RelatedIrregular: React.FC<{ word: Word; verbs: Word[]; onOpen: (w: Word) => void }> = ({ word, verbs, onOpen }) => {
  const list = useMemo(() => {
    const prt = word.prat.split(/\s*[\/,;]\s*/)[0];
    const pp = word.perf.replace(/\b(hat|ist)\s*\/\s*(hat|ist)\b/gi, '$1').split(/\s*[\/,;]\s*/)[0];
    return relatedIrregular(stripHeadAnnotation(word.de).trim(), prt, pp, userIrregulars(verbs));
  }, [word, verbs]);
  if (!list.length) return null;
  return (
    <div className="bg-card border border-line rounded-2xl p-4 space-y-2 text-right" dir="rtl">
      <h4 className="font-bold text-sm">افعال بی‌قاعدهٔ هم‌آهنگ</h4>
      <p className="text-xs text-muted leading-6">با همین الگوی تغییر واکه؛ روی هر کدام بزنید تا جدول صرفش باز شود.</p>
      <div className="space-y-1.5">
        {list.map(v => (
          <button key={v.inf} type="button" onClick={() => onOpen(asWord(v, verbs))}
            className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm">
            <span dir="ltr" className="font-sans font-bold text-left">{v.inf} – {v.prt} – {v.pp}</span>
            <span className="text-xs text-muted truncate">{v.fa}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export const ConjSearch: React.FC<ConjSearchProps> = ({ words, onSaveWord, onCompleteWord, onViewWord, }) => {
  const [query, setQuery] = useState('');
  /** پشتهٔ پنجره‌ها: هر فعل هم‌آهنگ یک لایه؛ ✕ فقط یک لایه برمی‌گردد (جستجو و اسکرول زیر آن دست‌نخورده می‌ماند) */
  const [stack, setStack] = useState<Word[]>([]);
  const [cat, setCat] = useState(''); // '' = خودکار
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [wk, setWk] = useState<{ q: string; e: WiktEntry | null; done: boolean }>({ q: '', e: null, done: true });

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

  // de.wiktionary: صرف Präsens مستقیم از ویکی‌واژه (برای فعل ذخیره‌شده، بدون صرف، یا اصلاً در واژگان نبود)
  const typed = query.trim();
  const lookupDe = found ? found.de : (!fa && !ambiguous && q.length >= 3 && /^[A-Za-zÄÖÜäöüß\s-]+$/.test(typed) ? typed : '');
  useEffect(() => {
    if (!lookupDe) { setWk({ q: '', e: null, done: true }); return; }
    let alive = true;
    setWk(st => (st.q === lookupDe ? st : { q: lookupDe, e: null, done: false }));
    const t = setTimeout(() => {
      wiktEntry(lookupDe, { kind: 'verb' })
        .then(e => { if (alive) setWk({ q: lookupDe, e: e && e.kind === 'verb' ? e : null, done: true }); })
        .catch(() => { if (alive) setWk({ q: lookupDe, e: null, done: true }); });
    }, found ? 0 : 500);
    return () => { alive = false; clearTimeout(t); };
  }, [lookupDe]); // eslint-disable-line react-hooks/exhaustive-deps
  const wkE = wk.q === lookupDe ? wk.e : null;
  const wkLoading = !!lookupDe && !(wk.q === lookupDe && wk.done);
  const wkDe = found ? found.de : typed;
  // جداشدنی/بازتابی فقط با شکل کامل؛ conj تازه برای جدولِ خالی/ناموجود (allowAddSep) و هنگام مقایسه با جدولِ ذخیره‌شده
  const wkConj = wkE ? wiktConjFor(wkE, wkDe, found?.sep || '', !found?.conj) : '';
  const wkReflexive = /^sich\s/i.test(wkDe);
  /** جدول موقت از ویکی‌واژه (prat/perf فقط برای فعل غیربازتابی) */
  const wkWord = wkE && wkConj
    ? displayWord(found ? found.de : (wkReflexive ? `sich ${wkE.title}` : wkE.title), {
        ...(found || {}),
        conj: wkConj,
        prat: found?.prat || (wkReflexive ? '' : wkE.prat || ''),
        perf: found?.perf || (wkReflexive ? '' : wkE.perf || ''),
        sep: found?.sep || wkE.sep || ''
      })
    : null;

  const saveFromWikt = (fillOnlyEmpty: boolean) => {
    if (!found || !wkWord || !onCompleteWord) return;
    const merged: Word = fillOnlyEmpty
      ? { ...found, conj: wkWord.conj, prat: found.prat || wkWord.prat, perf: found.perf || wkWord.perf, sep: found.sep || wkWord.sep }
      : { ...found, conj: wkWord.conj, sep: found.sep || wkWord.sep };
    onCompleteWord(merged);
    showToast(fillOnlyEmpty ? '✅ صرف از ویکی‌واژه در واژه ذخیره شد.' : '✅ صرف طبق ویکی‌واژه اصلاح شد.');
  };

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
      showToast(e?.message || 'تکمیل فعل ناموفق بود.', true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <SearchInput value={query} onChange={setQuery} disabled={busy} placeholder="Verb / Präteritum / Perfekt / معنی" ariaLabel="جستجوی فعل" />

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5" dir="ltr">
          {suggestions.map(w => (
            <button key={w.id} type="button" onClick={() => setQuery(w.de)} className="px-3 py-1.5 rounded-xl text-sm font-sans font-bold bg-slate-100 dark:bg-slate-800">
              {w.de}{fa && <span className="font-normal text-xs text-muted" dir="rtl"> — {w.fa}</span>}
            </button>
          ))}
        </div>
      )}

      {/* فعل ذخیره‌شده با جدول صرف */}
      {found?.conj && (
        <div>
          <div className="flex items-center justify-between gap-2 px-1">
            <button type="button" onClick={() => onViewWord?.(found)} dir="ltr" className="text-xl font-extrabold font-sans">{found.de}</button>
            <span className="text-sm font-bold text-primary">{found.fa}</span>
          </div>
          {wkConj && conjDiffers(found.conj, wkConj) && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-3 my-2 space-y-2 text-right" dir="rtl">
              <p className="text-xs font-bold text-amber-800 dark:text-amber-200 leading-6">صرف ذخیره‌شده با de.wiktionary فرق دارد.</p>
              <div className="text-xs leading-6 space-y-0.5" dir="ltr">
                <div className="text-red-600 dark:text-red-400 break-words">ذخیره‌شده: {found.conj.split('|').join(' · ')}</div>
                <div className="text-emerald-700 dark:text-emerald-400 break-words">ویکی‌واژه: {wkConj.split('|').join(' · ')}</div>
              </div>
              {onCompleteWord && (
                <button type="button" onClick={() => saveFromWikt(false)} className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-600 text-white">اصلاح طبق ویکی‌واژه</button>
              )}
            </div>
          )}
          <VerbTable word={found} />
          <RelatedIrregular word={found} verbs={verbs} onOpen={w => setStack(st => [...st, w])} />
        </div>
      )}

      {/* فعل در واژگان هست ولی صرف ندارد: جدول مستقیم از ویکی‌واژه، بدون نیاز به «تکمیل» */}
      {found && !found.conj && wkWord && (
        <div>
          <div className="flex items-center justify-between gap-2 px-1">
            <button type="button" onClick={() => onViewWord?.(found)} dir="ltr" className="text-xl font-extrabold font-sans">{found.de}</button>
            <span className="text-sm font-bold text-primary">{found.fa}</span>
          </div>
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl p-3 my-2 space-y-2 text-right" dir="rtl">
            <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200 leading-6">صرف این فعل مستقیم از de.wiktionary خوانده شد (هنوز در واژه ذخیره نشده).</p>
            {onCompleteWord && (
              <button type="button" onClick={() => saveFromWikt(true)} className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white">💾 ذخیره صرف در واژه</button>
            )}
          </div>
          <VerbTable word={wkWord} />
          <RelatedIrregular word={wkWord} verbs={verbs} onOpen={w => setStack(st => [...st, w])} />
        </div>
      )}

      {/* فعل اصلاً در واژگان نیست: بالا پیشنهاد افزودن، زیرش جدول صرف از ویکی‌واژه */}
      {q.length >= 2 && !found && !ambiguous && (
        <div className="bg-card border border-line rounded-2xl p-4 space-y-3">
          <p className="text-sm font-bold leading-7">
            «<bdi>{wkE ? wkE.title : typed}</bdi>» در واژگان شما نیست. می‌خواهید به واژگانتان اضافه شود؟
          </p>
          <button type="button" onClick={() => setAddOpen(true)} className="w-full py-3 rounded-xl text-sm font-bold bg-primary text-white flex items-center justify-center gap-2">
            ➕ افزودن به واژگان
          </button>
          <p className="text-2xs text-muted leading-5">ترجمه، انتخاب دسته و سه حالت سریع / نیمه / کامل در پنجرهٔ بعدی است.</p>
        </div>
      )}
      {!found && wkWord && (
        <div>
          <div className="px-1 text-xl font-extrabold font-sans" dir="ltr">{wkWord.de}</div>
          <VerbTable word={wkWord} />
          <RelatedIrregular word={wkWord} verbs={verbs} onOpen={w => setStack(st => [...st, w])} />
        </div>
      )}

      {wkLoading && !wkWord && (
        <div className="text-xs text-muted text-center py-2"><span className="inline-block animate-spin mr-1">⏳</span> در حال خواندن صرف از ویکی‌واژه…</div>
      )}

      {stack.map((w, i) => (
        <PageOverlay key={`${i}-${w.de}`} title={w.de} icon="🔤" subtitle={w.fa} onClose={() => setStack(st => st.slice(0, i))}>
          <VerbTable word={w} />
          <RelatedIrregular word={w} verbs={verbs} onOpen={n => setStack(st => [...st, n])} />
        </PageOverlay>
      ))}

      {/* فعل ذخیره‌شده، بدون صرف، و ویکی‌واژه هم جدول کامل نداد (یا اینترنت نبود): تکمیل با هوش مصنوعی */}
      {found && !found.conj && !wkWord && !wkLoading && q.length >= 2 && !ambiguous && (
        <div className="bg-card border border-line rounded-2xl p-4 space-y-3">
          <p className="text-sm font-bold leading-7">
            «<bdi>{found.de}</bdi>» در واژگان هست ولی جدول صرف ندارد و ویکی‌واژه هم شکل کامل نداد. با هوش مصنوعی تکمیل شود؟
          </p>
          <button type="button" onClick={() => void complete()} disabled={busy} className={`w-full py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${COMPLETION_BTN.full}`}>
            {busy ? <><span className="inline-block animate-spin">⏳</span> در حال تکمیل…</> : <><CompletionIcon depth="full" size={16} /> تکمیل کامل</>}
          </button>
        </div>
      )}

      {addOpen && (
        <QuickTranslatePopup
          query={wkE ? wkE.title : typed}
          words={words}
          onClose={() => setAddOpen(false)}
          onSaveWord={onSaveWord}
          onSelectWord={w => onViewWord?.(w)}
        />
      )}

      <ConjWiktSync words={words} onCompleteWord={onCompleteWord} />
    </div>
  );
};
