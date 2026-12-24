import { LevelChips } from '../components/LevelChips';
import { useNavReport, useNavTarget } from '../utils/navBus';
import { isPluralWord } from '../utils/pluralWord';
import { VipStar } from '../components/VipStar';
import { ConjSearch } from '../components/ConjSearch';
import { getExplain, saveExplain } from '../utils/aiCache';
import { findByVerbForm } from '../utils/verbFormSearch';
import { CompletionIcon, COMPLETION_BTN } from '../components/CompletionIcon';
import { isMidFilled, isFullDone } from '../utils/completion';
import React, { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import { packColumns, pagesFromColumns } from '../utils/printLayout';
import { Word, WordStatus } from '../types';
import { addExtraCat, removeExtraCat, renameExtraCat, getCategories, resolveCat, isLeech, isVerbPos } from '../utils/storage';
import { statusOf, STATUS_SHORT, STATUS_BADGE, WORD_STATUSES } from '../utils/wordStatus';
import { AIP, FA_RULE, generateWithGemini, parseAI, aiToIMP, quickTranslateWithGemini, buildSinglePromptDepth } from "../utils/ai";
import { withStructureLine } from '../utils/vocabMerge';
import { wiktEntry, wiktFactsPrompt, applyWiktFacts, wiktPrefetch } from '../utils/wiktionary';
import { VerbPhrase, headVPFor } from '../components/VerbPhrase';
import { bareHead, bareHeadNoPrep, hasHeadAnnotation } from '../data/verbPrep';
import { copyText } from '../utils/clipboard';
import { IconBtn } from '../components/IconBtn';
import { WordCompareModal } from '../components/WordCompareModal';
import { X, Save, HelpCircle, Eye, EyeOff, Printer, Camera, Network } from 'lucide-react';
import { familyIndexOf, buildWordFamilies } from '../utils/wordFamily';
import { ImageCropper } from '../components/ImageCropper';
import { PrintPreview, prG, prFa, toFa } from '../components/trainerUI';
// درخواست کاربر ۳: تب خانواده واژگان
import { WordFamiliesView } from '../components/WordFamiliesView';
const VocabCoverage = React.lazy(() => import('../components/VocabCoverage').then(m => ({ default: m.VocabCoverage })));
import { QuickAddPopup, QuickAddTarget } from '../components/QuickAddPopup';
import { DictSuggestions } from '../components/DictSuggestions';
import { GermanKeysField } from '../components/GermanKeysField';
import { QuickTranslatePopup, findExactWord } from '../components/QuickTranslatePopup';

import { ModalBackdrop } from '../components/ModalBackdrop';
// Match a vocabulary entry after Unicode normalization, whitespace cleanup, and case folding.
const duplicateKey = (value: string) =>
  (value || '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('de');

// ترتیب سطوح CEFR برای مرتب‌سازی بر اساس سطح (واژهٔ بدون سطح → آخر لیست)
const LVL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// طیف رنگی چیپ سطح: نارنجی کمرنگ (A1) تا نارنجی خیلی پررنگ (C2)؛ در حالت تیره با شفافیت صعودی
const LVL_COLORS: Record<string, string> = {
  A1: 'bg-orange-100 text-orange-800 dark:bg-orange-500/10 dark:text-orange-200',
  A2: 'bg-orange-200 text-orange-900 dark:bg-orange-500/20 dark:text-orange-200',
  B1: 'bg-orange-300 text-orange-900 dark:bg-orange-500/30 dark:text-orange-100',
  B2: 'bg-orange-400 text-orange-950 dark:bg-orange-500/50 dark:text-orange-50',
  C1: 'bg-orange-600 text-white dark:bg-orange-500/70 dark:text-white',
  C2: 'bg-orange-800 text-white dark:bg-orange-500/90 dark:text-white'
};

const parseGermanEntry = (input: string, selectedArt = ''): { de: string; art: string } => {
  const value = duplicateKey(input);
  const match = /^(der|die|das)\s+(.+)$/i.exec(value);
  const chosenArt = duplicateKey(selectedArt);
  return {
    de: match ? duplicateKey(match[2]) : value,
    art: match ? match[1].toLowerCase() : (['der', 'die', 'das'].includes(chosenArt) ? chosenArt : '')
  };
};

// ───────── اسم ↔ فعل هم‌ریشه (essen / das Essen) ─────────
type WordKind = 'noun' | 'verb';

/** true = هر واژهٔ شبیه مصدر که هیچ‌کدام از دو شکلش در کتابخانه نیست، «اسم یا فعل؟» می‌پرسد.
 *  false = فقط واژه‌های داخل ambiguityMap (essen، lachen، lesen، …) می‌پرسند. */
const ASK_NOUN_OR_VERB_FOR_ALL_INFINITIVES = false;

const INF_RE = /^[\p{L}]{2,}(?:en|ln|rn)$/iu;

const isVerbWord = (w: Word) => isVerbPos(w.pos);
const isNounWord = (w: Word) => !isVerbPos(w.pos) && (!!w.art || /(اسم|nomen|noun)/i.test(w.pos || ''));

/** لمّای تک‌واژه‌ای بدون آرتیکل، sich و «+A»؛ عبارت چندکلمه‌ای (غیر از فعل با حرف اضافه) → '' */
const pairLemma = (input: string): string => {
  const raw = duplicateKey(input);
  const annotated = /^sich\s/.test(raw) || raw.includes('+');
  let s = raw.replace(/^(der|die|das)\s+/, '').replace(/^sich\s+/, '').replace(/\s*\+.*$/, '').trim();
  if (annotated && s.includes(' ')) s = s.split(' ')[0];
  return s.includes(' ') ? '' : s;
};

/** نوع واژهٔ تایپ‌شده: آرتیکل/حرف بزرگ → اسم؛ sich یا +A یا حرف کوچکِ شبیه مصدر → فعل؛ نامشخص → null */
const typedKind = (input: string, selectedArt = ''): WordKind | null => {
  const raw = (input || '').normalize('NFC').trim();
  if (/^(der|die|das)\s+/i.test(raw) || ['der', 'die', 'das'].includes(duplicateKey(selectedArt))) return 'noun';
  if (/^sich\s/i.test(raw) || raw.includes('+')) return 'verb';
  if (!INF_RE.test(pairLemma(raw))) return null;
  return /^[A-ZÄÖÜ]/.test(raw) ? 'noun' : 'verb';
};

const findNounVerbPair = (input: string, selectedArt: string, words: Word[], excludeId?: string | null) => {
  const lemma = pairLemma(input);
  if (!lemma) return null;
  const pool = words.filter(w => w.id !== excludeId);
  const noun = pool.find(w => isNounWord(w) && pairLemma(w.de) === lemma) || null;
  const verb = pool.find(w => isVerbWord(w) && pairLemma(w.de) === lemma) || null;
  return { lemma, kind: typedKind(input, selectedArt), noun, verb };
};

const findExistingDuplicate = (input: string, selectedArt: string, words: Word[], excludeId?: string | null): Word | null => {
  const target = parseGermanEntry(input, selectedArt);
  if (!target.de) return null;
  const tKind = typedKind(input, selectedArt);
  return words.find(word => {
    if (excludeId && word.id === excludeId) return false;
    const existing = parseGermanEntry(word.de, word.art);
    if (existing.de !== target.de) return false;
    // essen (فعل) و das Essen (اسم) دو واژهٔ جدا هستند، نه تکراری
    if (tKind) {
      const eKind: WordKind | null = isVerbWord(word) ? 'verb' : isNounWord(word) ? 'noun' : null;
      if (eKind && eKind !== tKind) return false;
    }
    return !target.art || !existing.art || existing.art === target.art;
  }) || null;
};

export const LIB_TABS = [
  { id: 'list', icon: '📚', label: 'لیست واژگان' },
  { id: 'conj', icon: '🔤', label: 'صرف فعل' },
  { id: 'families', icon: '🌐', label: 'خانواده واژگان' },
  { id: 'add', icon: '➕', label: 'افزودن تکی' },
  { id: 'group', icon: '📦', label: 'افزودن گروهی' },
  { id: 'compare', icon: '⚖️', label: 'مقایسه لغت‌ها' },
  { id: 'manage', icon: '🗂', label: 'مدیریت گروهی' },
  { id: 'catmgr', icon: '📁', label: 'مدیریت دسته' },
  { id: 'quality', icon: '✅', label: 'کنترل کیفیت' },
  { id: 'dups', icon: '🔍', label: 'تکراری‌ها و مشابه' },
  { id: 'cover', icon: '🎯', label: 'پوشش واژگان' },
] as const;

interface VocabularyViewProps {
  words: Word[];
  /** آستانهٔ خطای واژهٔ سخت از تنظیمات (leechN) — فاز ۵: به‌جای عدد ثابت ۴ */
  leechN?: number;
  editingWordId: string | null;
  onSetEditingWordId: (id: string | null) => void;
  onSaveWord: (wordData: Partial<Word>, isEdit: boolean) => void;
  /** تکمیل کامل/نیمهٔ فعل در تب «صرف فعل» (همان جستجوی صرف فعل تمرینات) */
  onCompleteWord?: (updated: Word) => void;
  onDeleteWord: (word: Word) => void;
  onRenameCategory: (oldCat: string, newCat: string) => void;
  onDeleteCategory: (cat: string) => void;
  onSelectWord: (word: Word) => void;
  /** آیا پروفایل واژه (WordDetailModal) باز است؟ — برای بازگشت به کارت خانواده بعد از ویرایش */
  isWordProfileOpen?: boolean;
  onOpenWordManager: () => void;
  onOpenGroupImport: () => void;
  openCatMgrSignal?: number;
  openDupSignal?: number;
  /** called after the signal was consumed, so a later re-mount does not jump to the tab again */
  onDupSignalHandled?: () => void;
  renderDuplicates?: (close: () => void) => React.ReactNode;
  onAddWords?: (ws: Partial<Word>[]) => number;
  renderGroupImport?: (close: () => void) => React.ReactNode;
  renderManager?: (close: () => void) => React.ReactNode;
  renderQuality?: (close: () => void) => React.ReactNode;
  onOpenDuplicateDetector?: () => void;
  onOpenQualityModal?: () => void;
  onOpenHelp: (topic: string) => void;
  onShowToast: (msg: string, isErr?: boolean) => void;
  /** حالت «پنجرهٔ افزودن واژه»: فقط فرم افزودن (بدون نوار تب‌ها و لیست) — از AddWordHost استفاده می‌شود */
  addOnly?: boolean;
  /** مقدار اولیهٔ فرم در حالت addOnly (واژه/آرتیکل/معنی/مثال/دسته/سطح) */
  initialDraft?: Partial<Word>;
  /** بعد از ذخیره یا انصراف در حالت addOnly صدا زده می‌شود */
  onAddClose?: () => void;
}

/**
 * FitPrintList — فهرست چاپی واژه‌ها با «shrink to fit» و انتخاب خودکار بهترین چیدمان A4.
 *  • columns=1 / 2 / 'auto'. در حالت auto هر دو چیدمان (تک‌ستونه و دوستونه) روی عرض واقعی A4 «اندازه‌گیری» می‌شوند
 *    و بهترین انتخاب می‌شود: کمترین تعداد برگه ← بزرگ‌ترین فونت (کمترین shrink) ← ترجیح prefer در حالت مساوی.
 *  • دو ستون را خودمان می‌چینیم (نه CSS multi-column که در سافاری iOS هنگام چاپ به یک ستون می‌ریخت)؛ آخرین برگه بالانس می‌شود.
 *  • فونت تا minScale کوچک می‌شود؛ اگر بازهم جا نشد، متن به برگه‌های بعد می‌رود.
 */
const PRINT_FIT_HEIGHT = 940;
const PRINT_FIT_WIDTH = '184mm';
const PRINT_COL_WIDTH = 'calc((184mm - 8mm - 1px) / 2)';

interface FitPlan { cols: 1 | 2; scale: number; pages: number; layout: number[][][] | null }

const FitPrintList: React.FC<{ columns: 1 | 2 | 'auto'; prefer?: 1 | 2; minScale: number; deps: string; items: React.ReactNode[] }> = ({ columns, prefer = 2, minScale, deps, items }) => {
  const m1 = useRef<HTMLOListElement | null>(null); // نسخهٔ پنهان با عرض کامل (تک‌ستونه)
  const m2 = useRef<HTMLOListElement | null>(null); // نسخهٔ پنهان با عرض یک ستون (دوستونه)
  const [plan, setPlan] = useState<FitPlan>({ cols: columns === 1 ? 1 : 2, scale: 1, pages: 1, layout: null });
  const [tick, setTick] = useState(0);
  // فونت فارسی دیر لود شود ارتفاع‌ها عوض می‌شود → یک بار بعد از آماده‌شدن فونت‌ها دوباره بچین
  useLayoutEffect(() => {
    try { (document as unknown as { fonts?: { ready: Promise<unknown> } }).fonts?.ready.then(() => setTick(t => t + 1)); } catch { /* ignore */ }
  }, []);
  useLayoutEffect(() => {
    const e1 = m1.current, e2 = m2.current;
    if (!e1 || !e2) return;
    // بهینه‌سازی: اول کمترین تعداد برگهٔ ممکن (در کفِ minScale) پیدا می‌شود؛ بعد بزرگ‌ترین فونتی که همان تعداد برگه را نگه دارد
    const stepDown = (sc: number) => Math.max(minScale, Math.round((sc - 0.03) * 100) / 100);
    const planOne = (): FitPlan => {
      const pagesAt = (sc: number) => { e1.style.setProperty('--pc-s', String(sc)); return Math.max(1, Math.ceil(e1.scrollHeight / PRINT_FIT_HEIGHT)); };
      const pmin = pagesAt(minScale);
      let sc = 1, g = 0;
      while (pagesAt(sc) > pmin && sc > minScale && g++ < 40) sc = stepDown(sc);
      e1.style.setProperty('--pc-s', String(sc));
      return { cols: 1, scale: sc, pages: pagesAt(sc), layout: null };
    };
    const planTwo = (): FitPlan => {
      const hs = () => Array.from(e2.children).map(li => (li as HTMLElement).getBoundingClientRect().height);
      const colsAt = (sc: number) => { e2.style.setProperty('--pc-s', String(sc)); return packColumns(hs(), PRINT_FIT_HEIGHT); };
      const pmin = Math.ceil(colsAt(minScale).length / 2);
      let sc = 1, g = 0;
      while (Math.ceil(colsAt(sc).length / 2) > pmin && sc > minScale && g++ < 40) sc = stepDown(sc);
      const cols = colsAt(sc);
      const layout = pagesFromColumns(cols, hs());
      return { cols: 2, scale: sc, pages: Math.max(1, layout.length), layout };
    };
    if (columns === 1) { setPlan(planOne()); return; }
    if (columns === 2) { setPlan(planTwo()); return; }
    const a = planOne(), b = planTwo();
    const aBetter = a.pages !== b.pages ? a.pages < b.pages : a.scale !== b.scale ? a.scale > b.scale : prefer === 1;
    setPlan(aBetter ? a : b);
  }, [columns, prefer, minScale, deps, items.length, tick]);

  const vars = { ['--pc-s' as never]: String(plan.scale) } as React.CSSProperties;
  const plain: React.CSSProperties = { listStyle: 'none', margin: 0, padding: 0 };
  const hidden = (w: string): React.CSSProperties => ({ ...plain, ...vars, position: 'absolute', left: '-99999px', top: 0, width: w, visibility: 'hidden', pointerEvents: 'none' });
  return (
    <>
      <style>{'@media print { .pc-measure { display: none !important; } }'}</style>
      {plan.cols === 1 || !plan.layout ? (
        <ol style={{ ...plain, ...vars }}>{items}</ol>
      ) : (
        <div style={vars}>
          {plan.layout.map((cols, pi) => (
            <div
              key={pi}
              style={{ display: 'flex', direction: 'ltr', gap: '4mm', alignItems: 'flex-start', ...(pi > 0 ? { breakBefore: 'page', pageBreakBefore: 'always' } : {}) }}
            >
              {cols.map((idxs, ci) => (
                <React.Fragment key={ci}>
                  {ci === 1 && <div style={{ width: 1, alignSelf: 'stretch', background: '#e2e8f0', flex: '0 0 1px' }} />}
                  <ol style={{ ...plain, flex: '1 1 0', minWidth: 0 }}>{idxs.map(i => items[i])}</ol>
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>
      )}
      {/* نسخه‌های پنهان فقط برای اندازه‌گیری (در چاپ حذف می‌شوند) */}
      <ol ref={m1} className="pc-measure" aria-hidden="true" style={hidden(PRINT_FIT_WIDTH)}>{items}</ol>
      <ol ref={m2} className="pc-measure" aria-hidden="true" style={hidden(PRINT_COL_WIDTH)}>{items}</ol>
    </>
  );
};

interface PrintOpts { ex: boolean; syn: boolean; ant: boolean }
const listOf = (s?: string): string[] => String(s || '').split(/[,;،|]/).map(x => x.trim()).filter(Boolean);

export const VocabularyView: React.FC<VocabularyViewProps> = ({
  words,
  leechN = 4,
  editingWordId,
  onSetEditingWordId,
  onSaveWord,
  onCompleteWord,
  onDeleteWord,
  onRenameCategory,
  onDeleteCategory,
  onSelectWord,
  isWordProfileOpen = false,
  onOpenWordManager,
  onOpenGroupImport,
  openCatMgrSignal,
  openDupSignal,
  onDupSignalHandled,
  renderDuplicates,
  onAddWords,
  renderGroupImport,
  renderManager,
  renderQuality,
  onOpenDuplicateDetector,
  onOpenQualityModal,
  onOpenHelp,
  onShowToast,
  addOnly = false,
  initialDraft,
  onAddClose
}) => {
  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  // تیک «در مترادف‌ها هم جستجو شود؟» — پیش‌فرض خاموش: جستجو فقط در آلمانی/فارسی/انگلیسی (درخواست کاربر)
  const [searchSyn, setSearchSyn] = useState(false);
  // ترجمهٔ سریع از داخل جستجو (پاپ‌اپ)
  const [qtOpen, setQtOpen] = useState(false);
  const [filterArt, setFilterArt] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterWStatus, setFilterWStatus] = useState<'all' | WordStatus>('all'); // فاز ۱: فیلتر فعال/دریافتی/کاندید
  const [filterLvl, setFilterLvl] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<'de' | 'lvl' | 'added' | 'hard' | 'due'>('de');

  // Category open accordion
  const [openCat, setOpenCat] = useState<string | null>(null);
  const [catsVer, setCatsVer] = useState(0);
  const [catMgrNew, setCatMgrNew] = useState('');
  // تغییر نام درون‌خطی + مودال تأیید حذف سفارشی (جایگزین prompt/confirm مرورگر که در حالت webapp کار نمی‌کنند)
  const [renamingCat, setRenamingCat] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [catDeleteTarget, setCatDeleteTarget] = useState<string | null>(null);
  const [catMergePending, setCatMergePending] = useState<{ from: string; to: string } | null>(null);
  const [flatView, setFlatView] = useState(false);
  React.useEffect(() => { if (openCatMgrSignal) setTab('catmgr'); }, [openCatMgrSignal]);
  React.useEffect(() => { if (openDupSignal) { setTab('dups'); onDupSignalHandled?.(); } }, [openDupSignal]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [collapsedInSearch, setCollapsedInSearch] = useState<Set<string>>(new Set());

  // Translation visibility map for compact word previews
  // بازگردانی قابلیت قدیمی چشم: با زدن چشم، ترجمهٔ فارسی همان‌جا در ردیف دیده می‌شود (بدون باز کردن پروفایل واژه)
  const [visFa, setVisFa] = useState<Record<string, boolean>>({});

  // درخواست کاربر: چاپ هر دسته با پرینت‌پیش‌نمایش مشترک — عنوان = نام دسته، صفحهٔ پرسش با واژه/حالت/ترجمه/مثال کوتاه، صفحهٔ پاسخنامه با ترجمهٔ هر دو مثال
  const [printCat, setPrintCat] = useState<{ cat: string; words: Word[]; opts: PrintOpts } | null>(null);
  /** پنجرهٔ انتخاب محتوای چاپ: مثال / مترادف / متضاد (هر کدام تیک داشت در چاپ می‌آید؛ آخرین انتخاب ذخیره می‌شود) */
  const [printAsk, setPrintAsk] = useState<{ cat: string; words: Word[] } | null>(null);
  const [printOpts, setPrintOpts] = useState<PrintOpts>(() => {
    try { const o = JSON.parse(localStorage.getItem('wb_print_opts') || '{}'); return { ex: !!o.ex, syn: !!o.syn, ant: !!o.ant }; } catch { return { ex: false, syn: false, ant: false }; }
  });
  /** کوتاه‌ترین مثال از دو مثال واژه را انتخاب می‌کند (درخواست کاربر: مثال کوتاه‌تر در برگهٔ پرسش) */
  const shorterExample = (w: Word): { de: string; fa: string } => {
    const a = (w.ex || '').trim();
    const b = (w.ex2 || '').trim();
    if (a && b) return a.length <= b.length ? { de: a, fa: (w.exFa || '').trim() } : { de: b, fa: (w.ex2Fa || '').trim() };
    if (a) return { de: a, fa: (w.exFa || '').trim() };
    if (b) return { de: b, fa: (w.ex2Fa || '').trim() };
    return { de: '', fa: '' };
  };
  /** سر واژه برای چاپ: آرتیکل + واژه، یا فعل با حرف اضافه/حالت */
  const printHead = (w: Word) => {
    const vp = headVPFor(w);
    return (
      <>
        {w.art ? <span className="text-slate-700">{w.art} </span> : null}
        {vp ? (
          <span className="font-sans">
            {vp.verb} <span className="text-primary">{vp.prep}</span> <span className="text-[#b45309]">+{vp.kase}</span>
          </span>
        ) : (
          <span className="font-sans">{w.de}</span>
        )}
      </>
    );
  };
  // اندازه‌ها با --pc-s (ضریب shrink-to-fit) مقیاس می‌شوند
  const pcF = (px: number) => `calc(${px}px * var(--pc-s, 1))`;
  /** یک خط «آلمانی چپ | فارسی راست»: direction:ltr روی ردیف لازم است چون برگهٔ چاپ RTL است و flex اولین عنصر را راست می‌گذارد */
  const lr = (de: React.ReactNode, fa: React.ReactNode, deStyle: React.CSSProperties, faStyle: React.CSSProperties, deCls = '', faCls = '') => (
    <div style={{ display: 'flex', direction: 'ltr', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
      <span style={prG({ flex: '1 1 0', minWidth: 0, ...deStyle })} className={deCls}>{de}</span>
      {fa ? <span style={prFa({ flex: '0 1 auto', maxWidth: '46%', ...faStyle })} className={faCls}>{fa}</span> : null}
    </div>
  );
  /** یک واژه در چاپ: خط اول واژه + ترجمه؛ سپس (بسته به تیک‌ها) مترادف، متضاد، مثال — هر کدام «آلمانی چپ | فارسی راست» */
  const renderPrintItem = (w: Word, i: number, o: PrintOpts) => {
    const syn = o.syn ? listOf(w.syn) : [];
    const ant = o.ant ? listOf(w.ant) : [];
    const ex = o.ex ? shorterExample(w) : { de: '', fa: '' };
    const extra = syn.length > 0 || ant.length > 0 || !!ex.de;
    const sub = { paddingLeft: pcF(9) } as React.CSSProperties;
    return (
      <li key={w.id} style={{ lineHeight: 1.3, padding: `${pcF(1)} 0 ${pcF(extra ? 3 : 1)}`, borderBottom: '0.5px dotted #cbd5e1' }}>
        {lr(
          <><span className="text-slate-500 font-normal">{i + 1}. </span>{printHead(w)}</>,
          w.fa, { fontSize: pcF(11) }, { fontSize: pcF(10.5) }, 'font-bold', 'text-slate-600'
        )}
        {syn.length > 0 && <div style={sub}>{lr(<><span className="text-sky-700 font-bold">≈ </span>{syn.join(', ')}</>, (w.synFa || '').trim(), { fontSize: pcF(10) }, { fontSize: pcF(9.5) }, 'text-slate-700', 'text-slate-500')}</div>}
        {ant.length > 0 && <div style={sub}>{lr(<><span className="text-rose-700 font-bold">≠ </span>{ant.join(', ')}</>, (w.antFa || '').trim(), { fontSize: pcF(10) }, { fontSize: pcF(9.5) }, 'text-slate-700', 'text-slate-500')}</div>}
        {ex.de && <div style={sub}>{lr(ex.de, ex.fa, { fontSize: pcF(10) }, { fontSize: pcF(9.5) }, 'italic text-slate-700', 'text-slate-500')}</div>}
      </li>
    );
  };

  // Add / Edit form state
  const isEditing = !!editingWordId;
  const editingWord = isEditing ? words.find(w => w.id === editingWordId) : null;
  // Tabs: list / add (also edit) / group import / compare / manage / quality / families — all shown inline, no popups
  // درخواست کاربر ۳: تب جدید «خانواده واژگان»
  const [tab, setTab] = useState<'list' | 'add' | 'group' | 'compare' | 'manage' | 'catmgr' | 'quality' | 'dups' | 'families' | 'cover' | 'conj'>(() => {
    if (isEditing || addOnly) return 'add';
    // باز کردن مستقیم یک زیرتب از تب «جستجو» (کلید پس از مونت پاک می‌شود)
    try {
      const r = sessionStorage.getItem('wb_lib_open_tab');
      if (r && ['list', 'add', 'group', 'compare', 'manage', 'catmgr', 'quality', 'dups', 'families', 'cover', 'conj'].includes(r)) return r as 'list';
    } catch { /* ignore */ }
    return 'list';
  });
  React.useEffect(() => { try { sessionStorage.removeItem('wb_lib_open_tab'); } catch { /* ignore */ } }, []);
  const isFormOpen = tab === 'add';
  // منوی درختی دسکتاپ (پنجرهٔ مستقل «افزودن واژه» در آن دخالتی ندارد)
  useNavReport('lib', tab, !addOnly);
  useNavTarget('lib', id => { familyEditReturnRef.current = null; familyAddFormRef.current = false; setTab(id as typeof tab); }, !addOnly);
  const setIsFormOpen = (v: boolean) => {
    // در حالت پنجرهٔ افزودن، «بستن فرم» یعنی بستن کل پنجره (بعد از ذخیره یا انصراف)
    if (!v && addOnly) { onAddClose?.(); return; }
    setTab(v ? 'add' : 'list');
  };

  // درخواست کاربر: id خانوادهٔ واژگانی که کارتش باز است — از WordFamiliesView به اینجا منتقل شده
  // تا با باز شدن پروفایل واژه و رفتن به فرم ویرایش از بین نرود
  const [openFamilyId, setOpenFamilyId] = useState<string | null>(null);
  // درخواست کاربر: اگر ویرایش واژه از دل کارت خانواده شروع شده باشد،
  // بعد از پایان ویرایش (ذخیره یا انصراف) و بسته شدن پروفایل، همین id دوباره باز می‌شود
  const familyEditReturnRef = useRef<string | null>(null);
  const prevEditingIdRef = useRef<string | null>(null);
  // فرم «افزودن» از دل کارت خانواده (دکمهٔ «+ افزودن به واژگان») باز شده؛ تا وقتی باز است، بازگشت خودکار فعال نشود
  const familyAddFormRef = useRef(false);

  // درخواست کاربر: آیکن «خانواده واژگان» در فلش‌کارت/پروفایل واژه → همین‌جا تب «خانواده واژگان» با کارت آن خانواده باز شود
  React.useEffect(() => {
    const openFam = (id: string) => {
      familyEditReturnRef.current = null;
      familyAddFormRef.current = false;
      setOpenFamilyId(id);
      setTab('families');
    };
    try {
      const pending = sessionStorage.getItem('wb_open_family');
      if (pending) { sessionStorage.removeItem('wb_open_family'); openFam(pending); }
    } catch { /* ignore */ }
    const onEvt = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (!id) return;
      try { sessionStorage.removeItem('wb_open_family'); } catch { /* ignore */ }
      openFam(id);
    };
    window.addEventListener('wb-open-family', onEvt);
    return () => window.removeEventListener('wb-open-family', onEvt);
  }, []);

  // درخت خانواده از داخل لیست: موقع برگشت، لیست دقیقاً همان‌جای قبلی باشد
  const familyIds = useMemo(() => familyIndexOf(words), [words]);
  const listReturnRef = useRef<number | null>(null);
  const openTreeFromList = (familyId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    listReturnRef.current = window.scrollY;
    familyEditReturnRef.current = null;
    familyAddFormRef.current = false;
    setOpenFamilyId(familyId);
    setTab('families');
    window.scrollTo(0, 0);
  };
  useLayoutEffect(() => {
    const y = listReturnRef.current;
    if (y === null) return;
    if (tab === 'list' && !familyEditReturnRef.current) {
      listReturnRef.current = null;
      window.scrollTo(0, y);
      requestAnimationFrame(() => window.scrollTo(0, y));
    } else if (tab !== 'list' && tab !== 'families' && tab !== 'add') {
      listReturnRef.current = null;
    }
  }, [tab]);

  // Form Fields
  const [formDe, setFormDe] = useState(editingWord?.de || '');
  const [formArt, setFormArt] = useState(editingWord?.art || '');
  const [formFa, setFormFa] = useState(editingWord?.fa || '');
  const [formEn, setFormEn] = useState(editingWord?.en || '');
  const [formCat, setFormCat] = useState(editingWord?.cat || '');
  const [newCatInput, setNewCatInput] = useState('');
  const [formSyn, setFormSyn] = useState(editingWord?.syn || '');
  const [formSynFa, setFormSynFa] = useState(editingWord?.synFa || '');
  const [formAnt, setFormAnt] = useState(editingWord?.ant || '');
  const [formAntFa, setFormAntFa] = useState(editingWord?.antFa || '');
  const [formPl, setFormPl] = useState(editingWord?.pl || '');
  const [formPos, setFormPos] = useState(editingWord?.pos || 'اسم');
  const [formLvl, setFormLvl] = useState(editingWord?.lvl || 'A1');
  const [formEx, setFormEx] = useState(editingWord?.ex || '');
  const [formExFa, setFormExFa] = useState(editingWord?.exFa || '');
  const [formEx2, setFormEx2] = useState(editingWord?.ex2 || '');
  const [formEx2Fa, setFormEx2Fa] = useState(editingWord?.ex2Fa || '');
  const [formCloze, setFormCloze] = useState(editingWord?.cloze || '');
  const [formAns, setFormAns] = useState(editingWord?.ans || '');
  const [formConj, setFormConj] = useState(editingWord?.conj || '');
  const [formPrat, setFormPrat] = useState(editingWord?.prat || '');
  const [formPerf, setFormPerf] = useState(editingWord?.perf || '');
  const [formKomparativ, setFormKomparativ] = useState(editingWord?.komparativ || '');
  const [formSuperlativ, setFormSuperlativ] = useState(editingWord?.superlativ || '');
  const [formImperativDu, setFormImperativDu] = useState(editingWord?.imperativDu || '');
  const [formImperativIhr, setFormImperativIhr] = useState(editingWord?.imperativIhr || '');
  const [formImperativSie, setFormImperativSie] = useState(editingWord?.imperativSie || '');
  const [formSep, setFormSep] = useState(editingWord?.sep || '');
  const [formTags, setFormTags] = useState(editingWord?.tags || '');
  const [formNotes, setFormNotes] = useState(editingWord?.notes || '');
  const [formImg, setFormImg] = useState(editingWord?.img || '');
  const [pendingFormImg, setPendingFormImg] = useState<string | null>(null);

  const handlePickFormImage = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => setPendingFormImg(reader.result as string); // اول برش
      reader.readAsDataURL(file);
    };
    input.click();
  };

  // بعد از برش: حداکثر ۸۰۰ پیکسل و JPEG (همان تنظیمات افزودن تصویر در پروفایل واژه)
  const applyFormImage = (dataUrl: string) => {
    setPendingFormImg(null);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) { setFormImg(dataUrl); return; }
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setFormImg(canvas.toDataURL('image/jpeg', 0.8));
      onShowToast('تصویر اضافه شد؛ برای ثبت، واژه را ذخیره کنید.', false);
    };
    img.onerror = () => onShowToast('خواندن تصویر ممکن نشد.', true);
    img.src = dataUrl;
  };

  // AI loading in form
  const [aiLoading, setAiLoading] = useState(false);
  const [translateLoading, setTranslateLoading] = useState(false);
  const [pasteAiJson, setPasteAiJson] = useState('');
  const [duplicateWord, setDuplicateWord] = useState<Word | null>(null);
  const [aiChoicePrompt, setAiChoicePrompt] = useState<{ title: string; message: string; options: { label: string; target: string; instruction: string }[] } | null>(null);
  const wordsRef = useRef(words);
  const aiOperationRef = useRef(false);
  const aiDepthRef = useRef<'light' | 'mid' | 'full'>('full');
  wordsRef.current = words;
  const [needsFullFlag, setNeedsFullFlag] = useState(false);
  const [formFullAt, setFormFullAt] = useState<number | undefined>(undefined);
  const [formMidAt, setFormMidAt] = useState<number | undefined>(undefined);
  // تازه کردن وضعیت تکمیل هنگام باز شدن واژه برای ویرایش
  useEffect(() => {
    const w = words.find(x => x.id === editingWordId);
    setFormFullAt(w && isFullDone(w) ? (w.fullAt || Date.now()) : undefined);
    setFormMidAt(w?.midAt);
  }, [editingWordId]);

  const checkForDuplicate = (input = formDe, art = formArt): Word | null => {
    const duplicate = findExistingDuplicate(input, art, wordsRef.current, editingWordId);
    setDuplicateWord(duplicate);
    return duplicate;
  };

  // Categories list
  const categories = useMemo(() => getCategories(words), [words, catsVer]);

  // حالت پنجرهٔ «افزودن واژه» (addOnly): فرم با اطلاعات پاپ‌آپ ترجمه پیش‌پر می‌شود — فقط یک‌بار هنگام باز شدن
  React.useEffect(() => {
    if (!initialDraft) return;
    const d = initialDraft;
    if (d.de) setFormDe(d.de);
    if (d.art) setFormArt(d.art);
    if (d.fa) setFormFa(d.fa);
    if (d.en) setFormEn(d.en);
    if (d.pos) setFormPos(d.pos);
    const lv = String(d.lvl || '').trim().toUpperCase();
    if (LVL_ORDER.includes(lv)) setFormLvl(lv);
    // دسته فقط وقتی پیش‌پر می‌شود که واقعاً در کتابخانه وجود داشته باشد
    if (d.cat && categories.some(([c]) => c === d.cat)) setFormCat(d.cat);
    if (d.ex) setFormEx(d.ex);
    if (d.exFa) setFormExFa(d.exFa);
    if (d.syn) setFormSyn(d.syn);
    if (d.synFa) setFormSynFa(d.synFa);
    if (d.notes) setFormNotes(d.notes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When editingWord changes, sync form
  React.useEffect(() => {
    if (editingWord) {
      setFormDe(editingWord.de || '');
      setFormArt(editingWord.art || '');
      setFormFa(editingWord.fa || '');
      setFormEn(editingWord.en || '');
      setFormCat(editingWord.cat || '');
      setFormSyn(editingWord.syn || '');
      setFormSynFa(editingWord.synFa || '');
      setFormAnt(editingWord.ant || '');
      setFormAntFa(editingWord.antFa || '');
      setFormPl(editingWord.pl || '');
      setFormPos(editingWord.pos || 'اسم');
      setFormLvl(editingWord.lvl || 'A1');
      setFormEx(editingWord.ex || '');
      setFormExFa(editingWord.exFa || '');
      setFormEx2(editingWord.ex2 || '');
      setFormEx2Fa(editingWord.ex2Fa || '');
      setFormCloze(editingWord.cloze || '');
      setFormAns(editingWord.ans || '');
      setFormConj(editingWord.conj || '');
      setFormPrat(editingWord.prat || '');
      setFormPerf(editingWord.perf || '');
      setFormKomparativ(editingWord.komparativ || '');
      setFormSuperlativ(editingWord.superlativ || '');
      setFormImperativDu(editingWord.imperativDu || '');
      setFormImperativIhr(editingWord.imperativIhr || '');
      setFormImperativSie(editingWord.imperativSie || '');
      setFormSep(editingWord.sep || '');
      setFormTags(editingWord.tags || '');
      setFormNotes(editingWord.notes || '');
      setFormImg(editingWord.img || '');
      setIsFormOpen(true);
    }
  }, [editingWord]);

  // درخواست کاربر: وقتی ویرایش واژه در حالی شروع می‌شود که کارت خانواده باز است، آن خانواده برای بازگشت یادآوری می‌شود
  React.useEffect(() => {
    const justStarted = !!editingWordId && !prevEditingIdRef.current;
    prevEditingIdRef.current = editingWordId;
    if (justStarted && openFamilyId) familyEditReturnRef.current = openFamilyId;
  }, [editingWordId, openFamilyId]);

  // درخواست کاربر: وقتی ویرایش تمام شد (ذخیره یا انصراف) و پروفایل واژه بسته شد،
  // دقیقاً همان کارت خانواده‌ای که باز بود دوباره باز می‌شود
  React.useEffect(() => {
    const target = familyEditReturnRef.current;
    if (!target) return;
    if (editingWordId || isWordProfileOpen) return; // هنوز در جریان ویرایش هستیم یا پروفایل واژه باز است
    if (tab === 'add' && familyAddFormRef.current) return; // فرم افزودنِ واژهٔ جدید باز است؛ تا ذخیره/انصراف صبر کن
    if (tab !== 'list' && tab !== 'add') return;    // کاربر خودش تب دیگری را انتخاب کرده؛ دخالت نمی‌کنیم
    familyAddFormRef.current = false;
    familyEditReturnRef.current = null;
    setOpenFamilyId(target);
    setTab('families');
  }, [editingWordId, isWordProfileOpen, tab]);

  // انتخاب دستی یک خانوادهٔ دیگر = مسیر جدید؛ بازگشت خودکار قبلی دیگر معنا ندارد
  const handleOpenFamilyChange = (id: string | null) => {
    if (id !== null) familyEditReturnRef.current = null;
    setOpenFamilyId(id);
    // بستن درختی که از لیست باز شده → برگشت مستقیم به لیست
    if (id === null && listReturnRef.current !== null) setTab('list');
  };

  // Filtered and sorted words
  const filteredWords = useMemo(() => {
    const n = Date.now();
    return words
      .filter(w => {
        // جستجو فقط در واژهٔ آلمانی و معنی فارسی/انگلیسی (درخواست کاربر)
        // مترادف‌ها (مترادف آلمانی/فارسی + خوشهٔ مترادف) فقط وقتی تیک «در مترادف‌ها هم جستجو شود؟» فعال باشد
        const qLower = searchQuery.trim().toLowerCase();
        const inBase = [w.de || '', w.fa || '', w.en || ''].join(' ').toLowerCase().includes(qLower);
        const inSyn = [w.syn || '', w.synFa || '', w.synCluster || ''].join(' ').toLowerCase().includes(qLower);
        const matchesQuery = !qLower || inBase || (searchSyn && inSyn);
        const matchesArt = !filterArt || w.art === filterArt;
        const matchesLvl = !filterLvl || String(w.lvl || '').trim().toUpperCase() === filterLvl;
        const matchesStatus =
          filterStatus === 'all' ||
          (filterStatus === 'new' ? !w.last :
          filterStatus === 'due' ? w.last && w.due <= n :
          filterStatus === 'hard' ? isLeech(w, leechN) :
          w.last);
        const matchesWStatus =
          filterWStatus === 'all' || statusOf(w) === filterWStatus;
        return matchesQuery && matchesArt && matchesLvl && matchesStatus && matchesWStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'de') return a.de.localeCompare(b.de, 'de');
        // مرتب‌سازی بر حسب سطح CEFR: A1→C2، هم‌سطح‌ها الفبایی، بدون سطح در انتها
        if (sortBy === 'lvl') {
          const rank = (l?: string) => {
            const i = LVL_ORDER.indexOf(String(l || '').trim().toUpperCase());
            return i === -1 ? LVL_ORDER.length : i;
          };
          return rank(a.lvl) - rank(b.lvl) || a.de.localeCompare(b.de, 'de');
        }
        if (sortBy === 'added') return b.added - a.added;
        if (sortBy === 'hard') return b.bad - a.bad;
        return a.due - b.due;
      });
  }, [words, searchQuery, searchSyn, filterArt, filterStatus, filterWStatus, filterLvl, sortBy, leechN]);
  // فاز ۱: شمارندهٔ واژگان به تفکیک وضعیت (روی کل کتابخانه، مستقل از فیلترها)
  // Typo-tolerant suggestions from the user's own library
const lev = (a: string, b: string): number => {
const m = a.length, n = b.length;
const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
for (let j = 0; j <= n; j++) d[0][j] = j;
for (let i = 1; i <= m; i++)
for (let j = 1; j <= n; j++)
d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
return d[m][n];
};
const similarWords = useMemo(() => {
const q = searchQuery.trim().toLowerCase().replace(/^(der|die|das)\s+/i, '');
if (!q || q.length < 3) return [];
return words
.map(w => ({ w, d: lev(q, w.de.toLowerCase().replace(/^(der|die|das)\s+/i, '')) }))
.filter(x => x.d > 0 && x.d <= (q.length > 6 ? 3 : 2))
.sort((a, b) => a.d - b.d)
.slice(0, 5)
.map(x => x.w);
}, [words, searchQuery]);
  // Präteritum / Perfekt / Partizip ↔ مصدر
  const formMatches = useMemo(() => findByVerbForm(searchQuery, words), [searchQuery, words]);
  const suggestions = useMemo(() => [
    ...formMatches,
    ...similarWords.filter(w => !formMatches.some(m => m.word.id === w.id)).map(w => ({ word: w, hint: '' }))
  ], [formMatches, similarWords]);
  const addSimilar = (w: Word) => {
    // chip click = open the word's profile; closing it returns to the same search
    onSelectWord(w);
  };
// Phase 3: search found nothing → offer the existing creation workflow
  const noResults = !!searchQuery.trim() && filteredWords.length === 0;
  // دکمهٔ «ترجمه سریع» فقط وقتی عینِ همین واژه در کتابخانه باشد غیرفعال می‌شود (واژهٔ مشابه مثل übertreiben برای treiben حساب نمی‌شود)
  const exactInLibrary = useMemo(() => findExactWord(searchQuery, '', words), [searchQuery, words]);
  // جستجوی فارسی: اول معادل‌های آلمانی در پاپ‌آپ، بعد باز شدن فرم
  const [searchPick, setSearchPick] = useState<{ q: string; loading: boolean; list: { de: string; art: string; short: string; en?: string }[]; error: string } | null>(null);
  const searchPickRun = useRef(0);
  const loadSearchPick = async (q: string) => {
    const run = ++searchPickRun.current;
    setSearchPick({ q, loading: true, list: [], error: '' });
    try {
      const list = await lookupGermanEquivalents(q, '');
      if (run === searchPickRun.current) setSearchPick({ q, loading: false, list, error: list.length ? '' : 'معادلی پیدا نشد؛ عبارت را دقیق‌تر بنویس.' });
    } catch (e: any) {
      if (run === searchPickRun.current) setSearchPick({ q, loading: false, list: [], error: e?.message || 'یافتن معادل ممکن نشد.' });
    }
  };
  const closeSearchPick = () => { searchPickRun.current++; setSearchPick(null); };
  const openFormFromSearch = (de: string, art: string, fa = '') => {
    closeSearchPick();
    resetForm();
    setFormArt(art);
    setFormDe(de);
    setFormFa(fa);
    setIsFormOpen(true);
    setFaCandidates([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // افزودن مستقیم: پنجرهٔ دسته + سبک/نیمه/کامل
  const [quickAdd, setQuickAdd] = useState<QuickAddTarget | null>(null);

  const addFromSearch = () => {
    const q = searchQuery.trim();
    if (/[\u0600-\u06FF]/.test(q)) { void loadSearchPick(q); return; }
    const m = /^(der|die|das)\s+(.+)$/i.exec(q);
    setQuickAdd({ de: m ? m[2] : q, art: m ? m[1].toLowerCase() : '' });
  };

  const suggestionChips = (
    <div className="mb-2 last:mb-0">
      <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">شاید منظورت یکی از این‌ها بود؟ (کلیک → پروفایل واژه)</div>
      <div className="flex flex-wrap gap-1.5">
        {(noResults ? suggestions : formMatches).map(({ word: sw, hint }) => (
          <button
            key={sw.id}
            type="button"
            onClick={() => addSimilar(sw)}
            className="bg-card dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl px-2.5 py-1 text-xs font-sans text-left"
            dir="ltr"
          >
            <span className="block font-bold">{sw.art ? sw.art + ' ' : ''}{sw.de}</span>
            {hint && <span className="block text-2xs text-muted">{hint}</span>}
          </button>
        ))}
      </div>
    </div>
  );

  // Group by category
  const wordsByCategory = useMemo(() => {
    const map = new Map<string, Word[]>();
    filteredWords.forEach(w => {
      const c = w.cat || 'بدون دسته';
      if (!map.has(c)) map.set(c, []);
      map.get(c)!.push(w);
    });
    return map;
  }, [filteredWords]);

  // هنگام جستجو: بدون سرِ دسته‌ها، همهٔ نتایج در یک فهرست و نام دسته کنار هر واژه؛ با پاک کردن جستجو به حالت عادی برمی‌گردد
  const searchActive = !!searchQuery.trim();
  const showFlat = flatView || searchActive;

  const categoryNames = useMemo(() => {
    return Array.from(wordsByCategory.keys()).sort((a, b) => {
      if (a === 'بدون دسته') return 1;
      if (b === 'بدون دسته') return -1;
      return a.localeCompare(b, 'fa');
    });
  }, [wordsByCategory]);

  // تغییر نام دسته درون‌خطی: Enter = ذخیره، Escape = انصراف
  const commitRename = (oldName: string) => {
    const newName = renameVal.trim();
    if (!newName) {
      onShowToast('نام جدید نمی‌تواند خالی باشد.', true);
      return;
    }
    if (newName !== oldName) {
      if (categories.some(([c]) => c.toLowerCase() === newName.toLowerCase())) {
        // نام تکراری یعنی ادغام دو دسته — قبل از انجام، با مودال تأیید می‌گیریم
        setRenamingCat(null);
        setCatMergePending({ from: oldName, to: newName });
        return;
      }
      renameExtraCat(oldName, newName);
      setCatsVer(x => x + 1);
      onRenameCategory(oldName, newName);
      onShowToast(`نام دسته به «${newName}» تغییر کرد.`, false);
    }
    setRenamingCat(null);
  };

  // بازگردانی قابلیت چشم: نمایش/پنهان‌کردن ترجمه در خود ردیف — stopPropagation تا پروفایل واژه باز نشود
  const toggleFaVisibility = (wordId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setVisFa(prev => ({ ...prev, [wordId]: !prev[wordId] }));
  };

  const resetForm = () => {
    onSetEditingWordId(null);
    setFormDe('');
    setFormArt('');
    setFormFa('');
    setFormEn('');
    setNeedsFullFlag(false);
    setFormFullAt(undefined);
    setFormMidAt(undefined);
    setFormCat('');
    setNewCatInput('');
    setFormSyn('');
    setFormSynFa('');
    setFormAnt('');
    setFormAntFa('');
    setFormPl('');
    setFormPos('اسم');
    setFormLvl('A1');
    setFormEx('');
    setFormExFa('');
    setFormEx2('');
    setFormEx2Fa('');
    setFormCloze('');
    setFormAns('');
    setFormConj('');
    setFormPrat('');
    setFormPerf('');
    setFormKomparativ('');
    setFormSuperlativ('');
    setFormImperativDu('');
    setFormImperativIhr('');
    setFormImperativSie('');
    setFormSep('');
    setFormTags('');
    setFormNotes('');
    setFormImg('');
    setIsFormOpen(false);
  };

    // ویکی‌واژه از همان لحظهٔ تایپ در پس‌زمینه گرفته می‌شود تا «تکمیل» منتظر اینترنت نماند
    useEffect(() => {
      const t = setTimeout(() => wiktPrefetch(formDe), 700);
      return () => clearTimeout(t);
    }, [formDe]);

    const handleAiAutoFill = async (choice?: { target: string; instruction: string }) => {
    if (aiOperationRef.current) return;
    // spelling pick: user chose a library word as the correct spelling → open its profile, no AI call
        if (choice?.instruction.startsWith('SPELLING-PICK:')) {
      const pick = wordsRef.current.find(w => (w.art ? `${w.art} ${w.de}` : w.de) === choice.target);
      if (pick) {
        onSelectWord(pick);
        onShowToast('پروفایل واژهٔ موجود باز شد.', false);
      }
      return;
    }
    if (choice?.instruction.startsWith('SPELLING-CORRECT:')) {
      setFormDe(choice.target);
    }
    const kindHint = choice?.instruction.match(/^KIND-(NOUN|VERB):/)?.[1];
    const dupArt = kindHint === 'VERB' ? '' : formArt;
    if (kindHint === 'VERB') setFormArt('');
    if (!choice) {
            const raw = formDe.trim();
      const lower = raw.toLocaleLowerCase('de').replace(/[.!?]+$/, '');
      // اسم ↔ فعل هم‌ریشه (essen / das Essen) — قبل از کنترل املا
      const pair = findNounVerbPair(raw, formArt, wordsRef.current, editingWordId);
      if (pair) {
        const { lemma, kind, noun, verb } = pair;
        const N = lemma.charAt(0).toLocaleUpperCase('de') + lemma.slice(1);
        const V = lemma;
        const full = (w: Word) => (w.art ? `${w.art} ${w.de}` : w.de);
        const viewOpt = (w: Word, what: string) => ({ label: `مشاهدهٔ پروفایل ${what} «${full(w)}»`, target: full(w), instruction: 'SPELLING-PICK:' });
        const doNoun = { label: `«${N}» را به‌عنوان اسم کامل کن`, target: N, instruction: `KIND-NOUN:منظور اسم (Nomen) «${N}» با آرتیکل و جمع است، نه فعل «${V}».` };
        const doVerb = { label: `«${V}» را به‌عنوان فعل کامل کن`, target: V, instruction: `KIND-VERB:منظور مصدر فعل «${V}» است، نه اسم «${N}».` };

        // هر دو هستند → هر دو را نشان بده و بگو واژه موجود است
        if (noun && verb) {
          setAiChoicePrompt({
            title: 'این واژه از قبل موجود است',
            message: `هر دو شکل در کتابخانه‌ات هست: فعل «${full(verb)}» و اسم «${full(noun)}». چیزی برای تکمیل نیست؛ هر کدام را خواستی ببین.`,
            options: [viewOpt(verb, 'فعل'), viewOpt(noun, 'اسم')]
          });
          return;
        }
        // اسم تایپ شده، ولی فقط فعلش هست
        if (verb && !noun && kind === 'noun') {
          setAiChoicePrompt({
            title: 'فعلش از قبل هست',
            message: `فعل «${full(verb)}» در کتابخانه‌ات هست. می‌خواهی اسمش («${N}») را هم تکمیل کنی؟`,
            options: [doNoun, viewOpt(verb, 'فعل')]
          });
          return;
        }
        // فعل تایپ شده، ولی فقط اسمش هست
        if (noun && !verb && kind === 'verb') {
          setAiChoicePrompt({
            title: 'اسمش از قبل هست',
            message: `اسم «${full(noun)}» در کتابخانه‌ات هست. می‌خواهی فعلش («${V}») را هم تکمیل کنی؟`,
            options: [doVerb, viewOpt(noun, 'اسم')]
          });
          return;
        }
        // هیچ‌کدام نیست → دو گزینهٔ اسم/فعل (فقط وقتی کاربر نوع را مشخص نکرده)
        if (!noun && !verb && ASK_NOUN_OR_VERB_FOR_ALL_INFINITIVES && INF_RE.test(lemma)) {
          const explicit = /^(der|die|das)\s/i.test(raw) || !!formArt || /^sich\s/i.test(raw) || raw.includes('+');
          if (!explicit) {
            setAiChoicePrompt({
              title: 'اسم یا فعل؟',
              message: `«${raw}» هم می‌تواند اسم («${N}») باشد و هم فعل («${V}») و هیچ‌کدام در کتابخانه‌ات نیست. کدام را تکمیل کنم؟`,
              options: [doNoun, doVerb]
            });
            return;
          }
        }
      }
      // Phase 3: spelling control BEFORE AI — offer close library matches first
      const bareTyped = lower.replace(/^(der|die|das)\s+/i, '');
      if (bareTyped.length >= 3) {
        const best = wordsRef.current
          .map(w => ({ w, d: lev(bareTyped, w.de.toLowerCase().replace(/^(der|die|das)\s+/i, '')) }))
          .sort((a, b) => a.d - b.d)[0];
                if (best && best.d > 0 && best.d <= (bareTyped.length >= 6 ? 2 : 1)) {
          const full = best.w.art ? `${best.w.art} ${best.w.de}` : best.w.de;
          setAiChoicePrompt({
            title: 'کنترل املا',
            message: `«${raw}» در کتابخانه نیست، اما «${full}» بسیار نزدیک است. منظورت همین بود؟`,
            options: [
              { label: `بله، پروفایل «${full}» را باز کن`, target: full, instruction: 'SPELLING-PICK:' },
              { label: `نه، «${raw}» را با هوش مصنوعی ادامه بده`, target: raw, instruction: '' }
            ]
          });
          return;
        }
      }
      const option = (label: string, target: string, instruction: string) => ({ label, target, instruction });
      // High-value ambiguity cases: ask only when a common alternate analysis is genuinely plausible.
      const ambiguityMap: Record<string, { label: string; target: string; instruction: string }[]> = {
        essen: [option('اسم: das Essen (غذا / وعدهٔ غذایی)', 'Essen', 'منظور اسم das Essen به معنی غذا/وعدهٔ غذایی است، نه فعل essen.'), option('فعل: essen (غذا خوردن)', 'essen', 'منظور مصدر فعل essen به معنی غذا خوردن است، نه اسم Essen.')],
        morgen: [option('قید: morgen (فردا)', 'morgen', 'منظور قید morgen به معنی فردا است.'), option('اسم: der Morgen (صبح)', 'Morgen', 'منظور اسم der Morgen به معنی صبح است.')],
        arm: [option('صفت: arm (فقیر)', 'arm', 'منظور صفت arm به معنی فقیر است؛ مقایسه‌ای‌ها را نیز بساز.'), option('اسم: der Arm (بازو)', 'Arm', 'منظور اسم der Arm به معنی بازو است.')],
        laut: [option('صفت: laut (بلند / پرصدا)', 'laut', 'منظور صفت laut است.'), option('اسم: der Laut (آوا)', 'Laut', 'منظور اسم der Laut به معنی آوا/صدای زبانی است.')],
        sieben: [option('عدد: sieben (هفت)', 'sieben', 'منظور عدد sieben به معنی هفت است.'), option('فعل: sieben (الک کردن)', 'sieben', 'منظور فعل sieben به معنی الک کردن است؛ با عدد اشتباه نشود.')],
        acht: [option('عدد: acht (هشت)', 'acht', 'منظور عدد acht به معنی هشت است.'), option('فعل: achten (توجه/رعایت کردن)', 'achten', 'منظور فعل achten به معنی توجه یا رعایت کردن است.')],
        schuld: [option('اسم: die Schuld (تقصیر / بدهی)', 'Schuld', 'منظور اسم die Schuld به معنی تقصیر یا بدهی است.'), option('صفت/جزء ترکیب: schuld', 'schuld', 'منظور کاربرد وصفی یا ترکیبی schuld است؛ محدودیت کاربرد را توضیح بده.')],
        recht: [option('اسم: das Recht (حق / قانون)', 'Recht', 'منظور اسم das Recht به معنی حق یا قانون است.'), option('قید/صفت: recht (نسبتاً / درست)', 'recht', 'منظور کاربرد قیدی یا وصفی recht است، نه اسم das Recht.')],
        lachen: [option('فعل: lachen (خندیدن)', 'lachen', 'منظور مصدر فعل lachen است.'), option('اسم: das Lachen (خنده)', 'Lachen', 'منظور اسم‌مصدر das Lachen به معنی خنده است.')],
        lesen: [option('فعل: lesen (خواندن)', 'lesen', 'منظور مصدر فعل lesen است.'), option('اسم‌مصدر: das Lesen (مطالعه)', 'Lesen', 'منظور اسم‌مصدر das Lesen است.')],
        schreiben: [option('فعل: schreiben (نوشتن)', 'schreiben', 'منظور مصدر فعل schreiben است.'), option('اسم‌مصدر: das Schreiben (نوشتن / نامه)', 'Schreiben', 'منظور اسم‌مصدر das Schreiben یا در بافت اداری نامه است.')],
        trinken: [option('فعل: trinken (نوشیدن)', 'trinken', 'منظور مصدر فعل trinken است.'), option('اسم‌مصدر: das Trinken (نوشیدن)', 'Trinken', 'منظور اسم‌مصدر das Trinken است.')],
        fahren: [option('فعل: fahren (رفتن با وسیله / رانندگی)', 'fahren', 'منظور مصدر فعل fahren است.'), option('اسم‌مصدر: das Fahren', 'Fahren', 'منظور اسم‌مصدر das Fahren است.')],
        laufen: [option('فعل: laufen (دویدن / راه رفتن)', 'laufen', 'منظور مصدر فعل laufen است.'), option('اسم‌مصدر: das Laufen', 'Laufen', 'منظور اسم‌مصدر das Laufen است.')],
        spielen: [option('فعل: spielen (بازی کردن / نواختن)', 'spielen', 'منظور مصدر فعل spielen است.'), option('اسم‌مصدر: das Spielen', 'Spielen', 'منظور اسم‌مصدر das Spielen است.')],
        arbeiten: [option('فعل: arbeiten (کار کردن)', 'arbeiten', 'منظور مصدر فعل arbeiten است.'), option('اسم‌مصدر: das Arbeiten', 'Arbeiten', 'منظور اسم‌مصدر das Arbeiten است.')],
        kochen: [option('فعل: kochen (پختن)', 'kochen', 'منظور مصدر فعل kochen است.'), option('اسم‌مصدر: das Kochen (آشپزی)', 'Kochen', 'منظور اسم‌مصدر das Kochen است.')],
        lernen: [option('فعل: lernen (یاد گرفتن)', 'lernen', 'منظور مصدر فعل lernen است.'), option('اسم‌مصدر: das Lernen (یادگیری)', 'Lernen', 'منظور اسم‌مصدر das Lernen است.')],
        sprechen: [option('فعل: sprechen (صحبت کردن)', 'sprechen', 'منظور مصدر فعل sprechen است.'), option('اسم‌مصدر: das Sprechen', 'Sprechen', 'منظور اسم‌مصدر das Sprechen است.')],
        schlafen: [option('فعل: schlafen (خوابیدن)', 'schlafen', 'منظور مصدر فعل schlafen است.'), option('اسم‌مصدر: das Schlafen', 'Schlafen', 'منظور اسم‌مصدر das Schlafen است.')],
        gefallen: [option('فعل: gefallen (مورد پسند بودن)', 'gefallen', 'منظور فعل gefallen به معنی مورد پسند بودن است؛ با fallen فرق دارد.'), option('Partizip II فعل fallen (افتادن)', 'gefallen', 'منظور شکل Partizip II فعل fallen به معنی افتادن است، نه مصدر gefallen.')],
        übersetzen: [option('übersetzen = ترجمه کردن', 'übersetzen', 'منظور فعل جدا‌نشدنی übersetzen به معنی ترجمه کردن است.'), option('übersetzen = با قایق به آن‌سوی آب بردن', 'übersetzen', 'منظور فعل جداشدنی über|setzen است؛ تفاوت تکیه و جداشدن را توضیح بده.')],
        umfahren: [option('umfahren = دور زدن', 'umfahren', 'منظور فعل جداشدنی um|fahren به معنی دور زدن است.'), option('umfahren = زیر گرفتن', 'umfahren', 'منظور فعل جدا‌نشدنی umfahren به معنی زیر گرفتن است؛ تفاوت تکیه و Partizip را توضیح بده.')]
      };
      if (ambiguityMap[lower]) {
                setAiChoicePrompt({ title: 'این واژه چند معنی یا نقش دارد', message: `برای «${raw}» چند برداشت محتمل وجود دارد. معنی یا نقش موردنظر را انتخاب کنید.`, options: ambiguityMap[lower] });
        return;
      }
      // spelling control with AI for words not found in the library
      try {
        const chkText = await generateWithGemini(`You are a German spelling checker. Is "${raw}" a correctly spelled standard German dictionary word (ignore a leading der/die/das)? Answer ONLY a JSON array: if correct [{"ok":true,"word":"${raw}"}] — if misspelled or not a real German word [{"ok":false,"word":"the closest correctly spelled German dictionary word"}].`, { timeoutMs: 12000, retries: 0 });
        const chk = parseAI(chkText)[0];
        const sug = String(chk?.word || '').trim();
        if (chk && chk.ok === false && sug && sug.toLocaleLowerCase('de') !== lower) {
          setAiChoicePrompt({
            title: 'کنترل املا با هوش مصنوعی',
            message: `«${raw}» به‌نظر واژهٔ درست آلمانی نیست. منظورت «${sug}» بود؟`,
            options: [
              { label: `بله، «${sug}» را تکمیل کن`, target: sug, instruction: 'SPELLING-CORRECT:' },
              { label: `نه، همان «${raw}» را ادامه بده`, target: raw, instruction: 'SPELLING-KEEP:' }
            ]
          });
          return;
        }
      } catch { /* چک املا در دسترس نبود → ادامهٔ عادی */ }

      // German Partizip-II lookup: irregular verbs, common regular verbs and separable-prefix forms.
      const participleMap: Record<string, string> = {};
      const pairs = `gewesen=sein gehabt=haben geworden=werden gekonnt=können gemusst=müssen gedurft=dürfen gesollt=sollen gewollt=wollen gemocht=mögen gewusst=wissen gedacht=denken gebracht=bringen gekannt=kennen genannt=nennen gerannt=rennen gebrannt=brennen gewendet=wenden gegessen=essen gesehen=sehen geschrieben=schreiben gesprochen=sprechen genommen=nehmen gegangen=gehen gekommen=kommen gefunden=finden gebunden=binden geblieben=bleiben gefahren=fahren geflogen=fliegen geschlafen=schlafen gelesen=lesen getrunken=trinken geholfen=helfen geöffnet=öffnen gekauft=kaufen gemacht=machen gesagt=sagen gelernt=lernen gearbeitet=arbeiten aufgestanden=aufstehen angekommen=ankommen eingeladen=einladen entschieden=entscheiden verstanden=verstehen begonnen=beginnen verloren=verlieren vergessen=vergessen gestanden=stehen gesessen=sitzen gelegen=liegen gehangen=hängen gehängt=hängen gesprungen=springen gesungen=singen gesunken=sinken gestiegen=steigen gestorben=sterben gestohlen=stehlen geschwommen=schwimmen geschlagen=schlagen geschoben=schieben geschossen=schießen geschlossen=schließen geschmolzen=schmelzen geschnitten=schneiden geschrien=schreien geschwiegen=schweigen geschworen=schwören gezogen=ziehen gezwungen=zwingen gezählt=zählen gezahlt=zahlen gezeigt=zeigen geholt=holen gehalten=halten gehoben=heben gehauen=hauen geheißen=heißen geheiratet=heiraten geheilt=heilen gejagt=jagen geklungen=klingen geklebt=kleben gekrochen=kriechen gelacht=lachen geladen=laden gelassen=lassen gelaufen=laufen geliehen=leihen gelogen=lügen gelöst=lösen gelitten=leiden gemalt=malen gemessen=messen gemieden=meiden gemeldet=melden gemerkt=merken gemischt=mischen mitgebracht=mitbringen mitgenommen=mitnehmen mitgekommen=mitkommen nachgedacht=nachdenken nachgefragt=nachfragen nachgeschaut=nachschauen vorgenommen=vornehmen vorbereitet=vorbereiten vorgestellt=vorstellen vorausgesetzt=voraussetzen vorgekommen=vorkommen vorgeschlagen=vorschlagen vorgehabt=vorhaben weggegangen=weggehen weggenommen=wegnehmen weitergemacht=weitermachen wiedergefunden=wiederfinden wiederholt=wiederholen zurückgekommen=zurückkommen zurückgegeben=zurückgeben zurückgegangen=zurückgehen zurückgenommen=zurücknehmen zurückgerufen=zurückrufen zugemacht=zumachen zugelassen=zulassen zugestimmt=zustimmen zugehört=zuhören zugesehen=zusehen zugenommen=zunehmen abgemacht=abmachen abgefahren=abfahren abgeflogen=abfliegen abgegeben=abgeben abgeholt=abholen abgenommen=abnehmen abgerufen=abrufen abgesagt=absagen abgeschlossen=abschließen abgeschnitten=abschneiden abgeschrieben=abschreiben abgeschickt=abschicken abgestiegen=absteigen angeboten=anbieten angefangen=anfangen angefahren=anfahren angehalten=anhalten angemeldet=anmelden angenommen=annehmen angerufen=anrufen angeschaut=anschauen angeschlossen=anschließen angesprochen=ansprechen angestellt=anstellen angetroffen=antreffen angewendet=anwenden angezeigt=anzeigen aufgegeben=aufgeben aufgefallen=auffallen aufgefangen=auffangen aufgehalten=aufhalten aufgekommen=aufkommen aufgeladen=aufladen aufgelöst=auflösen aufgenommen=aufnehmen aufgerufen=aufrufen aufgeschrieben=aufschreiben aufgesetzt=aufsetzen aufgestiegen=aufsteigen aufgetaucht=auftauchen aufgeteilt=aufteilen aufgetreten=auftreten aufgewacht=aufwachen ausgegangen=ausgehen ausgegeben=ausgeben ausgefüllt=ausfüllen ausgefallen=ausfallen ausgehalten=aushalten ausgelacht=auslachen ausgelassen=auslassen ausgeliehen=ausleihen ausgemacht=ausmachen ausgenommen=ausnehmen ausgeschaltet=ausschalten ausgeschlossen=ausschließen ausgeschlafen=ausschlafen ausgeschrieben=ausschreiben ausgeschnitten=ausschneiden ausgesucht=aussuchen ausgesehen=aussehen ausgestiegen=aussteigen ausgetauscht=austauschen ausgewählt=auswählen ausgewiesen=ausweisen ausgezogen=ausziehen bekommen=bekommen beraten=beraten berichtet=berichten beschrieben=beschreiben beschlossen=beschließen besprochen=besprechen bestellt=bestellen bestanden=bestehen besucht=besuchen betrogen=betrügen bewiesen=beweisen beworben=bewerben bezahlt=bezahlen gebeten=bitten geboten=bieten gebucht=buchen gedient=dienen gedreht=drehen gedruckt=drucken geduscht=duschen gedankt=danken gedauert=dauern geehrt=ehren geeilt=eilen geeinigt=einigen eingeatmet=einatmen eingebaut=einbauen eingebrochen=einbrechen eingefallen=einfallen eingeführt=einführen eingegangen=eingehen eingehalten=einhalten eingeholt=einholen eingekauft=einkaufen eingeleitet=einleiten eingepackt=einpacken eingeschlafen=einschlafen eingeschlossen=einschließen eingeschrieben=einschreiben eingesetzt=einsetzen eingestiegen=einsteigen eingestellt=einstellen eingetreten=eintreten eingetragen=eintragen eingezogen=einziehen empfohlen=empfehlen empfangen=empfangen entdeckt=entdecken entfernt=entfernen entlassen=entlassen entspannt=entspannen entstanden=entstehen entwickelt=entwickeln entworfen=entwerfen erfahren=erfahren erhalten=erhalten erholt=erholen erinnert=erinnern erkannt=erkennen erklärt=erklären erlaubt=erlauben erlebt=erleben erledigt=erledigen eröffnet=eröffnen erreicht=erreichen erschaffen=erschaffen erschrocken=erschrecken erzählt=erzählen erzogen=erziehen erworben=erwerben erzeugt=erzeugen gefeiert=feiern gefehlt=fehlen geflohen=fliehen gefolgt=folgen gefordert=fordern gefördert=fördern gefragt=fragen gefreut=freuen gefroren=frieren geführt=führen gefühlt=fühlen geärgert=ärgern geantwortet=antworten geatmet=atmen gebadet=baden gebastelt=basteln gebaut=bauen gebraucht=brauchen geparkt=parken gepasst=passen geprüft=prüfen gepflanzt=pflanzen geplant=planen geputzt=putzen geredet=reden geregnet=regnen gereicht=reichen gereist=reisen gerettet=retten gerufen=rufen gesammelt=sammeln gespart=sparen gespürt=spüren gestartet=starten gesteckt=stecken gestellt=stellen gestreikt=streiken gestört=stören getauscht=tauschen getestet=testen geteilt=teilen getragen=tragen geträumt=träumen getroffen=treffen getreten=treten getrieben=treiben getrocknet=trocknen getötet=töten getröstet=trösten geübt=üben verwendet=verwenden verkauft=verkaufen verlassen=verlassen verliehen=verleihen verliebt=verlieben vermieden=vermeiden vermisst=vermissen vermutet=vermuten verpasst=verpassen versprochen=versprechen versucht=versuchen verteilt=verteilen vertragen=vertragen vertreten=vertreten verwirklicht=verwirklichen verzichtet=verzichten verzogen=verziehen gewartet=warten geweint=weinen gewechselt=wechseln geweckt=wecken geworfen=werfen gewaschen=waschen gewachsen=wachsen gewandert=wandern gewarnt=warnen gewünscht=wünschen organisiert=organisieren informiert=informieren interessiert=interessieren repariert=reparieren probiert=probieren passiert=passieren diskutiert=diskutieren telefoniert=telefonieren studiert=studieren reserviert=reservieren produziert=produzieren präsentiert=präsentieren trainiert=trainieren kontrolliert=kontrollieren korrigiert=korrigieren kopiert=kopieren fotografiert=fotografieren akzeptiert=akzeptieren aktiviert=aktivieren analysiert=analysieren dekoriert=dekorieren definiert=definieren dokumentiert=dokumentieren existiert=existieren gratuliert=gratulieren kombiniert=kombinieren kommuniziert=kommunizieren konzentriert=konzentrieren motiviert=motivieren sortiert=sortieren transportiert=transportieren variiert=variieren`.split(/\s+/);
      for (const pair of pairs) { const i = pair.indexOf('='); if (i > 0) participleMap[pair.slice(0, i)] = pair.slice(i + 1); }
      const excludedInfinitives = new Set(['gelten','genießen','geraten','gebären','gedeihen','genesen','genügen','genieren','geistern','gewähren','geizen','gewinnen','gebieten','gerinnen','gellen','gerben','gären']);
      const likelyParticiple = participleMap[lower] || (/^ge[\p{L}]{3,}(?:t|en)$/iu.test(lower) && lower.length > 5 && !excludedInfinitives.has(lower) ? '__unknown__' : (/^[\p{L}]{3,}iert$/iu.test(lower) && lower.length > 6 ? '__unknown__' : ''));
      if (likelyParticiple) {
        const knownLemma = likelyParticiple === '__unknown__' ? '' : likelyParticiple;
        const baseInstruction = knownLemma
          ? `شکل «${raw}» Partizip II فعل «${knownLemma}» است. پروفایل مصدر «${knownLemma}» را بساز و صرف‌ها را از مصدر تولید کن.`
          : `«${raw}» احتمالاً Partizip II است، اما مصدر آن در نگاشت محلی نیست. مصدر استاندارد آلمانی را با دانش زبانی تشخیص بده. در خروجی de باید مصدر باشد و اگر چند تحلیل معتبر وجود دارد آن‌ها را در notes توضیح بده. شکل ورودی را به‌اشتباه مصدر فرض نکن.`;
        setAiChoicePrompt({ title: 'احتمال شکل Partizip II', message: knownLemma
          ? `«${raw}» معمولاً Partizip II فعل «${knownLemma}» است. کدام مسیر را می‌خواهید؟`
          : `«${raw}» از نظر ساخت واژه ممکن است Partizip II باشد، اما مصدر قطعی نیست. کدام مسیر را می‌خواهید؟`, options: [
          option(`همین «${raw}» را به‌عنوان صفت/Partizip بررسی کن`, raw, `واژهٔ هدف دقیقاً «${raw}» است؛ آن را به مصدر تبدیل نکن. مشخص کن آیا کاربرد وصفی طبیعی دارد یا فقط Partizip II است و مثال طبیعی بده.`),
          option(knownLemma ? `پروفایل فعل پایه «${knownLemma}» را بساز` : 'مصدر فعل را با کمک هوش مصنوعی تشخیص بده', knownLemma || raw, baseInstruction + (knownLemma ? '' : ' پس از دریافت پاسخ، فیلد ورودی را نیز با مصدر خروجی جایگزین کن.'))
        ] });
        return;
      }
    }
    if (!formDe.trim()) {
      onShowToast('ابتدا کلمهٔ آلمانی را بنویسید.', true);
      return;
    }
    if (checkForDuplicate(choice?.target || formDe.trim(), dupArt)) {
      onShowToast('این واژه از قبل در کتابخانه وجود دارد؛ هوش مصنوعی اجرا نشد.', true);
      return;
    }
    aiOperationRef.current = true;
    setAiLoading(true);
    try {
      const targetWord = choice?.target || formDe.trim();
      const catOverride = formCat && formCat !== '__new' ? formCat : undefined;
      // de.wiktionary: آرتیکل/جمع/صرف‌ها رایگان و تأییدشده؛ تعریف و مثال‌ها مادهٔ خام پرامپت (ex تعریف‌مانند، ex2 کاربردی)
      const wikiE = await wiktEntry(targetWord, kindHint === 'VERB' ? { kind: 'verb' } : kindHint === 'NOUN' ? { kind: 'noun' } : (dupArt ? { art: dupArt } : undefined)).catch(() => null);
      const basePrompt = aiDepthRef.current === 'full'
        ? AIP(targetWord, wordsRef.current, catOverride)
        : buildSinglePromptDepth(targetWord, wordsRef.current, aiDepthRef.current, catOverride);
      const prompt = basePrompt + wiktFactsPrompt(wikiE, aiDepthRef.current) + (choice?.instruction ? `\n\nIMPORTANT USER-SELECTED MEANING/FORM:\n${choice.instruction.replace(/^KIND-(?:NOUN|VERB):/, '')}\nUse the selected target exactly and do not revert to another meaning.` : '');
      const resText = await generateWithGemini(prompt, { timeoutMs: 25000 });
      const duplicateAfterAi = checkForDuplicate(choice?.target || formDe.trim(), dupArt);
      if (duplicateAfterAi) {
        onShowToast('این واژه در حین پردازش به کتابخانه اضافه شده است؛ اطلاعات تولیدشده اعمال نشد.', true);
        return;
      }
      const parsed = parseAI(resText);
      if (parsed[0]) applyWiktFacts(parsed[0], wikiE, targetWord);
      const { ws, errs } = aiToIMP(parsed, wordsRef.current, formCat && formCat !== '__new' ? formCat : undefined);
            if (choice?.instruction.includes('فیلد ورودی را نیز با مصدر خروجی جایگزین کن') && ws[0]?.de) setFormDe(ws[0].de);
      // user typed a misspelling and let AI continue: keep the AI's correct dictionary form
      if (!choice && ws[0]?.de) {
        const typedLower = formDe.trim().toLocaleLowerCase('de');
        const aiLower = ws[0].de.trim().toLocaleLowerCase('de');
        if (typedLower && typedLower !== aiLower && lev(typedLower, aiLower) <= 3) {
          setFormDe(ws[0].de);
          onShowToast(`املای واژه اصلاح شد: ${formDe.trim()} → ${ws[0].de}`);
        }
      }
            if (ws.length > 0) {
        const item = ws[0];
        // Phase 3: AI returned the proper dictionary form for a misspelled input → fix the form word
        if (item.de) {
          const typedBare = (choice?.target || formDe.trim()).trim().replace(/^(der|die|das)\s+/i, '');
          const dTyped = typedBare.toLocaleLowerCase('de');
          const dAi = item.de.trim().toLocaleLowerCase('de');
          if (dTyped && dAi) {
            if (dTyped === dAi && typedBare !== item.de.trim()) {
              // case-only difference: adopt the AI's dictionary casing (e.g. Machen → machen)
              setFormDe(item.de.trim());
              onShowToast(`شکل واژه اصلاح شد: ${typedBare} → ${item.de.trim()}`);
            } else if (dTyped !== dAi && lev(dTyped, dAi) <= 3) {
              setFormDe(item.de.trim());
              onShowToast(`املای واژه اصلاح شد: ${typedBare} → ${item.de.trim()}`);
            }
          }
        }
        // تکمیل کامل بار اول: فقط جاهای خالی؛ دفعه‌های بعد: بازنویسی
        const keep = aiDepthRef.current === 'full' && !formFullAt;
        if (item.art) setFormArt(prev => (keep && prev.trim() ? prev : item.art!));
        if (item.fa) setFormFa(prev => (keep && prev.trim() ? prev : item.fa!));
        if (item.en) setFormEn(prev => (keep && prev.trim() ? prev : item.en!));
        if (item.syn) setFormSyn(prev => (keep && prev.trim() ? prev : item.syn!));
        if (item.synFa) setFormSynFa(prev => (keep && prev.trim() ? prev : item.synFa!));
        if (item.ant) setFormAnt(prev => (keep && prev.trim() ? prev : item.ant!));
        if (item.antFa) setFormAntFa(prev => (keep && prev.trim() ? prev : item.antFa!));
        if (item.pl) setFormPl(prev => (keep && prev.trim() ? prev : item.pl!));
        if (item.pos) setFormPos(prev => (keep && isEditing && prev.trim() ? prev : item.pos!));
        if (item.lvl) setFormLvl(prev => (keep && isEditing && prev.trim() ? prev : item.lvl!));
        if (item.ex) setFormEx(prev => (keep && prev.trim() ? prev : item.ex!));
        if (item.exFa) setFormExFa(prev => (keep && prev.trim() ? prev : item.exFa!));
        if (item.ex2) setFormEx2(prev => (keep && prev.trim() ? prev : item.ex2!));
        if (item.ex2Fa) setFormEx2Fa(prev => (keep && prev.trim() ? prev : item.ex2Fa!));
        if (item.cloze) setFormCloze(prev => (keep && prev.trim() ? prev : item.cloze!));
        if (item.ans) setFormAns(prev => (keep && prev.trim() ? prev : item.ans!));
        if (item.conj) setFormConj(prev => (keep && prev.trim() ? prev : item.conj!));
        if (item.prat) setFormPrat(prev => (keep && prev.trim() ? prev : item.prat!));
        if (item.perf) setFormPerf(prev => (keep && prev.trim() ? prev : item.perf!));
        if (item.komparativ) setFormKomparativ(prev => (keep && prev.trim() ? prev : item.komparativ!));
        if (item.superlativ) setFormSuperlativ(prev => (keep && prev.trim() ? prev : item.superlativ!));
        if (item.imperativDu) setFormImperativDu(prev => (keep && prev.trim() ? prev : item.imperativDu!));
        if (item.imperativIhr) setFormImperativIhr(prev => (keep && prev.trim() ? prev : item.imperativIhr!));
        if (item.imperativSie) setFormImperativSie(prev => (keep && prev.trim() ? prev : item.imperativSie!));
        if (item.sep) setFormSep(prev => (keep && prev.trim() ? prev : item.sep!));
        if (item.notes) {
          if (aiDepthRef.current === 'full') setFormNotes(prev => (keep && prev.trim() ? prev : item.notes!));
          else setFormNotes(prev => withStructureLine(prev, item.notes)); // نیمه/سبک: یادداشت قبلی حفظ می‌شود
        }
        if (item.cat && !formCat) setFormCat(item.cat);
        // fast depth → mark as needing full profile
        if (aiDepthRef.current !== 'full') setNeedsFullFlag(true);
        // hard guarantee: non-noun headword is lowercase in the form (e.g. Machen → machen)
        {
          const posStr = String(item.pos || formPos || '').trim();
          const nounLike = !!item.art || ['اسم', 'Nomen'].includes(posStr);
          const fd = (item.de && item.de.trim()) || formDe.trim();
          if (!nounLike && fd && /^[A-ZÄÖÜ]/.test(fd)) setFormDe(fd.charAt(0).toLocaleLowerCase('de') + fd.slice(1));
        }
        if (aiDepthRef.current === 'full') { setNeedsFullFlag(false); setFormFullAt(Date.now()); } // 💎 → the word is now fully profiled
        if (aiDepthRef.current === 'mid') setFormMidAt(Date.now());
        // درخواست کاربر: باکس واژه پس از تکمیل، خودِ فعل با sich + حرف اضافه/حالت دستوری را نشان بدهد
        // (warten → warten auf +A | sich freuen → sich freuen auf +A | gratulieren → gratulieren zu +D)
        // فقط وقتی پایهٔ واژه همان چیزی است که کاربر نوشته/انتخاب کرده (تا املای درست‌شده هم داخل باکس بیاید)
        if (item.de) {
          const typedRaw = (choice?.target || formDe.trim()).trim();
          const aiRaw = item.de.trim();
          const annotatedNow = /\+\s*(?:a|d|g|akk|dat|gen)\b/i.test(aiRaw) || (/^sich\s/i.test(aiRaw) && !/^sich\s/i.test(typedRaw));
          if (annotatedNow && typedRaw && duplicateKey(aiRaw) !== duplicateKey(typedRaw)) {
            const bT = bareHeadNoPrep(typedRaw); // حرف اضافه‌ای که خودِ کاربر تایپ کرده جزو مقایسه نیست (abhängen von ↔ abhängen von +D)
            const bA = bareHead(aiRaw);
            if (bT && bA && (bT === bA || lev(bT, bA) <= 2)) {
              setFormDe(aiRaw);
              onShowToast(`باکس واژه کامل شد: ${aiRaw}`);
            }
          }
        }
        onShowToast(`واژه تکمیل شد (${aiDepthRef.current === 'full' ? 'کامل — ۲۸ فیلد' : aiDepthRef.current === 'mid' ? 'نیمه' : 'سبک'}).`);
      } else if (errs.length > 0) {
        onShowToast(errs[0], true);
      }
    } catch (err: any) {
      onShowToast(err.message || 'خطا در تکمیل با هوش مصنوعی', true);
    } finally {
      aiOperationRef.current = false;
      setAiLoading(false);
    }
  };

  const handleQuickTranslate = async () => {
    if (aiOperationRef.current) return;
    // Reverse lookup: Persian or English meaning → closest German word; fills Fa and En boxes too
    if (!formDe.trim()) {
      const fa = formFa.trim();
      const en = formEn.trim();
      if (!fa && !en) {
        onShowToast('ابتدا واژهٔ آلمانی یا معنی فارسی/انگلیسی را بنویسید.', true);
        return;
      }
      aiOperationRef.current = true;
      setTranslateLoading(true);
      try {
        const src = fa ? `Persian meaning: "${fa}"` : `English word or phrase: "${en}"`;
        let r: any = await getExplain('rev2', [src]);
        if (!r) {
          r = parseAI(await generateWithGemini(`You are a German vocabulary assistant. Given the input, find the single closest standard German dictionary word.
 ${src}
Answer ONLY a JSON array, no code fence, no commentary:
[{"de":"German word without article","art":"der|die|das|","fa":"...","en":"closest English equivalent, lowercase"}]
fa: ${FA_RULE}`, { timeoutMs: 15000, retries: 0 }))[0];
          if (r?.de) saveExplain('rev2', [src], r);
        }
        if (!r || !r.de) throw new Error('معادلی پیدا نشد.');
        const m = /^(der|die|das)\s+(.+)$/i.exec(String(r.de).trim());
        setFormDe(m ? m[2] : String(r.de).trim());
        if (m && !formArt) setFormArt(m[1].toLowerCase());
        if (r.fa) setFormFa(String(r.fa).trim());
        if (r.en) setFormEn(String(r.en).trim());
        onShowToast('واژهٔ آلمانی و ترجمه‌ها تکمیل شد.');
      } catch (e: any) {
        onShowToast(e?.message || 'ترجمه سریع ناموفق بود.', true);
      } finally {
        aiOperationRef.current = false;
        setTranslateLoading(false);
      }
      return;
    }
    if (checkForDuplicate()) {
      onShowToast('این واژه از قبل در کتابخانه وجود دارد؛ ترجمهٔ هوش مصنوعی اجرا نشد.', true);
      return;
    }
    aiOperationRef.current = true;
    setTranslateLoading(true);
    try {
      const res = await quickTranslateWithGemini(formDe.trim());
      const duplicateAfterTranslate = checkForDuplicate();
      if (duplicateAfterTranslate) {
        onShowToast('این واژه در حین ترجمه به کتابخانه اضافه شده است؛ ترجمه اعمال نشد.', true);
        return;
      }
      if (res && res.fa) {
        setFormFa(res.fa);
        if (res.art && !formArt) setFormArt(res.art.toLowerCase());
        if (res.pos && !formPos) setFormPos(res.pos);
        if (res.lvl && !formLvl) setFormLvl(res.lvl);
        onShowToast(`ترجمهٔ سریع انجام شد: ${res.fa}`);
      } else {
        onShowToast('ترجمه‌ای دریافت نشد. لطفاً دوباره امتحان کنید.', true);
      }
    } catch (err: any) {
      onShowToast(err.message || 'خطا در ترجمه سریع با هوش مصنوعی', true);
    } finally {
      aiOperationRef.current = false;
      setTranslateLoading(false);
    }
  };

  const handleApplyPastedJson = () => {
    if (!pasteAiJson.trim()) return;
    try {
      const parsed = parseAI(pasteAiJson);
      const keepCat = formCat && formCat !== '__new' ? formCat : undefined; // دستهٔ از قبل تعریف‌شده دست‌نخورده می‌ماند
      const { ws, errs } = aiToIMP(parsed, words, keepCat);
      if (errs.length > 0) {
        onShowToast(errs[0], true);
        return;
      }
      if (ws.length > 0) {
        const item = ws[0];
        if (item.de) setFormDe(item.de);
        if (item.art) setFormArt(item.art);
        if (item.fa) setFormFa(item.fa);
        if (item.en) setFormEn(item.en);
        if (item.cat && !keepCat && formCat !== '__new') setFormCat(item.cat);
        if (item.syn) setFormSyn(item.syn);
        if (item.synFa) setFormSynFa(item.synFa);
        if (item.ant) setFormAnt(item.ant);
        if (item.antFa) setFormAntFa(item.antFa);
        if (item.pl) setFormPl(item.pl);
        if (item.pos) setFormPos(item.pos);
        if (item.lvl) setFormLvl(item.lvl);
        if (item.ex) setFormEx(item.ex);
        if (item.exFa) setFormExFa(item.exFa);
        if (item.ex2) setFormEx2(item.ex2);
        if (item.ex2Fa) setFormEx2Fa(item.ex2Fa);
        if (item.cloze) setFormCloze(item.cloze);
        if (item.ans) setFormAns(item.ans);
        if (item.conj) setFormConj(item.conj);
        if (item.prat) setFormPrat(item.prat);
        if (item.perf) setFormPerf(item.perf);
        if (item.komparativ) setFormKomparativ(item.komparativ);
        if (item.superlativ) setFormSuperlativ(item.superlativ);
        if (item.imperativDu) setFormImperativDu(item.imperativDu);
        if (item.imperativIhr) setFormImperativIhr(item.imperativIhr);
        if (item.imperativSie) setFormImperativSie(item.imperativSie);
        if (item.sep) setFormSep(item.sep);
        if (item.notes) setFormNotes(item.notes);
        setPasteAiJson('');
        onShowToast('اطلاعات JSON وارد شد.');
      }
    } catch (e: any) {
      onShowToast('قالب JSON معتبر نیست.', true);
    }
  };

  // Phase 3: Persian → German equivalents (find candidates from a Persian meaning)
  const [faCandidates, setFaCandidates] = useState<{ de: string; art: string; short: string; en?: string }[]>([]);
  const [faLoading, setFaLoading] = useState(false);
  // suggestions must vanish whenever the form closes (× / save / tab switch)
  React.useEffect(() => {
    if (!isFormOpen) { setFaCandidates([]); setFaLoading(false); }
  }, [isFormOpen]);
  // منطق مشترک «پیدا کردن معادل‌های آلمانی» (فرم افزودن + دکمهٔ افزودن در جستجوی بی‌نتیجه)
  const lookupGermanEquivalents = async (fa: string, en: string) => {
      const sourceLine = fa
        ? `A Persian-speaking learner knows the meaning "${fa}" and wants the German word.`
        : `An English-speaking learner knows the English word/phrase "${en}" and wants the German word. Translate from ENGLISH to German directly.`;
      const prompt = `You are a German vocabulary assistant. ${sourceLine}
Give the 5 most common German equivalents (different senses if applicable).
Every "short" value MUST be in PERSIAN (2-5 words), regardless of the input language.
Answer ONLY a JSON array, no code fence, no commentary:
[{"de":"German word without article","art":"der|die|das|","short":"Persian hint (2-5 words)","en":"closest English equivalent, lowercase"}]`;      const out = await generateWithGemini(prompt, { timeoutMs: 15000, retries: 0 });
      const list = parseAI(out)
        .filter((x: any) => x && typeof x.de === 'string' && x.de.trim())
        .slice(0, 5)
        .map((x: any) => ({ de: String(x.de).trim(), art: ['der', 'die', 'das'].includes(String(x.art || '')) ? String(x.art) : '', short: String(x.short || '').trim(), en: String(x.en || '').trim() }));
      return list;
  };
  const handleFaToDe = async () => {
    const fa = formFa.trim();
    const en = formEn.trim();
    if ((!fa && !en) || faLoading) return;
    setFaLoading(true);
    setFaCandidates([]);
    try {
      const list = await lookupGermanEquivalents(fa, en);
      setFaCandidates(list);
      if (list.length === 0) onShowToast('معادلی پیدا نشد؛ عبارت را دقیق‌تر بنویس.', true);
    } catch (e: any) {
      onShowToast(e?.message || 'یافتن معادل ممکن نشد.', true);
    } finally {
      setFaLoading(false);
    }
  };
  const pickFaCandidate = (c: { de: string; art: string; short: string; en?: string }) => {
    // suggestions + typed Persian cleared; picked word lands in the German box; form stays open
    setFaCandidates([]);
    setFormFa('');
    setFormArt(c.art);
    setFormDe(c.de);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    onShowToast(`«${c.de}» انتخاب شد؛ حالا تکمیل خودکار یا دستی ادامه بده.`, false);
  };

  // ساخت خودکار تصویر با Gemini حذف شد — سرویس کار نمی‌کرد؛ به‌جای آن پرامت «کارت عکس» کپی و در هوش مصنوعی بیرونی استفاده می‌شود.

  const handleCopyPrompt = async () => {
    if (!formDe.trim()) {
      onShowToast('ابتدا کلمهٔ آلمانی را بنویسید.', true);
      return;
    }
    try {
      await navigator.clipboard.writeText(AIP(formDe.trim(), words, formCat && formCat !== '__new' ? formCat : undefined));
      onShowToast('دستور با موفقیت کپی شد. می‌توانید در ChatGPT یا Claude بچسبانید.');
    } catch (e) {
      onShowToast('کپی در کلیپ‌بورد ممکن نشد.', true);
    }
  };

  // پرامت ساخت «کارت واژه» با هوش مصنوعی بیرونی — متن جدید کاربر؛ HEADWORD و EXAMPLE از فرم فعلی پر می‌شوند
  // و معنی فارسی/انگلیسی + ترجمهٔ فارسی مثال (اگر در فرم باشند) به بلوک «For this card, use» اضافه می‌شود.
  const buildImageCardPrompt = (de: string, art: string, ex: string, fa: string, en: string, exFa: string): string => {
    const raw = art ? `${art} ${de}` : de;
    const head = raw.charAt(0).toLocaleUpperCase('de') + raw.slice(1); // «Das Zeugnis» مثل قالب اصلی
    const line = (label: string, value: string) => (value ? `${label}: ${value}\n` : '');
    return `Create a modern, visually memorable German vocabulary-learning card. The design should be colorful, polished, contemporary, and easy to study from, with a subtle playful touch rather than a heavily fantasy-inspired look.

INPUT — CHANGE THESE FOR EACH NEW CARD

HEADWORD: ${head}
EXAMPLE: ${ex}
${line('PERSIAN MEANING', fa)}${line('ENGLISH MEANING', en)}${line('PERSIAN TRANSLATION OF EXAMPLE', exFa)}
These two inputs may change for every future card. Always use the current HEADWORD and EXAMPLE exactly as provided, and automatically adapt the illustration, translations, and mnemonic to the current target word.

LAYOUT

* Use a horizontal landscape canvas, slightly narrower than a 16:9 aspect ratio.
* Place the complete German headword prominently at the very top.
* Make the illustration large and dominant, occupying most of the central area.
* Put compact, clearly separated text sections below the illustration.
* Use a clean editorial layout, balanced spacing, subtle paper texture, and modern typography.
* Ensure every line is readable and correctly spelled.

ILLUSTRATION STYLE

Create a contemporary, charming editorial illustration with rich colors, soft lighting, expressive characters, and a memorable visual metaphor.

Avoid excessive fantasy elements, medieval settings, wizard hats, castles, magical creatures, and ornate scrolls.

Instead, use a modern everyday setting with imaginative visual storytelling. The scene should immediately communicate the meaning of the target word.

For future vocabulary words, automatically create a new illustration that directly represents the specific word and its most relevant meaning. Do not reuse the same scene for every card.

TEXT CONTENT AND ORDER

1. The exact German headword, including its article.
2. The Persian meaning of the headword (if not provided above, create it automatically).
3. The English meaning of the headword (if not provided above, create it automatically).
4. The exact German example sentence provided in the EXAMPLE input.
5. A natural Persian translation of that exact example sentence (if not provided above, create it automatically).
6. A short, memorable Persian sound-based mnemonic for the German headword.

Mnemonic: Create a short, playful Persian phonetic association that begins with the exact German headword and helps a Persian speaker remember its meaning. Keep it natural, memorable, and relevant to the word.

COLOR RULES

* Color only the German article in the headword soft pink (for example "Das").
* Keep the rest of the headword entirely black and in one uniform color.
* Never split a word into multiple colors.
* Keep the entire German example sentence in one normal text color.
* Do not highlight the target word inside the example sentence.
* Use a harmonious, contemporary color palette throughout the illustration.

LANGUAGE AND TYPOGRAPHY

* German must be grammatically correct.
* Persian must be natural, correctly translated, and rendered with proper right-to-left typography.
* Keep German and English left-to-right.
* Make Persian letters connected correctly, with proper punctuation and spacing.
* Preserve the exact supplied German example sentence without rewriting it.
* Do not invent extra vocabulary examples.
* Do not add labels such as "Headword," "Example," "Translation," or "Mnemonic."
* Do not add any text beyond the specified content.
* Ensure the final card feels like a premium, modern language-learning flashcard rather than a fantasy book cover.

FILE SIZE

* The final exported image file must stay under 1 MB: export it as a compressed JPEG (quality about 85) with the long edge of about 1500 pixels, while keeping every line of text sharp and readable.`;
  };

  const handleCopyImageCardPrompt = async () => {
    const de = formDe.trim();
    const ex2 = formEx2.trim() || formEx.trim(); // مثال دوم، وگرنه مثال اول
    if (!de) {
      onShowToast('ابتدا کلمهٔ آلمانی را بنویسید.', true);
      return;
    }
    if (!ex2) {
      onShowToast('این واژه مثال ندارد؛ با دکمهٔ 💎 تکمیل خودکار کن یا دست‌کم یک مثال وارد کن تا پرامت صحیح ساخته شود.', true);
      return;
    }
    const ok = await copyText(buildImageCardPrompt(de, (formArt || '').trim(), ex2, formFa.trim(), formEn.trim(), formExFa.trim()));
    onShowToast(ok
      ? 'پرامت کارت عکس کپی شد؛ در هوش مصنوعی بیرونی بچسبان، تصویر را بگیر و بعد با 📷 در پروفایل واژه اضافه کن.'
      : 'کپی در کلیپ‌بورد ممکن نشد.', !ok);
  };

  const handleSave = () => {
    if (!formDe.trim() || !formFa.trim()) {
      onShowToast('کلمهٔ آلمانی و ترجمهٔ فارسی الزامی هستند.', true);
      return;
    }

    if (checkForDuplicate()) {
      onShowToast('این واژه قبلاً ثبت شده است. برای جلوگیری از ثبت تکراری، ذخیره انجام نشد.', true);
      return;
    }

    let finalCat = formCat;
    if (formCat === '__new') {
      finalCat = resolveCat(newCatInput, words);
    }

    onSaveWord(
      {
        de: formDe.trim(),
        art: formArt,
        fa: formFa.trim(),
        en: formEn.trim(),
        needsFull: needsFullFlag,
        fullAt: formFullAt,
        midAt: formMidAt,
        cat: finalCat,
        syn: formSyn.trim(),
        synFa: formSynFa.trim(),
        ant: formAnt.trim(),
        antFa: formAntFa.trim(),
        pl: formPl.trim(),
        pos: formPos.trim(),
        lvl: formLvl.trim(),
        ex: formEx.trim(),
        exFa: formExFa.trim(),
        ex2: formEx2.trim(),
        ex2Fa: formEx2Fa.trim(),
        cloze: formCloze.trim(),
        ans: formAns.trim(),
        conj: formConj.trim(),
        prat: formPrat.trim(),
        perf: formPerf.trim(),
        komparativ: formKomparativ.trim(),
        superlativ: formSuperlativ.trim(),
        imperativDu: formImperativDu.trim(),
        imperativIhr: formImperativIhr.trim(),
        imperativSie: formImperativSie.trim(),
        sep: formSep.trim(),
        tags: formTags.trim(),
        notes: formNotes.trim(),
        img: formImg
      },
      isEditing
    );
    setDuplicateWord(null);
    resetForm();
  };

  // محتوای زیرتب‌های واژگان — مثل داشبورد، تمرین‌ها و تنظیمات: بدون هدر و بدون ضربدر (عنوان را خود نوار تب نشان می‌دهد).
  // فقط یک ردیف آیکن‌دارِ بدون کادر برای راهنما (و چاپ در خانواده‌ها) می‌ماند؛ و وقتی یک خانواده باز است،
  // دکمهٔ بازگشت به فهرست خانواده‌ها (چون صفحهٔ خانواده دکمهٔ بازگشت خودش را ندارد).
  const renderEmbedTab = (icon: string, title: string, helpTopic: string, content: React.ReactNode) => {
    const familyOpen = helpTopic === 'families' && !!openFamilyId && buildWordFamilies(words).some(f => f.id === openFamilyId);
    return (
      <div className="space-y-3">
        {/* هدر یکدست مثل تنظیمات: آیکن در قاب رنگی + عنوان — هم‌ارتفاع ردیف قبلی (۲rem) تا صفحه پایین نرود */}
        <div className="flex items-center justify-between gap-2 min-h-[2rem]">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-xl bg-primary-50 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 flex items-center justify-center text-base shadow-inner flex-shrink-0" aria-hidden="true">{icon}</div>
            <h3 className="font-extrabold text-sm md:text-base text-slate-900 dark:text-slate-100 truncate">{title}</h3>
            {familyOpen && (
              <button data-back
                type="button"
                onClick={() => { listReturnRef.current = null; familyEditReturnRef.current = null; setOpenFamilyId(null); }}
                className="text-xs font-bold text-primary px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-sunken flex-shrink-0"
              >
                ‹ بازگشت
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0" dir="ltr">
            <IconBtn onClick={() => onOpenHelp(helpTopic)} title={`راهنمای ${title}`}><HelpCircle size={18} className="text-primary" /></IconBtn>
            {helpTopic === 'families' && <span id="wb-embed-tools" className="contents" />}
          </div>
        </div>
        <div className="embed-host">{content}</div>
      </div>
    );
  };

  return (
    <div className="space-y-4 text-right">
      {/* Tab bar (same look as the exercises tabs) */}
      <div className={addOnly ? 'hidden' : 'sticky top-16 md:top-[4.5rem] z-20 -mx-2 px-2 py-2 bg-page'}>
        {(() => {
          const go = (id: typeof tab) => { familyEditReturnRef.current = null; familyAddFormRef.current = false; setTab(id); };
          const groups: { label: string; ids: (typeof tab)[] }[] = [
            { label: 'لیست', ids: ['list'] },
            { label: 'ابزارها', ids: ['conj', 'families', 'compare'] },
            { label: 'مدیریت', ids: ['manage', 'catmgr', 'quality', 'dups', 'cover'] }
          ];
          const addIds: (typeof tab)[] = ['add', 'group'];
          const adding = addIds.includes(tab);
          const subIds = adding ? addIds : groups.find(g => g.ids.includes(tab))?.ids ?? [];
          return (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="flex-1 flex gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-sunken border border-line">
                  {groups.map(g => {
                    const on = g.ids.includes(tab);
                    return (
                      <button key={g.label} type="button" aria-pressed={on} onClick={() => { if (!on) go(g.ids[0]); }}
                        className={`flex-1 min-h-[2.5rem] rounded-xl text-sm font-bold transition ${on ? 'bg-card text-primary shadow-sm' : 'text-muted'}`}>
                        {g.label}
                      </button>
                    );
                  })}
                </div>
                <button type="button" aria-pressed={adding} onClick={() => { if (!adding) go('add'); }}
                  className="min-h-[2.75rem] px-4 rounded-2xl bg-primary-solid text-white text-sm font-bold whitespace-nowrap active:scale-95">
                  {isEditing ? '✏️ ویرایش' : '➕ افزودن'}
                </button>
              </div>
              {subIds.length > 1 && (
                <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {LIB_TABS.filter(t => subIds.includes(t.id)).map(t => (
                    <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => go(t.id)}
                      className={`flex-none min-h-[2.5rem] px-3.5 rounded-full text-xs font-bold whitespace-nowrap border ${tab === t.id ? 'bg-primary-solid text-white border-transparent' : 'bg-card border-line'}`}>
                      {isEditing && t.id === 'add' ? '✏️ ویرایش واژه' : `${t.icon} ${t.label}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>
      {/* Phase 3: empty-search suggestion — opens the existing creation workflow */}
{tab === 'list' && noResults && (
<div className="mb-3 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm">
<div className="font-bold text-slate-800 dark:text-slate-100 mb-1">
با این جستجو واژه‌ای یافت نشد.
</div>
<div className="hidden md:block text-muted mb-2">
«{searchQuery.trim()}» در واژگان شما نیست — می‌توانی همین حالا اضافه‌اش کنی (دسته و نوع تکمیل را انتخاب کن).
</div>
{suggestions.length > 0 && suggestionChips}
<button
type="button"
onClick={addFromSearch}
className="bg-primary-solid text-white px-4 py-2 rounded-xl text-xs md:text-sm font-bold"
>
{/[\u0600-\u06FF]/.test(searchQuery) ? '🔎 پیدا کردن معادل‌های آلمانی' : '➕ افزودن'} «{searchQuery.trim()}»
</button>
</div>
)}
{tab === 'list' && !noResults && formMatches.length > 0 && (
<div className="mb-3 p-3 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 text-sm">
{suggestionChips}
</div>
)}
{tab === 'list' && searchPick && (
<ModalBackdrop className="bg-black/50 flex items-center justify-center p-4" onClose={closeSearchPick}>
  <div dir="rtl" className="w-full max-w-md max-h-[80vh] overflow-y-auto rounded-2xl bg-card dark:bg-slate-900 border border-line shadow-2xl p-4" onClick={e => e.stopPropagation()}>
    <div className="flex items-center justify-between gap-2 mb-3">
      <div className="text-sm font-bold text-slate-800 dark:text-slate-100">معادل آلمانی «{searchPick.q}» — کدام را می‌خواهی؟</div>
      <button type="button" onClick={closeSearchPick} aria-label="بستن" className="px-2 py-1 text-lg text-muted">✕</button>
    </div>
    {searchPick.loading && <div className="py-6 text-center text-sm text-muted"><span className="inline-block animate-spin">⏳</span> در حال یافتن معادل‌ها…</div>}
    <div className="space-y-1.5">
      {searchPick.list.map((c, i) => (
        <button key={i} type="button" onClick={() => { const meaning = searchPick.q; closeSearchPick(); setQuickAdd({ de: c.de, art: c.art, meaning }); }} className="w-full border border-slate-300 dark:border-slate-600 hover:border-emerald-500 rounded-xl px-3 py-2 flex items-center justify-between gap-2">
          <span className="flex flex-col items-start leading-tight min-w-0">
            <span className="text-xs text-muted">{c.short}</span>
            {c.en && <span dir="ltr" className="text-2xs text-slate-500 dark:text-slate-400 font-sans">{c.en}</span>}
          </span>
          <span dir="ltr" className="font-sans font-bold text-sm text-slate-900 dark:text-slate-100 flex-shrink-0">{c.art ? c.art + ' ' : ''}{c.de}</span>
        </button>
      ))}
    </div>
    {searchPick.error && (
      <div className="text-center">
        <p className="text-sm text-red-600 dark:text-red-300 mb-3">{searchPick.error}</p>
        <div className="flex justify-center gap-2">
          <button type="button" onClick={() => void loadSearchPick(searchPick.q)} className="bg-primary-solid text-white px-3 py-2 rounded-xl text-xs font-bold">تلاش دوباره</button>
          <button type="button" onClick={() => openFormFromSearch('', '', searchPick.q)} className="border border-line px-3 py-2 rounded-xl text-xs font-bold">ورود دستی</button>
        </div>
      </div>
    )}
  </div>
</ModalBackdrop>
)}
{tab === 'list' && quickAdd && (
<QuickAddPopup
target={quickAdd}
words={words}
onSaveWord={onSaveWord}
onOpenForm={() => { const t = quickAdd; setQuickAdd(null); openFormFromSearch(t.de, t.art); }}
onClose={() => setQuickAdd(null)}
/>
)}
{tab === 'list' && qtOpen && searchQuery.trim() && (
<QuickTranslatePopup
query={searchQuery}
words={words}
onClose={() => setQtOpen(false)}
onSaveWord={onSaveWord}
onSelectWord={onSelectWord}
/>
)}
{/* Add / Edit Word Form Accordion */}
      {isFormOpen && (
        <div className="bg-card border border-line rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 px-4 py-3 -m-5 mb-4 rounded-t-2xl border-b border-line bg-slate-50/80 dark:bg-sunken/60">
            <div className="flex items-center gap-2">
              <span className="text-xl leading-none" aria-hidden="true">{isEditing ? '✏️' : '➕'}</span>
              <h3 className="font-bold text-sm md:text-base text-slate-900 dark:text-slate-100">
                {isEditing ? `ویرایش واژه: ${editingWord?.de}` : 'افزودن واژهٔ جدید'}
              </h3>
            </div>
            <div className="flex items-center gap-2" dir="ltr">
              <IconBtn onClick={() => { resetForm(); setFaCandidates([]); }} title="انصراف"><X size={18} className="text-red-500" /></IconBtn>
              <IconBtn onClick={() => onOpenHelp('add_word')} title="راهنمای افزودن واژه"><HelpCircle size={18} className="text-primary" /></IconBtn>
              <IconBtn onClick={handlePickFormImage} active={!!formImg} title={formImg ? 'تغییر تصویر' : 'افزودن تصویر'}><Camera size={18} className="text-primary" /></IconBtn>
              <IconBtn onClick={handleSave} title={isEditing ? 'ذخیره' : 'افزودن'}><Save size={18} className="text-primary" /></IconBtn>
            </div>
          </div>

          {pendingFormImg && (
            <ImageCropper
              src={pendingFormImg}
              onCancel={() => setPendingFormImg(null)}
              onConfirm={applyFormImage}
            />
          )}

          {/*
            Fulfills User Request #25:
            "اون باکس « کلمه آلمانی» رو بیار بالا گزینه اول باشه و bold باشه،
            که کاربر وارد ک شد سردرگم نباشه و بدونه اول باید کلمه رو اونجا بزنه ."
          */}
          <div className="bg-primary-50/70 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-extrabold text-primary">
              کلمهٔ آلمانی (گام اول - الزامی):
              </label>
              <button
                type="button"
                onClick={handleQuickTranslate}
                disabled={translateLoading || !formDe.trim()}
                className="text-2xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2 py-0.5 rounded-lg border border-amber-200 dark:border-amber-800 disabled:opacity-40 transition flex items-center gap-1 flex-shrink-0 whitespace-nowrap"
              >
                {translateLoading ? '⏳...' : '⚡ ترجمه سریع'}
              </button>
            </div>
              <GermanKeysField value={formDe} onChange={v => { setFormDe(v); setDuplicateWord(null); }}>
                {ref => (
                  <input
                    ref={ref}
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    placeholder="z.B. Entscheidung یا gehen یا schön"
                    value={formDe}
                    onChange={e => { setFormDe(e.target.value); setDuplicateWord(null); }}
                    className="w-full bg-card dark:bg-sunken border-2 border-primary rounded-xl px-3.5 py-2.5 font-bold text-base md:text-lg outline-none font-sans"
                  />
                )}
              </GermanKeysField>
          </div>
          {duplicateWord && (
            <div role="alert" className="rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3">
              <div className="font-extrabold text-amber-900 dark:text-amber-200">
                ⚠️ این واژه از قبل در کتابخانه وجود دارد.
              </div>
              <div className="text-sm text-amber-900 dark:text-amber-100">
                <span dir="ltr" className="font-bold">{duplicateWord.art ? `${duplicateWord.art} ` : ''}{duplicateWord.de}</span>
                {duplicateWord.fa ? <span> — {duplicateWord.fa}</span> : null}
                <div className="mt-1 text-xs opacity-80">برای جلوگیری از ثبت تکراری، تکمیل هوش مصنوعی و ذخیره متوقف شده‌اند. متن واردشده پاک نمی‌شود.</div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { const existing = duplicateWord; setDuplicateWord(null); onSelectWord(existing); }}
                  className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 text-xs font-bold transition"
                >
                  مشاهدهٔ پروفایل واژهٔ موجود
                </button>
                <button
                  type="button"
                  onClick={() => setDuplicateWord(null)}
                  className="rounded-xl border border-amber-300 dark:border-amber-700 bg-card dark:bg-slate-900 px-3 py-2 text-xs font-bold transition"
                >
                  بستن هشدار و ادامهٔ ویرایش
                </button>
              </div>
            </div>
          )}

          <div className="bg-primary-50/70 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-extrabold text-primary">معنی فارسی/انگلیسی (اختیاری):</label>
                <button
                  type="button"
                  onClick={handleQuickTranslate}
                  disabled={translateLoading || (!formDe.trim() && !formFa.trim() && !formEn.trim())}
                  className="text-2xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 px-2 py-0.5 rounded-lg border border-amber-200 dark:border-amber-800 disabled:opacity-40 transition flex items-center gap-1 flex-shrink-0 whitespace-nowrap"
                >
                  {translateLoading ? '⏳...' : '⚡ ترجمه سریع'}
                </button>
              </div>
              <input
                type="text"
                dir="rtl"
                placeholder="معنی دقیق فارسی — مثلاً: کار کردن"
                value={formFa}
                onChange={e => setFormFa(e.target.value)}
                className="w-full bg-card dark:bg-sunken border-2 border-primary rounded-xl px-3.5 py-2.5 font-bold text-base md:text-lg outline-none"              />
              <input
                type="text"
                dir="ltr"
                placeholder="English equivalent (from German)"
                value={formEn}
                onChange={e => setFormEn(e.target.value)}
                className="mt-2 w-full bg-card dark:bg-sunken border-2 border-primary rounded-xl px-3.5 py-2.5 font-bold text-base md:text-lg outline-none font-sans"
              />
              <div className="mt-2.5 grid grid-cols-[1.8fr_1fr] gap-2">
                <button
                  type="button"
                  onClick={handleFaToDe}
                  disabled={faLoading || (!formFa.trim() && !formEn.trim())}
                  className="bg-primary-solid hover:bg-primary-strong text-white px-2 py-2 rounded-xl text-xs font-bold disabled:opacity-40 transition flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  {faLoading ? <><span className="inline-block animate-spin">⏳</span><span>در حال یافتن معادل‌ها…</span></> : <span>🇩🇪 پیدا کردن معادل‌های آلمانی</span>}
                </button>
                <button
                  type="button"
                  onClick={() => setFaCandidates([])}
                  disabled={faCandidates.length === 0}
                  className="border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 px-2 py-2 rounded-xl text-xs font-bold disabled:opacity-40 transition flex items-center justify-center gap-1 whitespace-nowrap"
                >
                  🗑 پاک کردن لیست
                </button>
              </div>
              {faCandidates.length > 0 && (
                <div className="mt-2.5 space-y-1.5">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200">معادل‌های پیشنهادی — یکی را انتخاب کن (کلیک → در کادر واژه می‌نشیند):</div>
                  {faCandidates.map((c, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => pickFaCandidate(c)}
                      className="w-full bg-card dark:bg-slate-800 border border-slate-300 dark:border-slate-600 hover:border-emerald-500 rounded-xl px-3 py-2 transition flex items-center justify-between gap-2"
                    >
                    <span className="flex flex-col items-start leading-tight min-w-0">
                      <span className="text-xs text-muted">{c.short}</span>
                      {c.en && <span dir="ltr" className="text-2xs text-slate-500 dark:text-slate-400 font-sans">{c.en}</span>}
                    </span>
                    <span dir="ltr" className="font-sans font-bold text-sm text-slate-900 dark:text-slate-100 flex-shrink-0">{c.art ? c.art + ' ' : ''}{c.de}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          {/* AI Helper Bar */}
          <div className="bg-slate-50 dark:bg-sunken border border-line rounded-2xl p-3.5 space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => { aiDepthRef.current = 'light'; void handleAiAutoFill(); }}
                disabled={aiLoading || translateLoading || !formDe.trim()}
                className={`${COMPLETION_BTN.light} px-2 h-11 rounded-xl text-2xs font-bold shadow-sm disabled:opacity-40 transition flex items-center justify-center gap-1`}
              >
                {aiLoading && aiDepthRef.current === 'light' ? <span className="inline-block animate-spin">⏳</span> : <><CompletionIcon depth="light" size={14} /><span>تکمیل سبک</span></>}
              </button>
              <button
                type="button"
                onClick={() => { aiDepthRef.current = 'mid'; void handleAiAutoFill(); }}
                disabled={aiLoading || translateLoading || !formDe.trim() || isMidFilled({ midAt: formMidAt, fullAt: formFullAt, fa: formFa, en: formEn, pos: formPos, lvl: formLvl, syn: formSyn, art: formArt, pl: formPl, notes: formNotes })}
                className={`${COMPLETION_BTN.mid} px-2 h-11 rounded-xl text-2xs font-bold shadow-sm disabled:opacity-40 transition flex items-center justify-center gap-1`}
              >
                {aiLoading && aiDepthRef.current === 'mid' ? <span className="inline-block animate-spin">⏳</span> : <><CompletionIcon depth="mid" size={14} /><span>تکمیل نیمه</span></>}
              </button>
              <button
                type="button"
                onClick={() => { aiDepthRef.current = 'full'; void handleAiAutoFill(); }}
                disabled={aiLoading || translateLoading || !formDe.trim()}
                className={`${COMPLETION_BTN.full} px-2 h-11 rounded-xl text-2xs font-bold shadow-sm hover:opacity-95 disabled:opacity-40 transition flex items-center justify-center gap-1`}
              >
                {aiLoading && aiDepthRef.current === 'full' ? <span className="inline-block animate-spin">⏳</span> : <><CompletionIcon depth="full" size={14} /><span>تکمیل کامل</span></>}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {/* دو دکمهٔ کپی — هم‌اندازه، کنار هم، در یک خط (درخواست کاربر) */}
              <button
                type="button"
                onClick={handleCopyPrompt}
                disabled={!formDe.trim()}
                className="bg-primary-solid hover:bg-primary-strong text-white px-2 h-11 rounded-xl text-2xs font-bold shadow-sm disabled:opacity-40 transition flex items-center justify-center gap-1 whitespace-nowrap"
              >
                📋 کپی دستور هوش مصنوعی
              </button>
              <button
                type="button"
                onClick={() => void handleCopyImageCardPrompt()}
                disabled={!formDe.trim()}
                className="bg-rose-700 hover:bg-rose-800 text-white px-2 h-11 rounded-xl text-2xs font-bold shadow-sm disabled:opacity-40 transition flex items-center justify-center gap-1 whitespace-nowrap"
                title="پرامت ساخت کارت واژه را کپی می‌کند تا در هوش مصنوعی بیرونی (ChatGPT و…) استفاده کنی"
              >
                🎨 پرامت کارت عکس (کپی)
              </button>
            </div>

            {formImg && (
              <div className="flex items-center gap-3 p-2 rounded-xl bg-card border border-line">
                <img src={formImg} alt="تصویر واژه" className="w-24 h-auto rounded-lg border border-line" />
                <IconBtn onClick={() => setFormImg('')} title="حذف تصویر" danger><X size={18} className="text-red-500" /></IconBtn>
              </div>
            )}

            {/*
              Fulfills User Request #26:
              "باکس «خروجی هوش مصنوعی را اینجا بچسبانید رو کوچیک کن الکی فضا گرفته یک خطش کن"
            */}
            <div className="space-y-2 pt-1">
              <input
                type="text"
                dir="ltr"
                placeholder="خروجی JSON هوش مصنوعی را اینجا بچسبانید..."
                value={pasteAiJson}
                onChange={e => setPasteAiJson(e.target.value)}
                className="w-full bg-card border border-line rounded-xl px-3 py-1.5 text-xs outline-none font-mono"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleApplyPastedJson}
                  disabled={!pasteAiJson.trim()}
                  className="bg-primary-solid hover:bg-primary-strong text-white px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-40 transition flex items-center justify-center gap-1.5"
                >
                  📥 اعمال JSON
                </button>
                <button
                  type="button"
                  onClick={() => setPasteAiJson('')}
                  disabled={!pasteAiJson.trim()}
                  className="border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-40 transition flex items-center justify-center gap-1.5"
                >
                  🗑 حذف JSON
                </button>
              </div>
            </div>
          </div>

          {/* Form Fields Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-bold mb-1">آرتیکل (اسم):</label>
              <select
                value={formArt}
                onChange={e => setFormArt(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              >
                <option value="">بدون آرتیکل</option>
                <option value="der">der</option>
                <option value="die">die</option>
                <option value="das">das</option>
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">دستهٔ واژه:</label>
              <select
                value={formCat}
                onChange={e => setFormCat(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              >
                <option value="">— بدون دسته —</option>
                {categories.map(([c, n]) => (
                  <option key={c} value={c}>
                    {c} ({n})
                  </option>
                ))}
                <option value="__new">➕ دستهٔ جدید…</option>
              </select>
              {formCat === '__new' && (
                <input
                  type="text"
                  placeholder="نام دسته جدید..."
                  value={newCatInput}
                  onChange={e => setNewCatInput(e.target.value)}
                  className="mt-1.5 w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-1.5 outline-none"
                />
              )}
            </div>
            <div>
              <label className="block font-bold mb-1">مترادف آلمانی:</label>
              <input
                type="text"
                dir="ltr"
                value={formSyn}
                onChange={e => setFormSyn(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">ترجمهٔ مترادف:</label>
              <input
                type="text"
                dir="rtl"
                value={formSynFa}
                onChange={e => setFormSynFa(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">متضاد آلمانی:</label>
              <input
                type="text"
                dir="ltr"
                value={formAnt}
                onChange={e => setFormAnt(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">شکل جمع (اسامی):</label>
              <input
                type="text"
                dir="ltr"
                value={formPl}
                onChange={e => setFormPl(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">نوع کلمه (Part of Speech):</label>
              <input
                type="text"
                placeholder="اسم، فعل، صفت، قید..."
                value={formPos}
                onChange={e => setFormPos(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">سطح (CEFR):</label>
              <select
                value={formLvl}
                onChange={e => setFormLvl(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              >
                <option value="A1">A1</option>
                <option value="A2">A2</option>
                <option value="B1">B1</option>
                <option value="B2">B2</option>
                <option value="C1">C1</option>
                <option value="C2">C2</option>
              </select>
            </div>
          </div>

          {( /(صفت|adjektiv|adjective)/i.test(formPos) ) && (
           <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
             <div><label className="block font-bold mb-1">Komparativ (صفت تفضیلی):</label><input type="text" dir="ltr" value={formKomparativ} onChange={e => setFormKomparativ(e.target.value)} placeholder="z. B. größer" className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none" /></div>
             <div><label className="block font-bold mb-1">Superlativ (عالی‌ترین):</label><input type="text" dir="ltr" value={formSuperlativ} onChange={e => setFormSuperlativ(e.target.value)} placeholder="z. B. am größten / der größte" className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none" /></div>
           </div>
         )}

         {/* Example sentences */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <label className="block font-bold mb-1">جملهٔ مثال ۱ (آلمانی):</label>
              <input
                type="text"
                dir="ltr"
                value={formEx}
                onChange={e => setFormEx(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">ترجمهٔ مثال ۱ (فارسی):</label>
              <input
                type="text"
                dir="rtl"
                value={formExFa}
                onChange={e => setFormExFa(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
          </div>

          {/* Second example */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <label className="block font-bold mb-1">جملهٔ مثال ۲ (آلمانی):</label>
              <input
                type="text"
                dir="ltr"
                value={formEx2}
                onChange={e => setFormEx2(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">ترجمهٔ مثال ۲ (فارسی):</label>
              <input
                type="text"
                dir="rtl"
                value={formEx2Fa}
                onChange={e => setFormEx2Fa(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
          </div>

          {/* Cloze & Grammar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
            <div>
              <label className="block font-bold mb-1">جمله جای‌خالی (با _____):</label>
              <input
                type="text"
                dir="ltr"
                value={formCloze}
                onChange={e => setFormCloze(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">پاسخ جای‌خالی:</label>
              <input
                type="text"
                dir="ltr"
                value={formAns}
                onChange={e => setFormAns(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
          </div>

          {/* Verb Forms */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-1">
            <div>
              <label className="block font-bold mb-1">صرف زمان حال (۶ ضمیر با |):</label>
              <input
                type="text"
                dir="ltr"
                placeholder="gehe|gehst|geht|..."
                value={formConj}
                onChange={e => setFormConj(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Präteritum (er/sie/es):</label>
              <input
                type="text"
                dir="ltr"
                value={formPrat}
                onChange={e => setFormPrat(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Perfekt:</label>
              <input
                type="text"
                dir="ltr"
                placeholder="hat gemacht یا ist gegangen"
                value={formPerf}
                onChange={e => setFormPerf(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">پیشوند جداشدنی:</label>
              <input
                type="text"
                dir="ltr"
                placeholder="auf / an / ein..."
                value={formSep}
                onChange={e => setFormSep(e.target.value)}
                className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none"
              />
            </div>
          </div>

          {/(فعل|verb)/i.test(formPos) && (
           <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
             <div><label className="block font-bold mb-1">Imperativ du (تو):</label><input type="text" dir="ltr" value={formImperativDu} onChange={e => setFormImperativDu(e.target.value)} placeholder="z. B. mach! / fahr!" className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none" /></div>
             <div><label className="block font-bold mb-1">Imperativ ihr (شما، جمع غیررسمی):</label><input type="text" dir="ltr" value={formImperativIhr} onChange={e => setFormImperativIhr(e.target.value)} placeholder="z. B. macht! / fahrt!" className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none" /></div>
             <div><label className="block font-bold mb-1">Imperativ Sie (شما، رسمی):</label><input type="text" dir="ltr" value={formImperativSie} onChange={e => setFormImperativSie(e.target.value)} placeholder="z. B. machen Sie! / fahren Sie!" className="w-full bg-card dark:bg-sunken border border-line rounded-xl px-3 py-2 outline-none" /></div>
           </div>
         )}

         {/* Notes */}
          <div className="text-xs">
            <label className="block font-bold mb-1">یادداشت / یادیار / خانواده واژگانی و ساختار:</label>
            <textarea
              dir="rtl"
              rows={3}
              placeholder="خانواده واژگانی:...&#10;ساختار:...&#10;نکته:..."
              value={formNotes}
              onChange={e => setFormNotes(e.target.value)}
              className="w-full bg-card dark:bg-sunken border border-line rounded-xl p-3 outline-none leading-relaxed"
            />
          </div>

          {/* Form Submit & Cancel Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t">
            <button
              type="button"
              onClick={resetForm}
              className="bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl text-xs md:text-sm font-semibold transition"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="bg-primary-solid text-white px-6 py-2 rounded-xl text-xs md:text-sm font-bold shadow-sm hover:opacity-95 transition"
            >
              {isEditing ? 'ذخیره تغییرات' : 'افزودن واژه'}
            </button>
          </div>
        </div>
      )}


      {/*
        Fulfills User Request #2:
        "در قسمت واژگان ، جستجو توی یک خط مستقل بیاد
        و سه تا تنظیم جستجو کنار هم و تو یک خط زیر همون جستجو قرار بگیرن"
      */}
      {tab === 'list' && (
      <div className="relative space-y-2.5 bg-card border border-line rounded-2xl p-4 shadow-sm">
        {/* Line 1: Search input by itself — تیک «در مترادف‌ها هم جستجو شود؟» کنار جستجو (درخواست کاربر) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-2 w-full sm:flex-1">
          <GermanKeysField value={searchQuery} onChange={v => { setSearchQuery(v); setCollapsedInSearch(new Set()); }} className="flex-1">
          {ref => (
          <div className="relative min-w-0">
          <input
            ref={ref}
            type="text"
            dir="auto"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="🔍 جستجو: واژهٔ آلمانی، معنی فارسی/انگلیسی..."
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              setCollapsedInSearch(new Set());
            }}
            className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl pl-3.5 pr-10 py-2.5 text-base outline-none focus:border-primary"
          />
          {searchQuery && (
            <button
              type="button"
              data-no-ico
              onClick={() => { setSearchQuery(''); setCollapsedInSearch(new Set()); }}
              aria-label="پاک کردن"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted"
            >
              <X size={16} />
            </button>
          )}
          </div>
          )}
          </GermanKeysField>
          <button
            type="button"
            onClick={() => setQtOpen(true)}
            disabled={!searchQuery.trim() || !!exactInLibrary}
            title={exactInLibrary ? 'این واژه از قبل در واژگان شما هست' : 'ترجمهٔ فوری واژهٔ جستجوشده'}
            className="flex-shrink-0 whitespace-nowrap px-3 py-2.5 rounded-xl text-xs md:text-sm font-bold bg-primary-solid text-white disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ⚡ ترجمه سریع
          </button>
          </div>
          <label
            className="flex items-center gap-2 text-xs md:text-sm font-bold cursor-pointer whitespace-nowrap flex-shrink-0 select-none text-muted hover:text-slate-700 dark:hover:text-slate-300"
            title="اگر فعال باشد، مترادف‌های آلمانی/فارسی و خوشهٔ مترادف هر واژه هم در نتایج جستجو می‌آیند"
          >
            <input
              type="checkbox"
              checked={searchSyn}
              onChange={e => setSearchSyn(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>در مترادف‌ها هم جستجو شود؟</span>
          </label>
        </div>

        {(() => {
          const chips = [
            filterArt && { label: `آرتیکل: ${filterArt}`, clear: () => setFilterArt('') },
            filterStatus !== 'all' && { label: ({ new: 'جدید', due: 'سررسید مرور', learn: 'در حال یادگیری', hard: 'سخت' } as Record<string, string>)[filterStatus] || filterStatus, clear: () => setFilterStatus('all') },
            filterWStatus !== 'all' && { label: `تسلط: ${STATUS_SHORT[filterWStatus]}`, clear: () => setFilterWStatus('all') },
            filterLvl && { label: `سطح: ${filterLvl}`, clear: () => setFilterLvl('') }
          ].filter(Boolean) as { label: string; clear: () => void }[];
          return (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(o => !o)}
                className="min-h-[2.5rem] px-3.5 rounded-xl border border-line bg-card text-xs font-bold">
                فیلتر و مرتب‌سازی{chips.length ? ` (${chips.length.toLocaleString('fa-IR')})` : ''} {filtersOpen ? '▲' : '▼'}
              </button>
              {chips.map(c => (
                <button key={c.label} type="button" onClick={c.clear} aria-label={`حذف فیلتر ${c.label}`}
                  className="min-h-[2.5rem] px-3 rounded-full bg-primary-50 dark:bg-primary-950/60 text-primary text-xs font-bold">
                  {c.label} ✕
                </button>
              ))}
            </div>
          );
        })()}

        {filtersOpen && (
        <>
        {/* Line 2: 5 search filters — همیشه در یک خط زیر جستجو (درخواست کاربر)؛ در موبایل فشرده می‌شوند */}
        <div className="grid grid-cols-4 gap-1.5">
          {/* 1. Article Filter */}
          <select
            value={filterArt}
            onChange={e => setFilterArt(e.target.value)}
            className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-1 sm:px-2.5 py-2 text-2xs sm:text-xs outline-none"
          >
            <option value="">آرتیکل: همه</option>
            <option value="der">der</option>
            <option value="die">die</option>
            <option value="das">das</option>
          </select>

          {/* 2. Status Filter */}
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-1 sm:px-2.5 py-2 text-2xs sm:text-xs outline-none"
          >
            <option value="all">وضعیت: همه</option>
            <option value="new">جدید</option>
            <option value="due">سررسید مرور</option>
            <option value="learn">در حال یادگیری</option>
            <option value="hard">سخت 🩸</option>
          </select>

          {/* 2b. Wortschatz-Status Filter (فاز ۱: فعال/دریافتی/کاندید) */}
          <select
            value={filterWStatus}
            onChange={e => setFilterWStatus(e.target.value as 'all' | WordStatus)}
            className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-1 sm:px-2.5 py-2 text-2xs sm:text-xs outline-none"
            title="وضعیت واژگانی: فعال یعنی تولید در گفتار/نوشتن، دریافتی یعنی فقط فهم هنگام دیدن/شنیدن"
          >
            <option value="all">تسلط: همه</option>
            {WORD_STATUSES.map(s => (
              <option key={s} value={s}>تسلط: {STATUS_SHORT[s]}</option>
            ))}
          </select>

          {/* 3. Sort Order */}
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="w-full bg-slate-50 dark:bg-sunken border border-line rounded-xl px-1 sm:px-2.5 py-2 text-2xs sm:text-xs outline-none"
          >
            <option value="de">مرتب‌سازی: الفبا</option>
            <option value="lvl">سطح (A1 تا C2)</option>
            <option value="added">تاریخ افزودن</option>
            <option value="hard">سختی</option>
            <option value="due">مرور بعدی</option>
          </select>
        </div>

        {/* سطح: ۶ گزینهٔ کوچک + «همه» همیشه در یک خط */}
        <LevelChips value={filterLvl} onChange={setFilterLvl} grid label={false} />
        </>
        )}
      </div>

      )}

      {/* Category Management Modal: hidden until the pale-blue action button is pressed */}
      {tab === 'catmgr' && renderEmbedTab('🗂', `مدیریت دسته‌ها (${categories.length})`, 'cat_mgr', (
          <div className="bg-card border border-line rounded-2xl p-4 shadow-sm">

        {/*
          Fulfills User Request #23:
          "در قسمت مدیریت دسته ها ، جلوی هر دسته نوشته شده «تغییر نام / ادغام» ،
          این نوشته رو بردار همون ایکون مداد ک گذاشتی باشه کافیه .
          ایکون حذف هم که سطل اشغاله همون باشه خوبه .
          هر دو ایکون به سمت چپ ردیف خودشون فیکس بشن ."
        */}
        <div className="mt-3 flex items-center gap-2">
          <input value={catMgrNew} onChange={e => setCatMgrNew(e.target.value)} placeholder="نام دستهٔ جدید…"
            className="flex-1 min-w-0 bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2 text-sm outline-none focus:border-primary" />
          <button type="button" onClick={() => {
            const n = catMgrNew.trim(); if (!n) return;
            if (categories.some(([c]) => c.toLowerCase() === n.toLowerCase())) { onShowToast('این دسته از قبل وجود دارد.', true); return; }
            addExtraCat(n); setCatsVer(x => x + 1); setCatMgrNew(''); onShowToast(`دستهٔ «${n}» اضافه شد.`, false);
          }} className="bg-primary-solid text-white px-3 py-2 rounded-xl text-xs font-bold">➕ افزودن دسته</button>
        </div>
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 space-y-1">
          {categories.length === 0 ? (
            <p className="text-xs text-muted py-2">هنوز دسته‌ای ساخته نشده است.</p>
          ) : (
            categories.map(([catName, count]) => (
              <div
                key={catName}
                className="py-2 flex items-center justify-between gap-2 text-xs md:text-sm"
              >
                {renamingCat === catName ? (
                  /* ویرایش درون‌خطی نام دسته (Enter = ذخیره، Escape = انصراف) */
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <input
                      value={renameVal}
                      onChange={e => setRenameVal(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') commitRename(catName);
                        if (e.key === 'Escape') { e.stopPropagation(); setRenamingCat(null); }
                      }}
                      autoFocus
                      dir="rtl"
                      placeholder="نام جدید…"
                      className="flex-1 min-w-0 bg-slate-50 dark:bg-sunken border border-primary rounded-xl px-2.5 py-2 text-xs md:text-sm outline-none"
                    />
                    <button
                      onClick={() => commitRename(catName)}
                      title="ذخیره نام"
                      aria-label="ذخیره نام دسته"
                      className="w-9 h-9 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-600 flex items-center justify-center text-sm flex-shrink-0 transition"
                    >
                      ✓
                    </button>
                    <button
                      onClick={() => setRenamingCat(null)}
                      title="انصراف"
                      aria-label="انصراف از تغییر نام"
                      className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-sm flex-shrink-0 transition"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="font-medium text-slate-800 dark:text-slate-200 min-w-0 truncate">
                      📁 {catName} <span className="text-muted text-xs">({count} واژه)</span>
                    </span>

                    {/* Icons pinned to the left (end in RTL) */}
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => { setRenamingCat(catName); setRenameVal(catName); }}
                        title="تغییر نام / ادغام"
                        aria-label="تغییر نام دسته"
                        className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 flex items-center justify-center text-sm transition"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={() => setCatDeleteTarget(catName)}
                        title="حذف دسته"
                        aria-label="حذف دسته"
                        className="w-9 h-9 rounded-lg bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 flex items-center justify-center text-sm transition"
                      >
                        🗑
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))
          )}
        </div>

        {/* مودال تأیید حذف دسته — جایگزین confirm() مرورگر که در حالت webapp کار نمی‌کند */}
        {catDeleteTarget && (
          <ModalBackdrop
            className="bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClose={() => setCatDeleteTarget(null)}
          >
            <div role="alertdialog" aria-modal="true" className="w-full max-w-xs bg-card border border-line rounded-2xl p-5 shadow-lg space-y-3 text-center">
              <div className="text-3xl" aria-hidden="true">🗑</div>
              <div className="font-extrabold text-sm text-slate-900 dark:text-slate-100">حذف دستهٔ «{catDeleteTarget}»</div>
              <p className="text-xs text-muted leading-6">
                واژه‌های این دسته حذف نمی‌شوند و فقط بدون دسته خواهند شد.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const target = catDeleteTarget || '';
                    setCatDeleteTarget(null);
                    setRenamingCat(null);
                    removeExtraCat(target); setCatsVer(x => x + 1); onDeleteCategory(target);
                    onShowToast(`دستهٔ «${target}» حذف شد؛ واژه‌ها بدون دسته شدند.`, false);
                  }}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-2.5 rounded-xl text-xs font-bold transition"
                >
                  حذف کن
                </button>
                <button
                  type="button"
                  onClick={() => setCatDeleteTarget(null)}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-3 py-2.5 rounded-xl text-xs font-bold transition"
                >
                  انصراف
                </button>
              </div>
            </div>
          </ModalBackdrop>
        )}

        {/* مودال تأیید ادغام دسته‌ها — وقتی نام جدید با دستهٔ موجود یکی است */}
        {catMergePending && (
          <ModalBackdrop
            className="bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
            onClose={() => setCatMergePending(null)}
          >
            <div role="alertdialog" aria-modal="true" className="w-full max-w-xs bg-card border border-line rounded-2xl p-5 shadow-lg space-y-3 text-center">
              <div className="text-3xl" aria-hidden="true">🔀</div>
              <div className="font-extrabold text-sm text-slate-900 dark:text-slate-100">ادغام دستهٔ «{catMergePending.from}» با «{catMergePending.to}»</div>
              <p className="text-xs text-muted leading-6">
                دسته‌ای با این نام از قبل وجود دارد. همهٔ واژه‌ها به «{catMergePending.to}» منتقل می‌شوند و دستهٔ «{catMergePending.from}» حذف می‌شود.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const m = catMergePending;
                    setCatMergePending(null);
                    renameExtraCat(m.from, m.to); setCatsVer(x => x + 1); onRenameCategory(m.from, m.to);
                    onShowToast(`دستهٔ «${m.from}» با «${m.to}» ادغام شد.`, false);
                  }}
                  className="bg-primary-solid hover:bg-primary-strong text-white px-3 py-2.5 rounded-xl text-xs font-bold transition"
                >
                  ادغام کن
                </button>
                <button
                  type="button"
                  onClick={() => setCatMergePending(null)}
                  className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 px-3 py-2.5 rounded-xl text-xs font-bold transition"
                >
                  انصراف
                </button>
              </div>
            </div>
          </ModalBackdrop>
        )}
          </div>
        ))}

      {tab === 'list' && (<>
      {/*
        Fulfills User Request #27 and Part F duplicate button
      */}
      <label className="!mt-2 flex items-center gap-2.5 text-sm font-bold cursor-pointer bg-card border border-line rounded-xl px-3 py-2.5">
        <input type="checkbox" checked={flatView} onChange={e => setFlatView(e.target.checked)} className="w-5 h-5 accent-primary" />
        <span>📃 مشاهده کل واژگان بدون دسته‌بندی</span>
      </label>

      {/* Words List Grouped by Category */}
      <div className="space-y-3">
        {(showFlat ? filteredWords.length === 0 : categoryNames.length === 0) ? (
          <div className="text-center py-12 text-muted bg-card border rounded-2xl">
            واژه‌ای با این شرایط یافت نشد.
          </div>
        ) : (
          (showFlat ? ['__flat'] : categoryNames).map(cat => {
            const catWords = showFlat ? filteredWords : (wordsByCategory.get(cat) || []);
            // Fulfills Requirement 14: when search is active, categories with matches are auto-expanded
            const isOpen = showFlat ? true : openCat === cat;
            return (
              <div
                key={cat}
                className="bg-card border border-line rounded-2xl overflow-hidden shadow-sm"
              >
                {/* Category Header */}
                <div className={`${showFlat ? 'hidden ' : ''}w-full px-4 py-3 flex items-center justify-between text-right font-bold text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 transition`}>
                  <button
                    type="button"
                    onClick={() => {
                      if (searchQuery.trim()) {
                        setCollapsedInSearch(prev => {
                          const next = new Set(prev);
                          if (next.has(cat)) next.delete(cat);
                          else next.add(cat);
                          return next;
                        });
                      } else {
                        setOpenCat(openCat === cat ? null : cat);
                      }
                    }}
                    className="flex-1 flex items-center justify-between gap-2 text-right min-w-0"
                  >
                    <span className="min-w-0 truncate">📁 {cat}</span>
                    {/* درخواست کاربر: تعداد واژه و فلش سمت چپ، کنار آیکون چاپ؛ آیکون چاپ ته سمت چپ */}
                    <span className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs text-muted font-normal">({catWords.length} واژه)</span>
                      <span className="text-xs text-muted">{isOpen ? '▲' : '▼'}</span>
                    </span>
                  </button>
                  {/* درخواست کاربر: آیکون چاپ برای هر دسته — برگهٔ A4 با واژه/حالت/ترجمه و پاسخنامهٔ مستقل */}
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); setPrintAsk({ cat, words: catWords }); }}
                    disabled={!catWords.length}
                    title="برگهٔ A4 واژه‌های این دسته"
                    aria-label="برگهٔ A4 واژه‌های این دسته"
                    className="w-8 h-8 rounded-lg text-muted hover:text-primary flex items-center justify-center flex-shrink-0 active:scale-[.97] transition disabled:opacity-40 mr-1"
                  >
                    <Printer size={15} />
                  </button>
                </div>

                {/*
                  Fulfills User Request #4:
                  "در قسمت واژگان ، وقتی هر دسته رو باز میکنی ، پیش نمایش لغات زیر دسته خیلی بزرگه برای هر واژه .
                  اصلاح کن : خطیتر و جمع و جورترش کن (تنظیمات قبلیش حذف نشه یعنی «دکمه تلفظ داشته باشه،
                  ترجمه مخفی باشه و با زدن روی چشم دیده بشه» )"
                */}
                {isOpen && (
                  <div className="p-3 divide-y divide-slate-100 dark:divide-slate-800 space-y-1">
                    {catWords.map(w => {
                      // در زمان جستجو ترجمه همیشه دیده می‌شود و چشم مخفی است؛ با خالی‌شدن جستجو دوباره وضعیت قبلی (visFa) و آیکون چشم برمی‌گردد
                      const isShowFa = searchActive || !!visFa[w.id];
                      return (
                        <div
                          key={w.id}
                          onClick={() => onSelectWord(w)}
                          className="py-2.5 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition flex items-center justify-between gap-3 text-xs md:text-sm"
                        >
                          {/* ردیف واژه: روی موبایل به‌صورت ستونی چیده می‌شود تا ترجمه زیر واژه بیاید (درخواست کاربر)؛ روی دسکتاپ همان ردیف افقی قبلی */}
                          <div className="flex flex-col gap-1 min-w-0 flex-1">
                            <div className="flex items-center gap-1 min-w-0 flex-wrap">
                              <div className="flex items-center gap-1" dir="ltr">
                                <VipStar word={w} compact />
                                {w.art && (
                                  <span className={`px-1.5 py-0.5 rounded-lg font-bold text-xs ${
                                    w.art === 'der' ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' :
                                    isPluralWord(w) ? 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300' :
 w.art === 'die' ? 'bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300' :
                                    'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  }`}>
                                    {w.art}
                                  </span>
                                )}
                                {(() => {
                                  const vp = headVPFor(w);
                                  return vp ? (
                                    <VerbPhrase vp={vp} className="text-lg md:text-xl text-slate-900 dark:text-slate-100" />
                                  ) : (
                                    <span className="font-bold text-lg md:text-xl text-slate-900 dark:text-slate-100 font-sans">
                                      {w.de}
                                    </span>
                                  );
                                })()}
                              </div>

                              {/* بازگردانی قابلیت چشم (این قابلیت در فاز ۴ حذف شده بود): درخواست کاربر: ترجمه به‌جای ردیفِ کنار واژه، زیر واژه نمایش داده شود */}
                              {!searchActive && (<button
                                type="button"
                                onClick={e => toggleFaVisibility(w.id, e)}
                                className={`list-ico w-6 h-6 flex items-center justify-center flex-shrink-0 transition ${isShowFa ? 'text-amber-600' : 'text-slate-500 dark:text-slate-300'}`}
                                title={isShowFa ? 'پنهان‌کردن ترجمه' : 'نمایش ترجمه (همان‌جا، بدون باز کردن پروفایل)'}
                                aria-label={isShowFa ? 'پنهان‌کردن ترجمه' : 'نمایش ترجمه'}
                              >
                                {isShowFa ? <EyeOff size={14} /> : <Eye size={14} />}
                              </button>)}
                              {(() => {
                                const famId = familyIds.get(w);
                                return (
                                  <button
                                    type="button"
                                    onClick={e => {
                                      if (famId) { openTreeFromList(famId, e); return; }
                                      e.stopPropagation();
                                      window.dispatchEvent(new CustomEvent('wb-pick-family', { detail: w }));
                                    }}
                                    className={`list-ico w-6 h-6 flex items-center justify-center flex-shrink-0 transition ${famId ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500 opacity-40'}`}
                                    title={famId ? 'درخت خانوادهٔ واژگان' : 'درخت ندارد — انتخاب خانواده'}
                                    aria-label={famId ? 'درخت خانوادهٔ واژگان' : 'درخت ندارد — انتخاب خانواده'}
                                  >
                                    <Network size={14} />
                                  </button>
                                );
                              })()}
                            </div>
                            {/* ترجمهٔ فارسی: بلوک جداگانه زیر واژه (درخواست کاربر) — روی موبایل جا می‌شود */}
                            {isShowFa && (
                              <div dir="rtl" className="font-semibold text-primary dark:text-primary-300 text-xs md:text-sm w-full pr-1">
                                {w.fa}
                              </div>
                            )}
                          </div>

                          {/* Quick indicators */}
                          <div className="flex items-center gap-1.5 text-2xs text-muted flex-shrink-0">
                            {searchActive && (
                              <span className="max-w-[7rem] truncate px-1.5 py-0.5 rounded-lg text-2xs font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" title={w.cat || 'بدون دسته'}>
                                {w.cat || 'بدون دسته'}
                              </span>
                            )}
                            {w.lvl && (
                              <span className={`px-1.5 py-0.5 rounded-lg text-2xs font-bold ${LVL_COLORS[String(w.lvl).trim().toUpperCase()] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}`}>
                                {w.lvl}
                              </span>
                            )}
                            {w.needsFull && (
                              <span className="bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 rounded-lg text-2xs font-bold" title="پروفایل سبک است — در پروفایل، 💎 تکمیل کامل بزن">⚡</span>
                            )}
                            {isLeech(w, leechN) && <span>🩸</span>}
                            {w.img && <span>🖼</span>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
      {searchActive && (
        <DictSuggestions
          query={searchQuery}
          words={words}
          onPick={h => setQuickAdd({ de: h.de, art: h.art, meaning: h.fa })}
        />
      )}
      </>)}

      {/* The former popups are shown inline inside their own tab — همه با یک قاب و یک آیکون خروج یکسان */}
      {tab === 'group' && renderGroupImport && renderEmbedTab('📦', 'افزودن گروهی', 'group_import', renderGroupImport(() => setTab('list')))}
      {tab === 'compare' && renderEmbedTab('⚖️', 'مقایسه لغت‌ها', 'compare', (
        <WordCompareModal
          open
          embedded
          onClose={() => setTab('list')}
          words={words}
          onSaveWord={onSaveWord}
          onSelectWord={onSelectWord}
          onShowToast={onShowToast}
        />
      ))}
      {tab === 'manage' && renderManager && renderEmbedTab('🗂', 'مدیریت گروهی', 'manager', renderManager(() => setTab('list')))}
      {tab === 'quality' && renderQuality && renderEmbedTab('✅', 'کنترل کیفیت', 'quality', renderQuality(() => setTab('list')))}
      {tab === 'dups' && renderDuplicates && renderEmbedTab('🔍', 'بررسی تکراری‌ها و مشابه', 'duplicates', renderDuplicates(() => setTab('list')))}
      {tab === 'cover' && renderEmbedTab('🎯', 'پوشش واژگان', 'vocab_cover', (
        <React.Suspense fallback={<div className="bg-card border border-line rounded-2xl p-4 text-center text-xs">در حال بارگذاری فهرست مرجع…</div>}>
          <VocabCoverage words={words} onAddWords={onAddWords} />
        </React.Suspense>
      ))}
      {/* تب «صرف فعل»: دقیقاً همان جستجوی صرف فعل تمرینات (جستجوی مصدر/Präteritum/Perfekt/معنی + جدول صرف + تکمیل) */}
      {tab === 'conj' && renderEmbedTab('🔤', 'صرف فعل', 'conj_search', (
        <ConjSearch
          words={words}
          onSaveWord={onSaveWord}
          onCompleteWord={onCompleteWord}
          onViewWord={onSelectWord}
          onShowToast={onShowToast}
        />
      ))}
      {/* درخواست کاربر ۳: تب خانواده واژگان */}
      {tab === 'families' && renderEmbedTab('🌐', 'خانواده واژگان', 'families', (
        <WordFamiliesView
          words={words}
          openFamilyId={openFamilyId}
          onOpenFamilyChange={handleOpenFamilyChange}
          onSelectWord={onSelectWord}
          onAddWord={(de, art, fa, pos) => {
            // درخواست کاربر ۲: باز کردن فرم افزودن واژه با de و art از پیش پر شده
            // درخواست کاربر این دور: قبل از بستن کارت خانواده، آن را به‌عنوان مقصد بازگشت ذخیره کن
            // تا بعد از ذخیرهٔ واژه و بستن پروفایل، دقیقاً همین کارت خانواده دوباره باز شود.
            if (openFamilyId) familyEditReturnRef.current = openFamilyId;
            familyAddFormRef.current = true;
            // مهم: ترتیب این فراخوانی‌ها اهمیت دارد.
            // ۱) خانواده را ببند (تا روی فرم تمرکز شود)
            // ۲) حالت ویرایش را صفر کن (با useEffect مرتبط تداخل نکند)
            // ۳) فرم را ریست کن (همهٔ فیلدها خالی شوند)
            // ۴) مقادیر جدید را تنظیم کن
            // ۵) تب add باز شود
            setOpenFamilyId(null);
            onSetEditingWordId(null);
            resetForm();
            setFormDe(de);
            setFormArt(art || '');
            setFormFa(fa || '');
            setFormPos(pos || 'اسم');
            setTab('add');
          }}
        />
      ))}
      {aiChoicePrompt && (
        <ModalBackdrop className="flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="ai-choice-title">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-card p-5 shadow-lg space-y-4">
            <h3 id="ai-choice-title" className="text-base font-extrabold text-slate-900 dark:text-white">{aiChoicePrompt.title}</h3>
            <p className="text-sm leading-7 text-slate-700 dark:text-slate-200">{aiChoicePrompt.message}</p>
            <div className="space-y-2">
              {aiChoicePrompt.options.map((option, index) => (
                <button key={`${option.target}-${index}`} type="button" onClick={() => { setAiChoicePrompt(null); setFormDe(option.target); void handleAiAutoFill({ target: option.target, instruction: option.instruction }); }} className="w-full rounded-xl border border-primary-200 dark:border-primary-800 bg-primary-50 dark:bg-primary-950/40 hover:bg-primary-100 dark:hover:bg-primary-900/50 px-4 py-3 text-right text-sm font-bold transition">
                  {option.label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setAiChoicePrompt(null)} className="w-full rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2 text-sm font-semibold">انصراف</button>
          </div>
        </ModalBackdrop>
      )}

      {/* چاپ دستهٔ واژگان: پنجرهٔ انتخاب محتوا (مثال / مترادف / متضاد) ← پیش‌نمایش A4 با چیدمان خودکار و shrink-to-fit؛ بدون پاسخنامه */}
      {printAsk && (() => {
        const cnt = {
          ex: printAsk.words.filter(w => (w.ex || '').trim() || (w.ex2 || '').trim()).length,
          syn: printAsk.words.filter(w => listOf(w.syn).length > 0).length,
          ant: printAsk.words.filter(w => listOf(w.ant).length > 0).length
        };
        const rows: { k: keyof PrintOpts; label: string; icon: string }[] = [
          { k: 'ex', label: 'مثال', icon: '💬' },
          { k: 'syn', label: 'مترادف', icon: '🟰' },
          { k: 'ant', label: 'متضاد', icon: '↔️' }
        ];
        const go = () => {
          try { localStorage.setItem('wb_print_opts', JSON.stringify(printOpts)); } catch { /* ignore */ }
          const o: PrintOpts = { ex: printOpts.ex && cnt.ex > 0, syn: printOpts.syn && cnt.syn > 0, ant: printOpts.ant && cnt.ant > 0 };
          setPrintCat({ ...printAsk, opts: o });
          setPrintAsk(null);
        };
        return (
          <ModalBackdrop
            className="bg-black/60 flex items-center justify-center p-4"
            role="presentation"
            onClose={() => setPrintAsk(null)}
          >
            <section role="dialog" aria-modal="true" dir="rtl" className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-card p-5 shadow-lg text-right">
              <h2 className="text-base font-extrabold mb-1">چاپ دستهٔ «{printAsk.cat}»</h2>
              <p className="text-sm leading-7 text-slate-700 dark:text-slate-200">{toFa(printAsk.words.length)} واژه — کنار هر واژه و ترجمه، چه چیزهایی چاپ شود؟</p>
              <div className="mt-3 space-y-1.5">
                {rows.map(r => (
                  <label key={r.k} className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${cnt[r.k] === 0 ? 'opacity-45 border-slate-200 dark:border-slate-700' : 'cursor-pointer border-slate-200 dark:border-slate-700 hover:border-primary'}`}>
                    <input type="checkbox" disabled={cnt[r.k] === 0} checked={printOpts[r.k] && cnt[r.k] > 0} onChange={e => setPrintOpts(p => ({ ...p, [r.k]: e.target.checked }))} className="w-4 h-4" />
                    <span className="font-bold">{r.icon} {r.label}</span>
                    <span className="mr-auto text-2xs text-slate-500 dark:text-slate-400">{cnt[r.k] === 0 ? 'در این دسته ندارد' : `${toFa(cnt[r.k])} واژه دارند`}</span>
                  </label>
                ))}
              </div>
              <p className="text-2xs leading-5 text-slate-500 dark:text-slate-400 mt-2">بدون تیک: فقط واژه + ترجمه، فشرده و دوستونه. چیدمان (تک‌ستونه یا دوستونه) و اندازهٔ فونت خودکار طوری انتخاب می‌شود که با کمترین برگه و خواناترین متن جا شود.</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button type="button" onClick={go} className="rounded-xl px-4 py-2.5 text-sm font-bold bg-primary-solid hover:bg-primary-strong text-white">چاپ</button>
                <button type="button" onClick={() => setPrintAsk(null)} className="rounded-xl px-4 py-2.5 text-sm font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700">انصراف</button>
              </div>
            </section>
          </ModalBackdrop>
        );
      })()}

      {printCat && (
        <PrintPreview
          open
          onClose={() => setPrintCat(null)}
          title={<span>Wortschatz — {printCat.cat}</span>}
          docTitle={`Wortschatz — ${printCat.cat}`}
          meta={<>{toFa(printCat.words.length)} واژه • {printCat.cat} • {[printCat.opts.ex && 'مثال', printCat.opts.syn && 'مترادف', printCat.opts.ant && 'متضاد'].filter(Boolean).join(' + ') || 'فقط واژه و ترجمه'}</>}
          hint="برگهٔ A4 — چیدمان خودکار (تک‌ستونه یا دوستونه، هر کدام بهتر جا شود)؛ اگر جا نشود فونت خودکار کوچک می‌شود"
          questions={
            <FitPrintList
              columns="auto"
              prefer={printCat.opts.ex ? 1 : 2}
              minScale={0.7}
              deps={`${printCat.cat}|${printCat.words.length}|${printCat.opts.ex}|${printCat.opts.syn}|${printCat.opts.ant}`}
              items={printCat.words.map((w, i) => renderPrintItem(w, i, printCat.opts))}
            />
          }
        />
      )}
    </div>
  );
};
