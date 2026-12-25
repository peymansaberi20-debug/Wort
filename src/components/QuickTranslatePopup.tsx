import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CompletionIcon, COMPLETION_BTN } from './CompletionIcon';
import { BookPlus, CirclePlay, Volume2, X } from 'lucide-react';
import { speak } from '../utils/audio';
import { YouGlishModal } from './YouGlishPlayer';
import { openMoreExamples } from './MoreExamples';
import type { Word } from '../types';
import { AIP, FA_RULE, aiToIMP, buildSinglePromptDepth, generateWithGemini, getDynamicCategories, parseAI } from '../utils/ai';
import { mayBeSeparable, resolveSeparable } from '../utils/separable';
import { getCategories, matchCat } from '../utils/storage';
import { articleColorClass } from '../utils/articleColors';
import { stripHeadAnnotation } from '../utils/conjugation';
import { getExplain, saveExplain } from '../utils/aiCache';
import { wiktEntry, wiktFactsPrompt, applyWiktFacts, wiktPrefetch, type WiktKind } from '../utils/wiktionary';
import { showToast } from '../utils/feedback';
import { CategoryMultiSelect } from './CategoryMultiSelect';

import { ModalBackdrop } from './ModalBackdrop';
/**
 * ترجمهٔ سریع از داخل جستجوی واژگان.
 *  • یک پرسش بسیار کوچک (فقط واژه/آرتیکل/معنی/سطح/نوع) و بدون فکر کردن مدل (lean)
 *  • نتیجه در حافظهٔ نشست کش می‌شود (جستجوی دوباره = بدون توکن)
 *  • «سریع» با دسته‌ای که خودت انتخاب کنی هیچ پرسش دومی به هوش مصنوعی نمی‌فرستد
 *  • «نیمه» و «کامل» همان پرامپت‌های تکمیل نیمه/کامل فرم افزودن‌اند
 */

type Depth = 'light' | 'mid' | 'full';

interface Lookup {
  de: string;
  art: string;
  fa: string;
  en: string;
  lvl: string;
  pos: string; // برچسب فارسی (اسم / فعل / ...)
  def?: string; // تعریف آلمانی از de.wiktionary
}

const KIND_OF: Record<string, WiktKind> = { 'اسم': 'noun', 'فعل': 'verb', 'صفت': 'adj' };
const POS_OF_KIND: Record<string, string> = { noun: 'اسم', verb: 'فعل', adj: 'صفت' };

const POS_FA: Record<string, string> = {
  nomen: 'اسم',
  verb: 'فعل',
  adjektiv: 'صفت',
  adverb: 'قید',
  'präposition': 'حرف اضافه',
  praposition: 'حرف اضافه',
  redewendung: 'اصطلاح'
};

/** کلید مقایسهٔ واژه: بدون آرتیکل، sich و پسوند حرف اضافه/حالت (warten auf +A → warten) */
const lemmaKey = (s: string): string =>
  stripHeadAnnotation(String(s || ''))
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(der|die|das)\s+/i, '')
    .replace(/^sich\s+/i, '')
    .toLocaleLowerCase('de');

/**
 * آیا «عینِ همین واژه» در کتابخانه هست؟ (فقط برابری کامل؛ واژهٔ مشابه مثل übertreiben برای treiben حساب نمی‌شود)
 * اگر هر دو آرتیکل داشته باشند و فرق کنند (der See / die See) واژهٔ دیگری حساب می‌شود.
 */
export function findExactWord(input: string, art: string, words: Word[]): Word | null {
  const raw = String(input || '').trim();
  const key = lemmaKey(raw);
  if (!key) return null;
  const m = /^(der|die|das)\s+/i.exec(raw);
  const qArt = (m ? m[1] : art || '').toLowerCase();
  return words.find(w => lemmaKey(w.de) === key && (!qArt || !w.art || w.art === qArt)) || null;
}

const CACHE = new Map<string, Lookup>();
const CACHE_MAX = 150;

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

async function lookupWord(q: string): Promise<Lookup> {
  const key = q.toLocaleLowerCase('de');
  const hit = CACHE.get(key);
  if (hit) return hit;
  const saved = await getExplain<Lookup>('word2', [q]);
  if (saved) { CACHE.set(key, saved); return saved; }

  const prompt = `German-Persian dictionary. Input: "${q}"
If the input is German, translate it (fix an obvious typo). If it is Persian or English, give the closest standard German word.
Reply ONLY a JSON array with one object:
[{"de":"German word without article","art":"der|die|das|","fa":"...","en":"English, lowercase","lvl":"A1|A2|B1|B2|C1|C2|","pos":"Nomen|Verb|Adjektiv|Adverb|Präposition|Redewendung"}]
fa: ${FA_RULE}
Verbs: infinitive. Only nouns are capitalized. Use "" if unsure; never invent.`;

  const text = await generateWithGemini(prompt, { timeoutMs: 15000, retries: 1, lean: true });
  const r: any = parseAI(text)[0];
  let de = str(r?.de);
  let art = str(r?.art).toLowerCase();
  const m = /^(der|die|das)\s+(.+)$/i.exec(de);
  if (m) { if (!art) art = m[1].toLowerCase(); de = m[2].trim(); }
  if (!['der', 'die', 'das'].includes(art)) art = '';
  const fa = str(r?.fa);
  if (!de || !fa) throw new Error('معنایی پیدا نشد؛ املای واژه را بررسی کنید.');
  const posRaw = str(r?.pos).replace(/\s*\(.*\)\s*$/, '').toLowerCase();
  const lvl = str(r?.lvl).toUpperCase();
  const res: Lookup = {
    de,
    art,
    fa,
    en: str(r?.en).toLowerCase(),
    lvl: /^(A1|A2|B1|B2|C1|C2)$/.test(lvl) ? lvl : '',
    pos: POS_FA[posRaw] || ''
  };
  // de.wiktionary (رایگان): آرتیکل و نوع واژه را تأیید/اصلاح می‌کند و تعریف آلمانی می‌آورد
  const wk = await wiktEntry(de, { art, kind: KIND_OF[res.pos] }).catch(() => null);
  if (wk) {
    if (wk.kind === 'noun' && wk.art) res.art = wk.art;
    if (POS_OF_KIND[wk.kind]) res.pos = POS_OF_KIND[wk.kind];
    if (wk.defs[0]) res.def = wk.defs[0].length > 170 ? wk.defs[0].slice(0, 167) + '…' : wk.defs[0];
  }
  if (CACHE.size >= CACHE_MAX) CACHE.delete(CACHE.keys().next().value as string);
  CACHE.set(key, res);
  saveExplain('word2', [q], res);
  return res;
}

/** انتخاب خودکار دسته با یک پرسش کوچک (فقط وقتی «سریع» و دسته انتخاب نشده) */
async function pickCategory(r: Lookup, words: Word[]): Promise<string> {
  const cats = getDynamicCategories(words);
  try {
    const text = await generateWithGemini(
      `Choose the single best category for the German word "${r.art ? r.art + ' ' : ''}${r.de}" (Persian: "${r.fa}").\nCategories:\n${cats.map(c => '- ' + c).join('\n')}\nReply ONLY a JSON array: [{"cat":"exact category name from the list"}]`,
      { timeoutMs: 12000, retries: 0, lean: true }
    );
    return matchCat(str((parseAI(text)[0] as any)?.cat), words) || '';
  } catch {
    return ''; // دستهٔ پیش‌فرض برنامه جایگزین می‌شود
  }
}

interface Props {
  query: string;
  words: Word[];
  onClose: () => void;
  onSaveWord: (data: Partial<Word>, isEdit: boolean) => void;
  onSelectWord: (w: Word) => void;
  /** دستهٔ پیشنهادی (فقط اگر در فهرست دسته‌ها باشد پیش‌انتخاب می‌شود) */
  defaultCat?: string;
  /** جملهٔ دور واژه (اگر باشد دکمهٔ «ترجمهٔ کل جمله» نشان داده می‌شود) */
  sentence?: string;
  onTranslateSentence?: (sentence: string) => void;
}

export const QuickTranslatePopup: React.FC<Props> = ({ query, words, onClose, onSaveWord, onSelectWord, defaultCat, sentence, onTranslateSentence }) => {
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [result, setResult] = useState<Lookup | null>(null);
  const [errMsg, setErrMsg] = useState('');
  const [cat, setCat] = useState(() => (defaultCat && getCategories(words).some(([c]) => c === defaultCat) ? defaultCat : '')); // '' = خودکار
  const [busy, setBusy] = useState<Depth | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [videoOpen, setVideoOpen] = useState(false);
  /** مصدر فعل جداشدنی، اگر واژهٔ لمس‌شده بخشی از آن باشد */
  const [sepVerb, setSepVerb] = useState('');
  const wordsRef = useRef(words);
  wordsRef.current = words;

  useEffect(() => {
    let alive = true;
    setStatus('loading');
    setErrMsg('');
    setSepVerb('');
    const show = (target: string) => {
      // واژه از قبل در کتابخانه است؟ → اطلاعات خودش نمایش داده می‌شود و هیچ پرسشی به هوش مصنوعی نمی‌رود
      const own = findExactWord(target, '', wordsRef.current);
      if (own) {
        setResult({ de: own.de, art: own.art || '', fa: own.fa || '', en: own.en || '', lvl: own.lvl || '', pos: '' });
        setStatus('ready');
        return;
      }
      wiktPrefetch(target); // همزمان با هوش مصنوعی در پس‌زمینه
      lookupWord(target.trim())
        .then(r => { if (alive) { setResult(r); setStatus('ready'); } })
        .catch((e: any) => { if (alive) { setErrMsg(e?.message || 'ترجمه سریع ناموفق بود.'); setStatus('error'); } });
    };
    if (mayBeSeparable(query, sentence)) {
      // اول معلوم می‌شود فعل جداشدنی است یا نه؛ اگر پرسش ناموفق بود همان واژه ترجمه می‌شود
      resolveSeparable(query, sentence!)
        .catch(() => null)
        .then(s => { if (alive) { setSepVerb(s?.lemma || ''); show(s?.lemma || query); } });
    } else show(query);
    return () => { alive = false; };
  }, [query, sentence, attempt]);

  const categories = useMemo(() => {
    const set = new Set<string>(getDynamicCategories(words));
    getCategories(words).forEach(([c]) => set.add(c));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fa'));
  }, [words]);

  const existing = result ? findExactWord(result.de, result.art, words) : null;

  const add = async (depth: Depth) => {
    if (!result || busy) return;
    if (findExactWord(result.de, result.art, wordsRef.current)) {
      showToast('این واژه از قبل در کتابخانه وجود دارد.', true);
      return;
    }
    setBusy(depth);
    try {
      let raw: any;
      const wikiE = await wiktEntry(result.de, { art: result.art, kind: KIND_OF[result.pos] }).catch(() => null);
      if (depth === 'light') {
        raw = { de: result.de, art: result.art, fa: result.fa, en: result.en, lvl: result.lvl, pos: result.pos };
        applyWiktFacts(raw, wikiE, result.de); // جمع/Präteritum/Perfekt/Komparativ رایگان از ویکی‌واژه
        raw.cat = cat || (await pickCategory(result, wordsRef.current));
      } else {
        const prompt = depth === 'full'
          ? AIP(result.de, wordsRef.current, cat || undefined)
          : buildSinglePromptDepth(result.de, wordsRef.current, 'mid', cat || undefined);
        const text = await generateWithGemini(prompt + wiktFactsPrompt(wikiE, depth), { timeoutMs: 45000, retries: 1 });
        raw = parseAI(text)[0];
        if (!raw || !str(raw.de)) throw new Error('پاسخ هوش مصنوعی خالی بود؛ دوباره امتحان کنید.');
        applyWiktFacts(raw, wikiE, result.de);
        if (!str(raw.fa)) raw.fa = result.fa;
      }
      const { ws, errs } = aiToIMP([raw], wordsRef.current, cat || undefined);
      const w = ws[0];
      if (!w) throw new Error(errs[0] || 'ساخت واژه ناموفق بود.');
      if (findExactWord(w.de, w.art, wordsRef.current)) {
        showToast('این واژه از قبل در کتابخانه وجود دارد.', true);
        return;
      }
      onSaveWord({ ...w, needsFull: depth !== 'full', fullAt: depth === 'full' ? Date.now() : undefined, midAt: depth === 'mid' ? Date.now() : undefined }, false);
      onClose();
    } catch (e: any) {
      showToast(e?.message || 'افزودن واژه ناموفق بود.', true);
    } finally {
      setBusy(null);
    }
  };

  const DEPTHS: { id: Depth; label: string; hint: string }[] = [
    { id: 'light', label: 'سریع', hint: 'فقط معنی، آرتیکل و سطح' },
    { id: 'mid', label: 'نیمه', hint: 'جمع و نوع واژه هم' },
    { id: 'full', label: 'کامل', hint: 'پروفایل کامل با مثال‌ها' }
  ];

  /** مثال‌های بیشتر: واژهٔ کتابخانه با شناسهٔ خودش، واژهٔ تازه به‌صورت موقت */
  const moreExamples = () => {
    if (!result) return;
    openMoreExamples(existing ? existing.id : {
      id: `tmp:${result.de}`, de: result.de, art: result.art, fa: result.fa, pos: result.pos, lvl: result.lvl, ex: '', ex2: ''
    } as Word);
  };

  const headBtn = 'w-9 h-9 rounded-full flex items-center justify-center bg-slate-100 dark:bg-sunken text-primary hover:bg-slate-200 disabled:opacity-40';

  return (
    <ModalBackdrop
      className="flex items-end sm:items-center justify-center bg-black/60 p-3"
      role="dialog"
      aria-modal="true"
      aria-label="ترجمه سریع"
      onClose={() => { if (!busy) onClose(); }}
    >
      <div
        dir="rtl"
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-md max-h-[90vh] overflow-y-auto bg-card border border-line rounded-2xl p-5 pt-14 shadow-lg space-y-4"
      >
        {/* بالا سمت چپ: خروج، تلفظ، ویدیو، مثال‌های بیشتر */}
        <div dir="ltr" className="absolute top-3 left-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={!!busy}
            aria-label="بستن"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-100 dark:bg-sunken text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-sunken disabled:opacity-40"
          >
            <X size={18} />
          </button>
          {status === 'ready' && result && (
            <>
              <button type="button" title="تلفظ واژه" aria-label="تلفظ واژه" data-no-lookup onClick={() => void speak(result.art ? `${result.art} ${result.de}` : result.de)} className={headBtn}>
                <Volume2 size={18} />
              </button>
              <button type="button" title="در ویدیو بشنو" aria-label="در ویدیو بشنو" data-no-lookup onClick={() => setVideoOpen(true)} disabled={!!busy} className={headBtn}>
                <CirclePlay size={18} />
              </button>
              <button type="button" title="مثال‌های بیشتر" aria-label="مثال‌های بیشتر" data-no-lookup onClick={moreExamples} disabled={!!busy} className={headBtn}>
                <BookPlus size={18} />
              </button>
            </>
          )}
        </div>

        {/* واژه و ترجمه */}
        <div className="rounded-2xl border border-line bg-slate-50 dark:bg-sunken p-4 text-center min-h-[96px] flex flex-col items-center justify-center">
          {status === 'loading' && (
            <div className="text-sm text-muted">
              <span className="inline-block animate-spin mr-1">⏳</span> در حال ترجمه «{query.trim()}»…
            </div>
          )}
          {status === 'error' && (
            <div className="space-y-2">
              <div className="text-sm text-red-600 dark:text-red-400">{errMsg}</div>
              <button
                type="button"
                onClick={() => setAttempt(a => a + 1)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-sunken text-slate-800 dark:text-slate-100"
              >
                🔄 تلاش دوباره
              </button>
            </div>
          )}
          {status === 'ready' && result && (
            <>
              <div dir="ltr" className="text-2xl font-extrabold font-sans text-slate-900 dark:text-slate-50 break-words">
                {result.art && <span className={`inline-block px-2.5 py-0.5 rounded-lg font-bold text-xl mr-2 align-middle ${articleColorClass(result.art, { de: result.de, art: result.art, pl: '' })}`}>{result.art}</span>}
                {result.de}
              </div>
              {sepVerb && <div className="mt-1 text-xs font-bold text-primary">فعل جداشدنی (<bdi dir="ltr">{query}</bdi> در این جمله)</div>}
              {/* خط ۱: ترجمهٔ فارسی */}
              <div className="mt-1.5 text-lg font-bold text-slate-800 dark:text-slate-100">{result.fa}</div>
              {/* خط ۲: معادل انگلیسی */}
              {result.en && <div dir="ltr" className="mt-1 text-base font-bold font-sans text-slate-600 dark:text-slate-300 break-words">{result.en}</div>}
              {/* خط ۳: نوع واژه و سطح */}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-2xs">
                {result.pos && <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-sunken text-slate-700 dark:text-slate-200">{result.pos}</span>}
                {result.lvl && <span className="px-2 py-0.5 rounded-full bg-orange-200 dark:bg-orange-500/20 text-orange-900 dark:text-orange-200">{result.lvl}</span>}
              </div>
              {result.def && <div dir="ltr" className="mt-2 text-xs text-muted font-sans leading-5 px-2">{result.def}</div>}
            </>
          )}
        </div>

        {/* ترجمهٔ کل جمله (مخصوص گوشی: بدون نیاز به انتخاب دستی) */}
        {sentence && onTranslateSentence && sentence.trim().split(/\s+/).length >= 2 && sentence.trim().toLocaleLowerCase('de') !== query.trim().toLocaleLowerCase('de') && (
          <button
            type="button"
            onClick={() => onTranslateSentence(sentence)}
            disabled={!!busy}
            className="w-full py-2.5 px-3 rounded-xl text-sm font-bold bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900/60 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 dark:hover:bg-indigo-950/50 disabled:opacity-50 active:scale-[.99]"
          >
            📝 ترجمهٔ کل جمله
            <span dir="ltr" className="block mt-0.5 text-2xs font-normal font-sans opacity-80 truncate">{sentence}</span>
          </button>
        )}

        {/* افزودن به واژگان */}
        {status === 'ready' && result && (
          existing ? (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-sm space-y-2">
              <div className="font-bold text-emerald-800 dark:text-emerald-200">این واژه از قبل در واژگان شماست.</div>
              <button
                type="button"
                onClick={() => { onClose(); onSelectWord(existing); }}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white"
              >
                مشاهدهٔ پروفایل «{existing.art ? existing.art + ' ' : ''}{existing.de}»
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="font-bold text-sm text-slate-800 dark:text-slate-100">➕ افزودن به واژگان</div>
              <CategoryMultiSelect options={categories.map(c => ({ value: c, label: c }))}
  single={{ value: cat, onSelect: setCat, extra: [{ value: '', label: '🤖 دسته: خودکار (انتخاب هوشمند)' }] }} disabled={!!busy} />
              <div className="grid grid-cols-3 gap-2">
                {DEPTHS.map(d => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => void add(d.id)}
                    disabled={!!busy}
                    title={d.hint}
                    className={`py-2.5 px-1 rounded-xl text-xs font-bold disabled:opacity-50 flex flex-col items-center gap-0.5 ${COMPLETION_BTN[d.id]}`}
                  >
                    {busy === d.id ? <span className="inline-block animate-spin">⏳</span> : <span className="flex items-center gap-1"><CompletionIcon depth={d.id} size={14} />{d.label}</span>}
                  </button>
                ))}
              </div>
            </div>
          )
        )}
      </div>
      {videoOpen && result && <YouGlishModal query={result.de} onClose={() => setVideoOpen(false)} />}
    </ModalBackdrop>
  );
};