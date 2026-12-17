import { isPluralWord } from '../utils/pluralWord';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Word } from '../types';
import { fullWord } from '../utils/storage';
import { generateWithGemini } from '../utils/ai';
import { WordDetailModal } from './WordDetailModal';

import { EyeOn } from './EyeGlyph';
export interface DuplicateGroup {
  id: string;
  type: 'exact' | 'likely' | 'similar';
  title: string;
  reason: string;
  words: Word[];
}

interface DuplicateDetectorModalProps {
  embedded?: boolean;
  words: Word[];
  onClose: () => void;
  onDeleteWord: (word: Word) => void;
  /** Deletes several words in one confirmation (needed when more than one duplicate is removed at once). */
  onDeleteWords?: (words: Word[]) => void;
  onMergeWords: (canonicalId: string, mergedData: Partial<Word>, removedIds: string[]) => void;
  /** Opens the edit form of a word. The detector stays mounted (hidden) and is shown again afterwards. */
  onEditWord?: (word: Word) => void;
  onImageChange?: (word: Word, newImg: string) => void;
  /** true while the edit form of a word opened from this list is on screen */
  hidden?: boolean;
  onShowToast: (msg: string, isErr?: boolean) => void;
}


/**
 * Bounded Levenshtein: true iff edit distance <= max. Works in O(len * max) with early exit,
 * and allocates nothing — the old full-matrix version was called for every word pair (O(n²))
 * and froze the screen on large libraries.
 */
const withinEdits = (a: string, b: string, max = 2): boolean => {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return false;
  if (a === b) return true;
  let prev = new Array<number>(lb + 1);
  let cur = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lb; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca === b.charCodeAt(j - 1) ? 0 : 1));
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return false;
    const t = prev; prev = cur; cur = t;
  }
  return prev[lb] <= max;
};

/** Groups are rendered in pages — hundreds of groups at once made the tab slow/blank. */
const PAGE_SIZE = 30;

const stripUmlauts = (s: string) =>
  (s || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]/g, '');

const norm = (s: string) => (s || '').trim().toLowerCase();

export function computeGroups(words: Word[]): DuplicateGroup[] {
  const groups: DuplicateGroup[] = [];
  const usedWordIds = new Set<string>();

  // 1. Exact duplicates: exact headword and article match
  const exactMap = new Map<string, Word[]>();
  words.forEach(w => {
    const k = `${(w.art || '').toLowerCase()} ${norm(w.de)}`.trim();
    if (!exactMap.has(k)) exactMap.set(k, []);
    exactMap.get(k)!.push(w);
  });
  exactMap.forEach((ws, k) => {
    if (ws.length > 1) {
      ws.forEach(w => usedWordIds.add(w.id));
      groups.push({
        id: `exact_${k}`,
        type: 'exact',
        title: fullWord(ws[0]),
        reason: 'تکرار دقیق: واژهٔ آلمانی و آرتیکل کاملاً یکسان هستند.',
        words: ws
      });
    }
  });

  // 2. Likely duplicates: same headword regardless of article or capitalization/umlaut variations
  const likelyMap = new Map<string, Word[]>();
  words.forEach(w => {
    if (usedWordIds.has(w.id)) return;
    const k = stripUmlauts(w.de);
    if (k.length >= 3) {
      if (!likelyMap.has(k)) likelyMap.set(k, []);
      likelyMap.get(k)!.push(w);
    }
  });
  likelyMap.forEach((ws, k) => {
    if (ws.length > 1) {
      ws.forEach(w => usedWordIds.add(w.id));
      groups.push({
        id: `likely_${k}`,
        type: 'likely',
        title: ws.map(w => fullWord(w)).join(' / '),
        reason: 'تکرار محتمل: املای واژه آلمانی یا تفاوت فقط در آرتیکل یا حروف خاص است.',
        words: ws
      });
    }
  });

  // 3. Similar entries: same Persian translation OR edit distance <= 2 on German words.
  //    Candidates are looked up through two indexes (by Persian meaning, by length ±2)
  //    instead of comparing every pair; the result is identical to the old pairwise scan.
  const n = words.length;
  const de = words.map(w => norm(w.de));
  const fa = words.map(w => norm(w.fa));
  const byFa = new Map<string, number[]>();
  const byLen = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    if (fa[i]) {
      const l = byFa.get(fa[i]);
      if (l) l.push(i); else byFa.set(fa[i], [i]);
    }
    if (de[i].length >= 4) {
      const l = byLen.get(de[i].length);
      if (l) l.push(i); else byLen.set(de[i].length, [i]);
    }
  }

  for (let i = 0; i < n; i++) {
    const a = words[i];
    if (usedWordIds.has(a.id)) continue;

    const cand = new Set<number>();
    if (fa[i]) for (const j of byFa.get(fa[i]) || []) if (j > i) cand.add(j);
    if (de[i].length >= 4) {
      for (let d = -2; d <= 2; d++) {
        for (const j of byLen.get(de[i].length + d) || []) if (j > i) cand.add(j);
      }
    }
    if (!cand.size) continue;

    const cluster: Word[] = [a];
    for (const j of Array.from(cand).sort((x, y) => x - y)) {
      const b = words[j];
      if (usedWordIds.has(b.id)) continue;
      const sameFa = !!fa[i] && fa[i] === fa[j];
      if (sameFa || (de[i].length >= 4 && de[j].length >= 4 && withinEdits(de[i], de[j], 2))) {
        cluster.push(b);
        usedWordIds.add(b.id);
      }
    }

    if (cluster.length > 1) {
      usedWordIds.add(a.id);
      groups.push({
        id: `sim_${a.id}`,
        type: 'similar',
        title: cluster.map(w => fullWord(w)).join(' • '),
        reason: 'مشابه نیازمند بررسی: دارای املای نزدیک یا ترجمه فارسی یکسان.',
        words: cluster
      });
    }
  }

  return groups;
}

const DISMISS_KEY = 'wb_dismissed_dups';
const loadDismissed = (): Set<string> => {
  try { return new Set<string>(JSON.parse(localStorage.getItem(DISMISS_KEY) || '[]')); } catch { return new Set<string>(); }
};
/** Stable signature of a group (its word ids) so "keep all" survives closing the screen. */
const sigOf = (g: DuplicateGroup) => g.words.map(w => w.id).sort().join('|');
const keepAllLabel = (n: number) => n === 2 ? 'نگه‌داشتن هر دو' : n === 3 ? 'نگه‌داشتن هر سه' : `نگه‌داشتن هر ${n} مورد`;

export const DuplicateDetectorModal: React.FC<DuplicateDetectorModalProps> = ({
  words,
  onClose,
  onDeleteWord,
  onDeleteWords,
  onMergeWords,
  onEditWord,
  onImageChange,
  hidden,
  onShowToast,
  embedded
}) => {
  // Word shown in the full profile (opened with "مشاهده"); the list context below is kept untouched
  const [viewWordId, setViewWordId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollTopRef = useRef(0);
  const viewWord = viewWordId ? words.find(w => w.id === viewWordId) || null : null;

  // a word deleted from the profile closes the profile; the groups are recomputed from the new word list
  useEffect(() => {
    if (viewWordId && !words.some(w => w.id === viewWordId)) setViewWordId(null);
  }, [words, viewWordId]);

  // restore the scroll position of the list after the edit form was closed
  useEffect(() => {
    if (!hidden && listRef.current) listRef.current.scrollTop = scrollTopRef.current;
  }, [hidden]);

  // Ignored / dismissed groups for this session
  const [dismissedGroupIds, setDismissedGroupIds] = useState<Set<string>>(loadDismissed);
  useEffect(() => {
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify([...dismissedGroupIds])); } catch { /* ignore */ }
  }, [dismissedGroupIds]);

  // Filter type
  const [activeFilter, setActiveFilter] = useState<'all' | 'exact' | 'likely' | 'similar'>('all');

  // AI Merge in progress
  const [mergingGroupId, setMergingGroupId] = useState<string | null>(null);
  const [mergePreview, setMergePreview] = useState<{
    groupId: string;
    canonicalId: string;
    removedIds: string[];
    draft: Partial<Word>;
  } | null>(null);

  // Scan and detect duplicate/similar groups (deferred so the tab paints a spinner first, never a blank screen)
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [scanning, setScanning] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);

  useEffect(() => {
    setScanning(true);
    setScanError(null);
    const timer = window.setTimeout(() => {
      try {
        setDuplicateGroups(computeGroups(words));
      } catch (err) {
        console.error('Duplicate scan failed:', err);
        setScanError(err instanceof Error ? err.message : String(err));
        setDuplicateGroups([]);
      } finally {
        setScanning(false);
      }
    }, 30);
    return () => window.clearTimeout(timer);
  }, [words]);

  const [shown, setShown] = useState(PAGE_SIZE);
  useEffect(() => { setShown(PAGE_SIZE); }, [activeFilter, words]);

  const visibleGroups = useMemo(() => {
    return duplicateGroups
      .filter(g => !dismissedGroupIds.has(sigOf(g)))
      .filter(g => activeFilter === 'all' || g.type === activeFilter);
  }, [duplicateGroups, dismissedGroupIds, activeFilter]);

  const ignoredCount = duplicateGroups.filter(g => dismissedGroupIds.has(sigOf(g))).length;

  const handleDismissGroup = (group: DuplicateGroup) => {
    setDismissedGroupIds(prev => new Set(prev).add(sigOf(group)));
    onShowToast('موارد این گروه حفظ شدند و دیگر در این فهرست نمایش داده نمی‌شوند.');
  };

  // The app shows its own confirmation dialog, so no extra confirm here.
  const handleDeleteEntry = (word: Word, _group: DuplicateGroup) => {
    onDeleteWord(word);
  };

  const handlePickCanonical = (canonical: Word, group: DuplicateGroup) => {
    const duplicates = group.words.filter(w => w.id !== canonical.id);
    if (!duplicates.length) return;
    if (onDeleteWords) onDeleteWords(duplicates);
    else duplicates.forEach(x => onDeleteWord(x));
  };

  // AI-Assisted Merge
  const handleStartAiMerge = async (group: DuplicateGroup) => {
    setMergingGroupId(group.id);
    onShowToast('در حال مقایسه و ادغام هوشمند لغات با هوش مصنوعی...');

    const promptText = `You are an expert German lexicographer. Merge the following duplicate/similar German vocabulary entries into ONE unified, complete dictionary entry.
Reconcile and pick the best, most comprehensive values:
- Keep the correct German headword ('de') and article ('art': 'der'|'die'|'das'|'').
- Combine distinct Persian meanings ('fa') with '؛ ' if valid.
- Combine or pick the best example sentences ('ex', 'exFa', 'ex2', 'ex2Fa').
- Preserve part of speech ('pos'), level ('lvl'), category ('cat'), conjugation ('conj'), preteritum ('prat'), perfekt ('perf'), separable prefix ('sep'), and notes ('notes').

Entries to merge:
${JSON.stringify(group.words.map(w => ({
  de: w.de,
  art: w.art,
  fa: w.fa,
  pos: w.pos,
  lvl: w.lvl,
  cat: w.cat,
  ex: w.ex,
  exFa: w.exFa,
  conj: w.conj,
  prat: w.prat,
  perf: w.perf,
  notes: w.notes
})), null, 2)}

Reply with ONLY a valid JSON object matching these keys:
{
  "de": "...",
  "art": "...",
  "fa": "...",
  "pos": "...",
  "lvl": "...",
  "cat": "...",
  "syn": "...",
  "synFa": "...",
  "ant": "...",
  "antFa": "...",
  "pl": "...",
  "ex": "...",
  "exFa": "...",
  "ex2": "...",
  "ex2Fa": "...",
  "conj": "...",
  "prat": "...",
  "perf": "...",
  "sep": "...",
  "notes": "..."
}`;

    try {
      const responseText = await generateWithGemini(promptText);
      const jsonMatch = /\{[\s\S]*\}/.exec(responseText);
      const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(responseText);

      // Best canonical ID: the one with more review progress
      const sortedByProgress = [...group.words].sort((a, b) => (b.ok + b.bad) - (a.ok + a.bad));
      const canonical = sortedByProgress[0];
      const removedIds = group.words.filter(w => w.id !== canonical.id).map(w => w.id);

      setMergePreview({
        groupId: group.id,
        canonicalId: canonical.id,
        removedIds,
        draft: {
          de: parsed.de || canonical.de,
          art: parsed.art || canonical.art,
          fa: parsed.fa || canonical.fa,
          pos: parsed.pos || canonical.pos,
          lvl: parsed.lvl || canonical.lvl,
          cat: parsed.cat || canonical.cat,
          syn: parsed.syn || canonical.syn || '',
          synFa: parsed.synFa || canonical.synFa || '',
          ant: parsed.ant || canonical.ant || '',
          antFa: parsed.antFa || canonical.antFa || '',
          pl: parsed.pl || canonical.pl || '',
          ex: parsed.ex || canonical.ex || '',
          exFa: parsed.exFa || canonical.exFa || '',
          ex2: parsed.ex2 || canonical.ex2 || '',
          ex2Fa: parsed.ex2Fa || canonical.ex2Fa || '',
          conj: parsed.conj || canonical.conj || '',
          prat: parsed.prat || canonical.prat || '',
          perf: parsed.perf || canonical.perf || '',
          sep: parsed.sep || canonical.sep || '',
          notes: parsed.notes || canonical.notes || ''
        }
      });
      onShowToast('پیش‌نویس ادغام آماده شد. لطفاً بررسی و تأیید نمایید.');
    } catch (err: any) {
      console.warn('AI merge fallback to manual consolidation:', err);
      // Fallback merge without crashing
      const sortedByProgress = [...group.words].sort((a, b) => (b.ok + b.bad) - (a.ok + a.bad));
      const canonical = sortedByProgress[0];
      const other = group.words.find(w => w.id !== canonical.id) || group.words[1];
      const removedIds = group.words.filter(w => w.id !== canonical.id).map(w => w.id);

      setMergePreview({
        groupId: group.id,
        canonicalId: canonical.id,
        removedIds,
        draft: {
          de: canonical.de,
          art: canonical.art || other?.art || '',
          fa: canonical.fa !== other?.fa ? `${canonical.fa}؛ ${other?.fa || ''}` : canonical.fa,
          pos: canonical.pos || other?.pos || 'اسم',
          lvl: canonical.lvl || other?.lvl || 'A1',
          cat: canonical.cat || other?.cat || '',
          ex: canonical.ex || other?.ex || '',
          exFa: canonical.exFa || other?.exFa || '',
          ex2: canonical.ex2 || other?.ex2 || '',
          ex2Fa: canonical.ex2Fa || other?.ex2Fa || '',
          conj: canonical.conj || other?.conj || '',
          prat: canonical.prat || other?.prat || '',
          perf: canonical.perf || other?.perf || '',
          sep: canonical.sep || other?.sep || '',
          notes: [canonical.notes, other?.notes].filter(Boolean).join('\n')
        }
      });
      onShowToast('ادغام اولیه با مقادیر تکمیلی آماده شد. لطفاً ویرایش و ذخیره کنید.');
    } finally {
      setMergingGroupId(null);
    }
  };

  const handleConfirmMerge = () => {
    if (!mergePreview) return;
    onMergeWords(mergePreview.canonicalId, mergePreview.draft, mergePreview.removedIds);
    setMergePreview(null);
    onShowToast('ادغام با موفقیت ذخیره شد و سابقهٔ مرور منتقل گردید.');
  };

  return (
    <div
      className={embedded ? '' : `fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 overflow-y-auto ${hidden ? 'hidden' : ''}`}
      onClick={e => {
        if (!embedded && e.target === e.currentTarget) onClose();
      }}
    >
      <div className={embedded
        ? 'bg-card border border-line rounded-2xl w-full shadow-sm overflow-hidden flex flex-col text-right'
        : 'bg-card border border-line rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden shadow-lg flex flex-col text-right'}>
        {/* Header (standalone popup only — the vocabulary tab provides its own uniform header) */}
        {!embedded && <div className="px-5 py-3.5 border-b border-line flex items-center justify-between gap-2 bg-slate-50 dark:bg-sunken">
          <div className="flex items-center gap-2">
            <span className="text-xl">🔍</span>
            <h3 className="font-bold text-lg md:text-lg text-slate-900 dark:text-slate-100">
              شناسایی و ادغام واژگان تکراری و مشابه
            </h3>
          </div>
          <button
            onClick={onClose}
            className="bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 px-3 py-1 rounded-xl text-sm md:text-base font-semibold transition"
          >
            ×
          </button>
        </div>}

        {/* Filter bar */}
        <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/20 flex flex-wrap items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-600 dark:text-slate-400">فیلتر نوع:</span>
            {(['all', 'exact', 'likely', 'similar'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveFilter(tab)}
                className={`px-2.5 py-1 rounded-xl font-bold transition ${
                  activeFilter === tab
                    ? 'bg-primary-solid text-white shadow-sm'
                    : 'bg-card dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {tab === 'all' && `همه (${duplicateGroups.length})`}
                {tab === 'exact' && `تکرار دقیق (${duplicateGroups.filter(g => g.type === 'exact').length})`}
                {tab === 'likely' && `تکرار محتمل (${duplicateGroups.filter(g => g.type === 'likely').length})`}
                {tab === 'similar' && `مشابه (${duplicateGroups.filter(g => g.type === 'similar').length})`}
              </button>
            ))}
          </div>

          <span className="flex items-center gap-2 text-muted">
            {visibleGroups.length} گروه نیازمند بررسی
            {ignoredCount > 0 && (
              <button onClick={() => setDismissedGroupIds(new Set())} className="underline font-bold text-primary">↺ {ignoredCount} نادیده‌گرفته</button>
            )}
          </span>
        </div>

        {/* Merge Preview Drawer if active */}
        {mergePreview && (
          <div className="p-4 bg-primary-50/90 dark:bg-primary-950/40 border-b border-primary-200 dark:border-primary-800 space-y-3">
            <div className="flex items-center justify-between">
              <b className="text-sm md:text-base text-primary-900 dark:text-primary-200 flex items-center gap-1.5">
                <span>🪄</span> پیش‌نمایش و ویرایش واژهٔ ادغام‌شده
              </b>
              <button
                onClick={() => setMergePreview(null)}
                className="text-sm text-slate-500 hover:text-slate-700"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm">
              <div>
                <label className="block font-bold mb-1">واژه آلمانی:</label>
                <input
                  type="text"
                  dir="ltr"
                  value={mergePreview.draft.de || ''}
                  onChange={e => setMergePreview({
                    ...mergePreview,
                    draft: { ...mergePreview.draft, de: e.target.value }
                  })}
                  className="w-full bg-card dark:bg-sunken border border-primary-300 dark:border-primary-700 rounded-xl px-2.5 py-1.5 outline-none font-bold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">آرتیکل:</label>
                <select
                  value={mergePreview.draft.art || ''}
                  onChange={e => setMergePreview({
                    ...mergePreview,
                    draft: { ...mergePreview.draft, art: e.target.value }
                  })}
                  className="w-full bg-card dark:bg-sunken border border-primary-300 dark:border-primary-700 rounded-xl px-2.5 py-1.5 outline-none"
                >
                  <option value="">بدون آرتیکل</option>
                  <option value="der">der (مذکر - آبی)</option>
                  <option value="die">die (مؤنث - صورتی)</option>
                  <option value="das">das (خنثی - سبز)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">ترجمه فارسی:</label>
                <input
                  type="text"
                  dir="rtl"
                  value={mergePreview.draft.fa || ''}
                  onChange={e => setMergePreview({
                    ...mergePreview,
                    draft: { ...mergePreview.draft, fa: e.target.value }
                  })}
                  className="w-full bg-card dark:bg-sunken border border-primary-300 dark:border-primary-700 rounded-xl px-2.5 py-1.5 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              <div>
                <label className="block font-bold mb-1">جمله مثال:</label>
                <input
                  type="text"
                  dir="ltr"
                  value={mergePreview.draft.ex || ''}
                  onChange={e => setMergePreview({
                    ...mergePreview,
                    draft: { ...mergePreview.draft, ex: e.target.value }
                  })}
                  className="w-full bg-card dark:bg-sunken border border-primary-300 dark:border-primary-700 rounded-xl px-2.5 py-1.5 outline-none"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">ترجمه مثال:</label>
                <input
                  type="text"
                  dir="rtl"
                  value={mergePreview.draft.exFa || ''}
                  onChange={e => setMergePreview({
                    ...mergePreview,
                    draft: { ...mergePreview.draft, exFa: e.target.value }
                  })}
                  className="w-full bg-card dark:bg-sunken border border-primary-300 dark:border-primary-700 rounded-xl px-2.5 py-1.5 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setMergePreview(null)}
                className="bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-3 py-1.5 rounded-xl text-sm font-semibold"
              >
                انصراف
              </button>
              <button
                onClick={handleConfirmMerge}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-1.5 rounded-xl text-sm font-bold shadow-sm transition"
              >
                ✓ تأیید و ثبت ادغام نهایی
              </button>
            </div>
          </div>
        )}

        {/* Groups List */}
        <div
          ref={listRef}
          onScroll={e => { scrollTopRef.current = e.currentTarget.scrollTop; }}
          className={embedded ? 'p-4 space-y-4' : 'p-4 overflow-y-auto flex-1 max-h-[58vh] space-y-4'}
        >
          {scanError ? (
            <div className="text-center py-10 text-red-600 text-sm">
              خطا در بررسی تکراری‌ها: {scanError}
            </div>
          ) : scanning ? (
            <div className="text-center py-12 text-muted text-sm">
              <span className="inline-block animate-spin">⏳</span> در حال بررسی {words.length} واژه…
            </div>
          ) : visibleGroups.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-sm">
              🎉 موردی برای نمایش یافت نشد. همهٔ واژگان متمایز و پاکیزه هستند!
            </div>
          ) : (
            visibleGroups.slice(0, shown).map(group => {
              const isMerging = mergingGroupId === group.id;
              return (
                <div
                  key={group.id}
                  className="bg-slate-50/70 dark:bg-sunken border border-line rounded-2xl p-4 space-y-3"
                >
                  {/* Group Header */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 dark:border-slate-800 pb-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-lg text-sm font-bold ${
                        group.type === 'exact' ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300' :
                        group.type === 'likely' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                        'bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-300'
                      }`}>
                        {group.type === 'exact' ? 'تکرار قطعی' : group.type === 'likely' ? 'تکرار احتمالی' : 'واژه‌های مشابه'}
                      </span>
                      <b className="text-sm md:text-base font-sans" dir="ltr">{group.title}</b>
                    </div>

                    <button
                      onClick={() => handleDismissGroup(group)}
                      className="text-sm font-bold px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {keepAllLabel(group.words.length)} (صرف‌نظر) ✕
                    </button>
                  </div>

                  <p className="text-sm text-muted">
                    {group.reason}
                  </p>

                  {/* Words inside group */}
                  <div className="space-y-2">
                    {group.words.map(w => (
                      <div
                        key={w.id}
                        className="bg-card border border-slate-200/70 dark:border-slate-800 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-sm"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2" dir="ltr">
                            {w.art && (
                              <span className={`px-1.5 py-0.2 rounded-lg font-bold text-sm ${
                                w.art === 'der' ? 'text-blue-600 dark:text-blue-400' :
                                isPluralWord(w) ? 'text-slate-500 dark:text-slate-400' :
 w.art === 'die' ? 'text-pink-600 dark:text-pink-400' :
                                'text-emerald-600 dark:text-emerald-400'
                              }`}>
                                {w.art}
                              </span>
                            )}
                            <span className="font-bold text-lg text-slate-900 dark:text-slate-100 font-sans">
                              {w.de}
                            </span>
                            <span className="text-slate-500" dir="rtl">
                              — {w.fa}
                            </span>
                          </div>
                          <div className="text-sm text-muted flex flex-wrap gap-2">
                            <span>دسته: {w.cat || 'بدون دسته'}</span>
                            <span>سطح: {w.lvl || '—'}</span>
                            <span>مرورها: {w.ok} درست / {w.bad} غلط</span>
                          </div>
                          {w.ex && (
                            <p className="text-sm text-slate-600 dark:text-slate-300 italic truncate" dir="ltr">
                              "{w.ex}"
                            </p>
                          )}
                        </div>

                        {/* Individual Word Actions */}
                        <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                          <button
                            onClick={() => setViewWordId(w.id)}
                            className="bg-primary-50 hover:bg-primary-100 text-primary-800 dark:bg-primary-950/60 dark:text-primary-300 border border-primary-200 dark:border-primary-800 px-2 py-1 rounded-lg text-sm font-bold transition"
                            title="مشاهدهٔ شناسنامهٔ کامل واژه"
                          >
                            <EyeOn /> مشاهده
                          </button>
                          <button
                            onClick={() => handlePickCanonical(w, group)}
                            className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-lg text-sm font-bold transition"
                            title="حفظ این مورد و حذف بقیه"
                          >
                            ⭐ انتخاب به‌عنوان اصل
                          </button>
                          <button
                            onClick={() => handleDeleteEntry(w, group)}
                            className="bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800 px-2 py-1 rounded-lg text-sm font-bold transition"
                            title="حذف این مورد"
                          >
                            🗑 حذف
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Group Action: AI Merge */}
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => handleStartAiMerge(group)}
                      disabled={isMerging}
                      className="bg-primary-solid text-white px-4 py-1.5 rounded-xl text-sm font-bold shadow-sm hover:opacity-95 disabled:opacity-40 transition flex items-center gap-1.5"
                    >
                      <span>{isMerging ? '⏳ در حال مقایسه و ادغام...' : '✨ ادغام هوشمند با هوش مصنوعی'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
          {!scanning && !scanError && visibleGroups.length > shown && (
            <button
              type="button"
              onClick={() => setShown(n => n + PAGE_SIZE)}
              className="w-full py-2.5 rounded-xl border border-line bg-card text-sm font-bold text-primary"
            >
              نمایش بیشتر ({visibleGroups.length - shown} گروه دیگر)
            </button>
          )}
        </div>
      </div>

      {viewWord && (!hidden || embedded) && (
        <WordDetailModal
          word={viewWord}
          onClose={() => setViewWordId(null)}
          onEdit={w => {
            setViewWordId(null);
            onEditWord?.(w);
          }}
          onDelete={w => onDeleteWord(w)}
          onImageChange={(w, img) => onImageChange?.(w, img)}
          onShowToast={onShowToast}
        />
      )}
    </div>
  );
};
