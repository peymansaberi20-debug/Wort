/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * WordFamiliesView.tsx — تب خانواده واژگان (پنجره ثابت و درون‌صفحه‌ای بدون حذف قابلیت‌ها)
 *
 * افزوده (دور ۵): دکمهٔ «🤖 افزودن اعضای نبوده با هوش مصنوعی» در کارت هر خانواده.
 * واژه‌های ghost (نارنجی) را دسته‌ای با همان پرامپت کامل برنامه تکمیل می‌کند و به واژگان می‌افزاید؛
 * بعد از افزودن، همین کارت خانواده باز می‌ماند و اعضا از نارنجی به واقعی تبدیل می‌شوند.
 *
 * افزوده (دور ۶): فیلتر سطح (A1–C2)، فیلتر چندتایی دسته (با انتخاب همه / عدم انتخاب همه)،
 * مرتب‌سازی، و چاپ جدولی افقی با پیش‌نمایش (کامپوننت WordFamiliesPrint). بقیهٔ قابلیت‌ها دست‌نخورده‌اند.
 *
 * افزوده (دور ۷): دکمهٔ چاپِ تک‌خانواده در هدر کارت درخت؛ اصلاح اسکرول (درخت زیر تب‌های بالا می‌رود).
 *
 * افزوده (دور ۸): انتخاب حالت تکمیل با هوش مصنوعی — «نیمه» (mid) یا «کامل» (full).
 *
 * افزوده (دور ۹): «ساخت خانواده» (ویکی‌واژه ← هوش مصنوعی) وقتی جست‌وجو نتیجه ندارد؛
 * آیکون چاپ لیست (بدون نوشته) کنار آیکون راهنما؛ دکمهٔ «پاک‌کردن فیلتر» و دکمهٔ چاپِ متنی حذف شد.
 */
import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { CategoryMultiSelect } from './CategoryMultiSelect';
import { createPortal } from 'react-dom';
import { IconBtn } from './IconBtn';
import { Word } from '../types';
import { buildWordFamilies, familyHideKey, WordFamily, FamilyMember } from '../utils/wordFamily';
import { processBatchWordsWithGemini } from '../utils/ai';
import { getActiveProvider, hasApiKey } from '../utils/aiProvider';
import { isDuplicateEntry } from '../utils/duplicates';
import { FamilyPrintOverlay } from './WordFamiliesPrint';
import { QuickTranslatePopup } from './QuickTranslatePopup';
import { FamilyPicker, AddToFamilyPicker, pinToFamily } from './FamilyPicker';
import { showToast } from '../utils/feedback';
import { LevelChips } from './LevelChips';
import { SortSelect } from './SortSelect';
import { SearchInput } from './SearchInput';
import { matches } from '../utils/text';
import { draftFamily, draftToWords, FamilyDraft, FamKind } from '../utils/familyBuilder';

import { ModalBackdrop } from './ModalBackdrop';
interface Props {
  words: Word[];
  onSelectWord: (w: Word) => void;
  onAddWord?: (de: string, art?: string, fa?: string, pos?: string) => void;
  openFamilyId?: string | null;
  onOpenFamilyChange?: (id: string | null) => void;
}

/* ───────────── فیلتر / مرتب‌سازی ───────────── */
const LEVEL_ORDER = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const NONE = '__none__';
type SortKey = 'count' | 'lvl-asc' | 'lvl-desc' | 'alpha' | 'cat';

const levelRank = (l: string): number => {
  const i = LEVEL_ORDER.indexOf((l || '').toUpperCase());
  return i < 0 ? 99 : i;
};

/** دستهٔ خانواده: دستهٔ سرِ واقعی، وگرنه اولین دستهٔ ناتهیِ یکی از اعضای واقعی */
const familyCat = (f: WordFamily): string => {
  const h = f.members.find(m => m.role === 'head' && !m.isGhost);
  const c = (h?.word.cat || '').trim();
  if (c) return c;
  for (const m of f.members) {
    if (m.isGhost) continue;
    const x = (m.word.cat || '').trim();
    if (x) return x;
  }
  return '';
};

const SELECT_CLS =
  'w-full min-w-0 h-11 px-1.5 rounded-xl border border-line bg-card dark:bg-sunken text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary';

const PrinterIcon: React.FC = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="6 9 6 2 18 2 18 9" />
    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
    <rect x="6" y="14" width="12" height="8" />
  </svg>
);

export const WordFamiliesView: React.FC<Props> = ({ words, onSelectWord, onAddWord, openFamilyId, onOpenFamilyChange, }) => {
  const [query, setQuery] = useState('');
  const [internalFamilyId, setInternalFamilyId] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState('');
  const [catSel, setCatSel] = useState<Set<string>>(() => new Set()); // خالی = همهٔ دسته‌ها
  const [sortKey, setSortKey] = useState<SortKey>('count');
  const [printMode, setPrintMode] = useState(false);
  /* ── «ساخت خانواده» وقتی جست‌وجو نتیجه ندارد ── */
  const [buildBusy, setBuildBusy] = useState(false);
  const [buildDraft, setBuildDraft] = useState<FamilyDraft | null>(null);
  const [buildErr, setBuildErr] = useState('');
  const runBuild = async () => {
    setBuildBusy(true); setBuildErr(''); setBuildDraft(null);
    try {
      const d = await draftFamily(query);
      if (d.notFoundAnywhere) setBuildErr('این واژه در ویکی‌واژه و هوش مصنوعی پیدا نشد. املایش را بررسی کن.');
      else setBuildDraft(d);
    } catch (e: any) {
      setBuildErr(e?.message || 'ساخت خانواده انجام نشد (ویکی‌واژه در دسترس نبود و هوش مصنوعی هم جواب نداد).');
    } finally { setBuildBusy(false); }
  };
  const saveBuild = () => {
    if (!buildDraft) return;
    const ws = draftToWords(buildDraft, words);
    if (ws.length === 0) { showToast('همهٔ واژه‌های این خانواده از قبل در واژگان هست.'); setBuildDraft(null); return; }
    window.dispatchEvent(new CustomEvent('wb-add-words', { detail: ws }));
    showToast(`خانوادهٔ «${buildDraft.input}» ساخته شد (${ws.length} واژه).`);
    setBuildDraft(null);
  };
  const families = useMemo(() => buildWordFamilies(words), [words]);

  const isControlled = typeof onOpenFamilyChange === 'function';
  const selectedFamilyId = isControlled ? (openFamilyId ?? null) : internalFamilyId;
  const setSelectedFamilyId = (id: string | null) => {
    if (isControlled) onOpenFamilyChange?.(id);
    else setInternalFamilyId(id);
  };
  const selectedFamily = useMemo(
    () => (selectedFamilyId ? families.find(f => f.id === selectedFamilyId) || null : null),
    [families, selectedFamilyId]
  );

  const catOf = useMemo(() => {
    const m = new Map<string, string>();
    families.forEach(f => m.set(f.id, familyCat(f)));
    return m;
  }, [families]);

  const catOptions = useMemo(() => {
    const set = new Set<string>();
    let hasNone = false;
    catOf.forEach(c => { if (c) set.add(c); else hasNone = true; });
    return { list: Array.from(set).sort((a, b) => a.localeCompare(b, 'de')), hasNone };
  }, [catOf]);

  const allCatValues = useMemo(
    () => [...catOptions.list, ...(catOptions.hasNone ? [NONE] : [])],
    [catOptions]
  );
  // فیلتر دسته فقط وقتی فعال است که حداقل یکی تیک خورده باشد (خالی = همه)
  const catActive = catSel.size > 0;
  const catCountOptions = useMemo(() => {
    const cnt = new Map<string, number>();
    catOf.forEach(c => cnt.set(c || NONE, (cnt.get(c || NONE) || 0) + 1));
    return allCatValues.map(v => ({ value: v, label: v === NONE ? 'بدون دسته' : v, count: cnt.get(v) || 0 }));
  }, [catOf, allCatValues]);

  const sortFamilies = useCallback((list: WordFamily[]): WordFamily[] => {
    if (sortKey === 'count') return list; // ترتیب پیش‌فرض buildWordFamilies: بیشترین عضو، بعد الفبا
    const arr = [...list];
    const byHead = (a: WordFamily, b: WordFamily) => a.head.localeCompare(b.head, 'de');
    const lvlKey = (f: WordFamily, dir: 'asc' | 'desc') => {
      const r = levelRank(f.level);
      return r === 99 ? 99 : dir === 'asc' ? r : 5 - r;
    };
    if (sortKey === 'lvl-asc' || sortKey === 'lvl-desc') {
      const dir = sortKey === 'lvl-asc' ? 'asc' : 'desc';
      arr.sort((a, b) => lvlKey(a, dir) - lvlKey(b, dir) || b.count - a.count || byHead(a, b));
    } else if (sortKey === 'alpha') {
      arr.sort(byHead);
    } else if (sortKey === 'cat') {
      arr.sort((a, b) => {
        const ca = catOf.get(a.id) || '';
        const cb = catOf.get(b.id) || '';
        if (!ca !== !cb) return ca ? -1 : 1; // بدون دسته آخر
        return ca.localeCompare(cb, 'de') || levelRank(a.level) - levelRank(b.level) || byHead(a, b);
      });
    }
    return arr;
  }, [sortKey, catOf]);

  const queryFiltered = useMemo(() => {
    if (!query.trim()) return families;
    return families.filter(f => matches(query, f.head, f.headFa, ...f.members.map(x => x.word.de)));
  }, [families, query]);

  const filtered = useMemo(() => {
    const list = queryFiltered.filter(f => {
      if (levelFilter) {
        if (levelFilter === NONE) { if (f.level) return false; }
        else if ((f.level || '').toUpperCase() !== levelFilter) return false;
      }
      if (catActive) {
        const c = catOf.get(f.id) || '';
        if (!catSel.has(c || NONE)) return false;
      }
      return true;
    });
    return sortFamilies(list);
  }, [queryFiltered, levelFilter, catActive, catSel, catOf, sortFamilies]);


  const printSubtitle = (() => {
    const parts: string[] = [];
    if (levelFilter) parts.push(levelFilter === NONE ? 'بدون سطح' : levelFilter);
    if (catActive) parts.push([...catSel].map(c => (c === NONE ? 'بدون دسته' : c)).join('، '));
    if (query.trim()) parts.push(`«${query.trim()}»`);
    return parts.join(' · ');
  })();
  const closePrint = useCallback(() => setPrintMode(false), []);

  // جای آیکون‌ها در سربرگ تب (کنار راهنما)
  const [toolSlot, setToolSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setToolSlot(document.getElementById('wb-embed-tools')); }, [selectedFamilyId]);

  return (
    <div className="space-y-4 text-right">
      {/* آیکون چاپ لیست (فقط آیکون، بدون نوشته) کنار آیکون راهنما */}
      {!selectedFamily && toolSlot && filtered.length > 0 && createPortal(
        <IconBtn onClick={() => setPrintMode(true)} title={`چاپ (${filtered.length})`}><PrinterIcon /></IconBtn>,
        toolSlot
      )}
      {/* جست‌وجو */}
      <SearchInput value={query} onChange={setQuery} placeholder="جست‌وجو در خانواده‌ها (سر یا اعضا)…" />

      {/* فیلتر سطح/دسته + مرتب‌سازی (فقط در نمای لیست) */}
      {!selectedFamily && (
        <div className="space-y-2">
          <LevelChips value={levelFilter} onChange={setLevelFilter} levels={LEVEL_ORDER} grid />
          <div className="grid grid-cols-2 gap-2">
            <CategoryMultiSelect
              unit="خانواده"
              total={families.length}
              options={catCountOptions}
              selected={catSel}
              onChange={setCatSel}
            />
            <SortSelect value={sortKey} onChange={setSortKey} className="h-11"
              options={['count', 'lvl-asc', 'lvl-desc', 'alpha', 'cat']} />
          </div>
        </div>
      )}

      {/* اگر خانواده‌ای انتخاب شده باشد، پنجره ثابت درخت خانواده بالاتر از لیست یا جایگزین لیست نمایش داده می‌شود */}
      {selectedFamily ? (
        <FamilyTreeFixedPanel
          family={selectedFamily}
          allWords={words}
          onClose={() => setSelectedFamilyId(null)}
          onSelectWord={onSelectWord}
          onAddWord={onAddWord}
          selectedFamilyId={selectedFamilyId}
        />
      ) : (
        /* لیست سرشاخه‌ها */
        filtered.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-50 dark:bg-sunken text-center text-base text-muted">
            {families.length === 0
              ? 'هنوز خانواده‌ای ثبت نشده. در پروفایل هر واژه، در فیلد «یادداشت» خطی به شکل «خانواده واژگانی: اسم: ... | فعل مرتبط: ... | صفت: ...» اضافه کن تا اینجا نمایش داده شود.'
              : 'خانواده‌ای با این جست‌وجو/فیلتر پیدا نشد.'}
            {query.trim() && (
              <div className="mt-3 space-y-2">
                <button type="button" onClick={runBuild} disabled={buildBusy}
                  className="h-11 px-4 rounded-xl bg-primary-solid text-white text-sm font-bold disabled:opacity-50">
                  {buildBusy ? 'در حال ساخت…' : `🧩 ساخت خانواده برای «${query.trim()}»`}
                </button>
                {buildErr && <p className="text-sm text-red-500">{buildErr}</p>}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-card border border-line rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map(f => (
              <button
                key={f.id}
                onClick={() => setSelectedFamilyId(f.id)}
                className="w-full px-3 py-3 flex items-center justify-between gap-2 hover:bg-primary-50 dark:hover:bg-primary-950/30 transition text-right"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="min-w-0">
                    <b className="text-base text-slate-900 dark:text-slate-100 block truncate" dir="ltr">{f.head}</b>
                    {f.headFa && <span className="text-sm text-muted truncate block">{f.headFa}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {!f.headExists && (
                    <span className="text-2xs font-bold px-1.5 py-0.5 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300" title="سرشاخه در واژگان نیست">⚠️</span>
                  )}
                  {catOf.get(f.id) && (
                    <span className="text-2xs font-bold px-1.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 max-w-[90px] truncate">{catOf.get(f.id)}</span>
                  )}
                  {f.level && <span className="text-2xs font-bold px-1.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">{f.level}</span>}
                  <span className="text-2xs font-bold px-1.5 py-0.5 rounded-lg bg-primary/10 text-primary">{f.count} عضو</span>
                  <span className="text-slate-400 text-sm">‹</span>
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {/* پیش‌نمایش «ساخت خانواده»: قبل از ذخیره، منبع هر عضو دیده می‌شود */}
      {buildDraft && (
        <ModalBackdrop onClose={() => setBuildDraft(null)}>
          <div className="bg-card border border-line rounded-2xl p-4 w-full max-w-md space-y-3 text-right" dir="rtl">
            <b className="text-base block">خانوادهٔ «{buildDraft.input}»</b>
            {!buildDraft.wiktAvailable && (
              <p className="text-2xs text-amber-600">ویکی‌واژه در دسترس نبود؛ همه چیز با هوش مصنوعی ساخته شد.</p>
            )}
            <div className="divide-y divide-line">
              {(['noun', 'verb', 'adj'] as FamKind[]).map(k => {
                const m = buildDraft.members[k];
                const label = k === 'noun' ? 'اسم' : k === 'verb' ? 'فعل' : 'صفت';
                return (
                  <div key={k} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-2xs text-muted w-10">{label}</span>
                    <b dir="ltr" className="flex-1 text-left">{m ? `${m.art ? m.art + ' ' : ''}${m.de}` : '—'}</b>
                    {m && (
                      <span title={m.source === 'ai' ? 'ساخته‌شده با هوش مصنوعی — بازبینی شود' : 'de.wiktionary / ورودی'}
                        className={`text-2xs font-bold px-1.5 py-0.5 rounded-lg ${m.source === 'ai' ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {m.source === 'ai' ? '🤖 AI' : '🌐 wiki'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-2xs text-muted">واژه‌های بدون ترجمهٔ فارسی با «تکمیل» پر می‌شوند.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={saveBuild} className="h-11 rounded-xl bg-primary-solid text-white text-sm font-bold">ذخیره</button>
              <button type="button" onClick={() => setBuildDraft(null)} className="h-11 rounded-xl border border-line text-sm font-bold">لغو</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* پیش‌نمایش چاپ */}
      {printMode && (
        <FamilyPrintOverlay families={filtered} subtitle={printSubtitle} onClose={closePrint} />
      )}
    </div>
  );
};

/* ───────────── پنل ثابت (غیر پاپ‌آپ) درخت خانواده ───────────── */
const FamilyTreeFixedPanel: React.FC<{
  family: WordFamily;
  allWords: Word[];
  onClose: () => void;
  onSelectWord: (w: Word) => void;
  onAddWord?: (de: string, art?: string, fa?: string, pos?: string) => void;
  selectedFamilyId: string | null;
}> = ({ family, allWords, onClose, onSelectWord, onAddWord, selectedFamilyId, }) => {
  const [addQuery, setAddQuery] = useState<string | null>(null);

  /* ── حذف یک واژه از همین خانواده (خود واژه در واژه‌نامه می‌ماند) ── */
  const [removing, setRemoving] = useState<FamilyMember | null>(null);
  const confirmRemove = () => {
    if (!removing) return;
    if (!removing.isGhost && removing.word.famPin === family.id) pinToFamily(removing.word.id, '-');
    const ids = family.members.filter(m => !m.isGhost).map(m => m.word.id);
    // کلید حذف روی واژه‌های واقعیِ همین خانواده ذخیره می‌شود؛ اگر هیچ‌کدام نبود، روی یک واژه از کتابخانه
    window.dispatchEvent(new CustomEvent('wb-hide-family-member', {
      detail: { ids: ids.length ? ids : allWords.slice(0, 1).map(w => w.id), key: familyHideKey(family.id, removing) }
    }));
    showToast(`«${removing.word.de}» از این خانواده حذف شد.`);
    setRemoving(null);
  };

  /* ── جابه‌جایی و افزودن واژه ── */
  const [moving, setMoving] = useState<Word | null>(null);
  const [adding, setAdding] = useState(false);

  /* ── چاپ همین یک خانواده ── */
  const [printOpen, setPrintOpen] = useState(false);
  // جای آیکون چاپ در سربرگ تب (کنار راهنما)
  const [toolSlot, setToolSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setToolSlot(document.getElementById('wb-embed-tools')); }, []);
  const oneFamily = useMemo(() => [family], [family]);
  const closeFamilyPrint = useCallback(() => setPrintOpen(false), []);

  /* ── افزودن دسته‌ایِ اعضای نبوده با هوش مصنوعی ── */
  const [aiOpen, setAiOpen] = useState(false);
  const [aiSel, setAiSel] = useState<Record<string, boolean>>({});
  const [aiUseHeadCat, setAiUseHeadCat] = useState(true);
  const [aiDepth, setAiDepth] = useState<'mid' | 'full'>('full'); // نیمه | کامل
  const [aiRunning, setAiRunning] = useState(false);
  const [aiProgress, setAiProgress] = useState('');
  const [aiResult, setAiResult] = useState<{ added: string[]; skipped: string[]; failed: string[]; errs: string[] } | null>(null);

  // تعداد ستون‌های چارت (موبایل ۲، صفحهٔ بزرگ‌تر ۳)
  const [cols, setCols] = useState(() => (window.matchMedia('(min-width: 640px)').matches ? 3 : 2));
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 640px)');
    const on = () => setCols(mq.matches ? 3 : 2);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  const head = family.members.find(m => m.role === 'head');
  const nouns = family.members.filter(m => m.role === 'noun');
  const verbs = family.members.filter(m => m.role === 'verb');
  const adjs = family.members.filter(m => m.role === 'adj');
  const ghosts = family.members.filter(m => m.isGhost);
  const headCat = head && !head.isGhost ? (head.word.cat || '') : '';

  const branches = [
    { members: nouns, label: 'اسم (Nomen)', color: 'from-primary-500 to-primary-500', dotColor: 'bg-primary-500' },
    { members: verbs, label: 'فعل (Verben)', color: 'from-emerald-500 to-teal-500', dotColor: 'bg-emerald-500' },
    { members: adjs, label: 'صفت (Adjektive)', color: 'from-amber-500 to-orange-500', dotColor: 'bg-amber-500' }
  ].filter(b => b.members.length > 0);

  const mainFa = (m: FamilyMember): string => {
    const fa = (m.fa || '').trim();
    if (!fa) return '';
    const parts = fa.split(/[،,؛;\/|،]\s*|\s+یا\s+/).map(s => s.trim()).filter(s => s.length > 1);
    return parts.length > 0 ? parts[0] : fa;
  };

  const formatWord = (m: FamilyMember): string => {
    const de = m.word.de || '';
    const art = m.word.art || '';
    if (art && de.toLowerCase().startsWith(art.toLowerCase() + ' ')) {
      return de;
    }
    return art ? `${art} ${de}` : de;
  };

  const wordFontSize = (m: FamilyMember): string => {
    const display = formatWord(m);
    if (display.length > 22) return 'text-sm';
    if (display.length > 14) return 'text-base';
    return 'text-base md:text-lg';
  };

  const handleMemberClick = (m: FamilyMember) => {
    if (m.isGhost) {
      let noKey = false;
      try { noKey = !hasApiKey(getActiveProvider()); } catch { /* ignore */ }
      // بدون کلید هوش مصنوعی، همان فرم دستی قبلی باز می‌شود
      if (noKey && onAddWord) {
        if (selectedFamilyId) localStorage.setItem('active_family_card', selectedFamilyId);
        onAddWord(m.word.de, m.word.art || '', m.fa, m.word.pos || '');
        onClose();
        return;
      }
      setAddQuery(m.word.art ? `${m.word.art} ${m.word.de}` : m.word.de);
    } else {
      if (selectedFamilyId) {
        localStorage.setItem('active_family_card', selectedFamilyId);
      }
      onSelectWord(m.word);
    }
  };

  /* ── افزودن دسته‌ای با هوش مصنوعی ── */
  const aiLineOf = (m: FamilyMember): string => (m.word.art ? `${m.word.art} ${m.word.de}` : m.word.de);

  const openAiModal = () => {
    const sel: Record<string, boolean> = {};
    ghosts.forEach(g => { sel[g.word.id] = true; });
    setAiSel(sel);
    setAiUseHeadCat(true);
    setAiResult(null);
    setAiProgress('');
    setAiOpen(true);
  };

  const closeAiModal = () => {
    if (aiRunning) return; // وسط کار بسته نشود تا نتیجه گم نشود
    setAiOpen(false);
  };

  const runAiAdd = async () => {
    const chosen = ghosts.filter(g => aiSel[g.word.id]);
    if (chosen.length === 0) return;
    setAiRunning(true);
    setAiResult(null);
    setAiProgress('در حال اتصال به هوش مصنوعی…');
    try {
      const lines = chosen.map(aiLineOf);
      const catOverride = aiUseHeadCat && headCat ? headCat : undefined;
      const { ws, errs, failed } = await processBatchWordsWithGemini(
        lines,
        allWords,
        catOverride,
        (_done, _total, msg) => setAiProgress(msg),
        aiDepth
      );
      // فقط واژه‌های واقعاً تازه؛ تکراری‌ها (با قانون واحد برنامه) و تکرارِ داخل همین دسته رد می‌شوند
      const fresh: Word[] = [];
      const skipped: string[] = [];
      for (const w of ws) {
        if (!w || !w.de) continue;
        if (isDuplicateEntry(w, allWords) || isDuplicateEntry(w, fresh)) { skipped.push(w.de); continue; }
        fresh.push({ ...w, added: w.added || Date.now() });
      }
      if (fresh.length > 0) {
        if (selectedFamilyId) {
          try { localStorage.setItem('active_family_card', selectedFamilyId); } catch { /* ignore */ }
        }
        // App واژه‌ها را به کتابخانه اضافه می‌کند؛ کارت خانواده باز می‌ماند و اعضا از نارنجی به واقعی تبدیل می‌شوند
        window.dispatchEvent(new CustomEvent('wb-add-words', { detail: fresh }));
      }
      setAiResult({ added: fresh.map(w => w.de), skipped, failed: failed || [], errs });
    } catch (e: any) {
      setAiResult({ added: [], skipped: [], failed: [], errs: [e?.message || 'خطای نامشخص در اتصال به هوش مصنوعی.'] });
    } finally {
      setAiRunning(false);
      setAiProgress('');
    }
  };

  const aiKeyMissing = (() => {
    try { return !hasApiKey(getActiveProvider()); } catch { return false; }
  })();
  const aiChosenCount = ghosts.filter(g => aiSel[g.word.id]).length;

  const totalMembers = branches.reduce((s, b) => s + b.members.length, 0);
  if (totalMembers === 0 || !head) {
    return (
      <div className="bg-card border border-line rounded-2xl p-6 text-center relative shadow-sm" dir="rtl">
        <b className="text-lg block" dir="ltr">{family.head}</b>
        <p className="text-sm text-muted mt-2">این خانواده فقط شامل سر است.</p>
        <button type="button" onClick={() => setAdding(true)} className="mt-3 h-11 px-4 rounded-xl border-2 border-dashed border-primary text-primary text-sm font-bold">➕ افزودن واژه</button>
        {adding && head && (
          <AddToFamilyPicker words={allWords} memberIds={new Set()} title={family.head} onClose={() => setAdding(false)}
            onPick={w => { pinToFamily(w.id, family.id); setAdding(false); }} />
        )}
      </div>
    );
  }

  return (
    <div className="bg-card border border-line rounded-2xl w-full shadow-sm overflow-hidden" dir="rtl">
      {toolSlot && createPortal(
        <IconBtn onClick={() => setPrintOpen(true)} title="چاپ این خانواده"><PrinterIcon /></IconBtn>,
        toolSlot
      )}
      {/* دکمهٔ افزودن دسته‌ایِ اعضای نبوده با هوش مصنوعی — فقط وقتی عضو نارنجی (ghost) هست */}
      {ghosts.length > 0 && (
        <div className="px-4 md:px-6 pt-4">
          <button
            onClick={openAiModal}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-primary-solid text-white text-sm font-bold shadow-sm active:scale-[.99] transition"
          >
            <span>🤖</span>
            <span>افزودن {ghosts.length} واژهٔ نبوده با هوش مصنوعی</span>
          </button>
        </div>
      )}

      {/* بدنهٔ درخت — isolate: z-indexهای داخلی درخت هرگز بالاتر از تب‌های بالای برنامه نمی‌آیند */}
      <div className="p-4 md:p-6 relative isolate">
        <div className="flex flex-col items-center mb-3">
          <b className="text-xs text-muted block mb-1">سرِ خانواده (Stamm) — فعل مصدر ساده</b>
          <button
            onClick={() => handleMemberClick(head)}
            className="font-bold text-lg md:text-xl text-slate-900 dark:text-slate-100 hover:text-primary transition text-center"
            dir="ltr"
            title={head.isGhost ? 'در واژگان نیست — کلیک کن تا اضافه شود' : (head.word.fa || '')}
          >
            {family.head}
          </button>
          {mainFa(head) && <span className="text-sm text-muted">{mainFa(head)}</span>}
        </div>

        {/* چارت سازمانی: یک خط تنهٔ پیوسته از سر خانواده، و برای هر ردیف یک خط افقی با شاخهٔ هر کارت */}
        <div className="flex justify-center">
          <div className="w-0.5 h-6 bg-slate-400 dark:bg-slate-500" />
        </div>

        <div>
          {branches.map((branch, bi) => {
            const rows: FamilyMember[][] = [];
            for (let i = 0; i < branch.members.length; i += cols) rows.push(branch.members.slice(i, i + cols));
            return (
            <div key={`branch-${bi}`}>
              {bi > 0 && (
                <div className="flex justify-center">
                  <div className="w-0.5 h-4 bg-slate-400 dark:bg-slate-500" />
                </div>
              )}
              <div className="flex justify-center">
                <div className={`relative z-10 text-xs font-bold px-2.5 py-1 rounded-full bg-gradient-to-r ${branch.color} text-white shadow-sm`}>
                  {branch.label} ({branch.members.length})
                </div>
              </div>

              {rows.map((row, ri) => {
                const goesOn = ri < rows.length - 1 || bi < branches.length - 1;
                // فاصلهٔ مرکز اولین و آخرین کارت ردیف از دو لبه
                const edge = `${(100 - (row.length - 1) * (100 / cols)) / 2}%`;
                return (
                  <div key={`row-${ri}`} className="relative pt-4">
                    <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-0.5 bg-slate-400 dark:bg-slate-500 ${goesOn ? 'bottom-0' : 'h-2'}`} />
                    {row.length > 1 && (
                      <div className="absolute top-1.5 h-0.5 bg-slate-400 dark:bg-slate-500" style={{ left: edge, right: edge }} />
                    )}
                    <div className="flex justify-center">
                {row.map((member, mi) => {
                  const fa = mainFa(member);
                  const fontSize = wordFontSize(member);
                  return (
                    <div key={`${member.word.id}-${mi}`} className="relative z-10 flex min-w-0 px-1" style={{ width: `${100 / cols}%` }}>
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-0.5 h-2.5 bg-slate-400 dark:bg-slate-500" />
                    <div className="relative flex w-full min-w-0">
                    <button
                      type="button"
                      data-no-ico
                      onClick={() => setRemoving(member)}
                      className="absolute top-1 left-1 z-20 w-4 h-4 p-0 flex items-center justify-center text-red-600 dark:text-red-400 active:scale-90 transition"
                      aria-label={`حذف ${member.word.de} از این خانواده`}
                      title="حذف از این خانواده"
                    >
                      <svg width="10" height="10" viewBox="0 0 10 10" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                        <path d="M2 2l6 6M8 2L2 8" />
                      </svg>
                    </button>
                    {!member.isGhost && (
                      <button
                        type="button"
                        data-no-ico
                        onClick={() => setMoving(member.word)}
                        className="absolute top-0.5 right-0.5 z-20 w-6 h-6 p-0 flex items-center justify-center text-primary text-sm font-bold active:scale-90 transition"
                        aria-label={`انتقال ${member.word.de} به خانوادهٔ دیگر`}
                        title="انتقال به خانوادهٔ دیگر"
                      >
                        ⇄
                      </button>
                    )}
                    <button
                      onClick={() => handleMemberClick(member)}
                      className={`relative z-10 w-full flex flex-col items-center justify-center gap-0.5 px-2 pt-4 pb-2.5 rounded-xl bg-card dark:bg-card border-2 transition shadow-sm min-w-0 overflow-hidden ${
                        member.isGhost
                          ? 'border-amber-200 dark:border-amber-800 hover:border-amber-400 dark:hover:border-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                          : 'border-line hover:border-primary hover:shadow-md'
                      }`}
                      title={member.isGhost ? 'در واژگان نیست — کلیک کن تا اضافه‌اش کنی' : (member.word.fa || '')}
                    >
                      <span className={`absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full ${branch.dotColor} ring-2 ring-white dark:ring-card`} />
                      <span
                        className={`${fontSize} font-bold text-slate-900 dark:text-slate-100 text-center break-words leading-tight w-full`}
                        dir="ltr"
                        style={{ hyphens: 'auto', WebkitHyphens: 'auto', wordBreak: 'break-word', overflowWrap: 'anywhere' }}
                      >
                        {formatWord(member)}
                      </span>
                      {fa && <span className="text-xs text-muted text-center leading-tight break-words w-full">{fa}</span>}
                      {member.isGhost && (
                        <span className="mt-0.5 text-2xs font-bold px-1 py-0.5 rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                          + افزودن به واژگان
                        </span>
                      )}
                    </button>
                    </div>
                    </div>
                  );
                })}
                    </div>
                  </div>
                );
              })}
            </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setAdding(true)}
          className="w-full h-11 mt-5 rounded-xl border-2 border-dashed border-primary text-primary text-sm font-bold active:scale-[.99] transition"
        >
          ➕ افزودن واژه به این خانواده
        </button>

        <div className="text-center text-xs text-muted mt-6 pt-3 border-t border-slate-100 dark:border-slate-800">
          💡 روی هر واژهٔ موجود بزن تا پروفایلش باز شود. کلمه‌های نارنجی «+ افزودن» در واژگان نیستند.
        </div>
      </div>

      {moving && (
        <FamilyPicker
          word={moving}
          words={allWords}
          currentId={family.id}
          onClose={() => setMoving(null)}
          onPick={(root, label) => {
            pinToFamily(moving.id, root);
            showToast(`«${moving.de}» به خانوادهٔ «${label}» منتقل شد.`);
            setMoving(null);
          }}
        />
      )}
      {adding && (
        <AddToFamilyPicker
          words={allWords}
          memberIds={new Set(family.members.filter(m => !m.isGhost).map(m => m.word.id))}
          title={family.head}
          onClose={() => setAdding(false)}
          onPick={w => {
            pinToFamily(w.id, family.id);
            showToast(`«${w.de}» به این خانواده اضافه شد.`);
            setAdding(false);
          }}
        />
      )}

      {/* تأیید حذف از خانواده */}
      {removing && (
        <ModalBackdrop className="bg-black/60 flex items-center justify-center p-4" onClose={() => setRemoving(null)}>
          <div role="alertdialog" aria-modal="true" className="bg-card rounded-2xl p-5 max-w-sm w-full shadow-lg space-y-4" dir="rtl">
            <p className="text-sm text-slate-800 dark:text-slate-100 leading-7 text-center">
              «<b dir="ltr">{formatWord(removing)}</b>» از خانوادهٔ «<b dir="ltr">{family.head}</b>» حذف شود؟
              <span className="block text-xs text-muted mt-1">خود واژه در واژه‌نامه باقی می‌ماند.</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setRemoving(null)} className="h-11 rounded-xl border border-line text-sm font-bold">انصراف</button>
              <button type="button" onClick={confirmRemove} className="h-11 rounded-xl bg-red-600 text-white text-sm font-bold">حذف</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* افزودن واژهٔ نبوده: انتخاب دسته + سریع / نیمه / کامل؛ کارت خانواده باز می‌ماند */}
      {addQuery && (
        <QuickTranslatePopup
          query={addQuery}
          words={allWords}
          defaultCat={headCat}
          onClose={() => setAddQuery(null)}
          onSaveWord={data => {
            window.dispatchEvent(new CustomEvent('wb-add-words', { detail: [{ ...data, added: Date.now() }] }));
            showToast(`«${data.de}» به واژگان اضافه شد.`);
          }}
          onSelectWord={onSelectWord}
        />
      )}

      {/* پنجرهٔ افزودن دسته‌ایِ اعضای نبوده با هوش مصنوعی */}
      {aiOpen && (
        <ModalBackdrop className="bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onClose={() => closeAiModal()}>
          <div className="bg-card rounded-2xl p-5 max-w-md w-full max-h-[88vh] overflow-y-auto shadow-lg space-y-4" dir="rtl">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-slate-100">🤖 افزودن با هوش مصنوعی</h3>
              <button onClick={closeAiModal} disabled={aiRunning} className="text-red-500 text-sm font-bold px-2 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40">✕</button>
            </div>

            {!aiResult && (
              <>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-7">
                  این واژه‌های خانوادهٔ <b dir="ltr">{family.head}</b> در واژگانت نیستند. هوش مصنوعی هر کدام را به اندازهٔ حالتی که انتخاب می‌کنی می‌سازد و اضافه می‌کند.
                </p>

                {/* انتخاب عمق تکمیل: نیمه / کامل */}
                <div role="radiogroup" aria-label="حالت تکمیل" className="grid grid-cols-2 gap-2">
                  {([
                    { id: 'mid' as const, title: 'نیمه', desc: 'سریع‌تر: ترجمه، آرتیکل، جمع، نوع و سطح، مترادف/متضاد، انگلیسی' },
                    { id: 'full' as const, title: 'کامل', desc: 'همهٔ پروفایل: تعریف، مثال، صرف، یادداشت، تریک و …' }
                  ]).map(opt => {
                    const active = aiDepth === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        disabled={aiRunning}
                        onClick={() => setAiDepth(opt.id)}
                        className={`text-right rounded-xl border-2 px-3 py-2.5 transition disabled:opacity-60 ${
                          active
                            ? 'border-primary bg-primary-50 dark:bg-primary-950/30'
                            : 'border-line bg-slate-50 dark:bg-sunken'
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${active ? 'border-primary' : 'border-slate-400'}`}>
                            {active && <span className="w-2 h-2 rounded-full bg-primary" />}
                          </span>
                          <b className="text-sm text-slate-900 dark:text-slate-100">{opt.title}</b>
                        </div>
                        <div className="text-2xs text-muted leading-5 mt-1">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  {ghosts.map(g => (
                    <label
                      key={g.word.id}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-line bg-slate-50 dark:bg-sunken cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={!!aiSel[g.word.id]}
                        disabled={aiRunning}
                        onChange={e => setAiSel(prev => ({ ...prev, [g.word.id]: e.target.checked }))}
                        className="w-4 h-4 accent-primary"
                      />
                      <span className="flex-1 min-w-0">
                        <b className="text-sm text-slate-900 dark:text-slate-100 block truncate" dir="ltr">{aiLineOf(g)}</b>
                        {g.fa && <span className="text-xs text-muted block truncate">{mainFa(g)}</span>}
                      </span>
                      <span className="text-2xs font-bold px-1.5 py-0.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex-shrink-0">
                        {g.role === 'noun' ? 'اسم' : g.role === 'verb' || g.role === 'head' ? 'فعل' : 'صفت'}
                      </span>
                    </label>
                  ))}
                </div>

                {headCat && (
                  <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={aiUseHeadCat}
                      disabled={aiRunning}
                      onChange={e => setAiUseHeadCat(e.target.checked)}
                      className="w-4 h-4 accent-primary"
                    />
                    <span>دستهٔ سرِ خانواده («{headCat}») برای همه</span>
                  </label>
                )}

                {aiKeyMissing && (
                  <div className="text-xs bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-xl px-3 py-2 leading-6">
                    کلید هوش مصنوعی وارد نشده است. از تنظیمات ← «اتصال به هوش مصنوعی» کلید را وارد کن، بعد دوباره امتحان کن.
                  </div>
                )}

                {aiRunning && (
                  <div className="text-sm text-primary bg-primary-50 dark:bg-primary-950/30 rounded-xl px-3 py-2.5 leading-6">
                    <span className="inline-block animate-pulse">⏳</span> {aiProgress || 'در حال تکمیل…'}
                    <div className="text-2xs text-muted mt-1">چند ثانیه تا چند دقیقه طول می‌کشد؛ پنجره را نبند.</div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button onClick={closeAiModal} disabled={aiRunning} className="h-11 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-bold disabled:opacity-40">انصراف</button>
                  <button
                    onClick={runAiAdd}
                    disabled={aiRunning || aiChosenCount === 0 || aiKeyMissing}
                    className="h-11 rounded-xl bg-primary-solid text-white text-sm font-bold shadow-sm disabled:opacity-40"
                  >
                    ✚ افزودن {aiChosenCount} واژه
                  </button>
                </div>
              </>
            )}

            {aiResult && (
              <>
                <div className="space-y-2 text-sm leading-7">
                  {aiResult.added.length > 0 && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl px-3 py-2 text-emerald-800 dark:text-emerald-300">
                      ✅ {aiResult.added.length} واژه افزوده شد: <b dir="ltr">{aiResult.added.join('، ')}</b>
                    </div>
                  )}
                  {aiResult.skipped.length > 0 && (
                    <div className="bg-slate-50 dark:bg-sunken border border-line rounded-xl px-3 py-2 text-slate-700 dark:text-slate-200">
                      ↩ {aiResult.skipped.length} واژه از قبل در واژگان بود و رد شد: <b dir="ltr">{aiResult.skipped.join('، ')}</b>
                    </div>
                  )}
                  {aiResult.failed.length > 0 && (
                    <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2 text-red-700 dark:text-red-300">
                      ⚠️ {aiResult.failed.length} واژه کامل نشد: <b dir="ltr">{aiResult.failed.join('، ')}</b> — دوباره امتحان کن.
                    </div>
                  )}
                  {aiResult.errs.length > 0 && (
                    <div className="text-xs text-muted bg-slate-50 dark:bg-sunken rounded-xl px-3 py-2 space-y-1">
                      {aiResult.errs.slice(0, 4).map((er, i) => <div key={i}>• {er}</div>)}
                    </div>
                  )}
                  {aiResult.added.length === 0 && aiResult.skipped.length === 0 && aiResult.failed.length === 0 && aiResult.errs.length === 0 && (
                    <div className="text-muted">واژه‌ای افزوده نشد.</div>
                  )}
                </div>
                <button onClick={() => setAiOpen(false)} className="w-full h-11 rounded-xl bg-primary-solid text-white text-sm font-bold shadow-sm">
                  بستن
                </button>
              </>
            )}
          </div>
        </ModalBackdrop>
      )}

      {/* پیش‌نمایش چاپ همین یک خانواده */}
      {printOpen && (
        <FamilyPrintOverlay families={oneFamily} subtitle={family.head} onClose={closeFamilyPrint} />
      )}
    </div>
  );
};
