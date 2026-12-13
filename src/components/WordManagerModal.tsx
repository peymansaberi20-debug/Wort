import { isPluralWord } from '../utils/pluralWord';
import { setVip } from './VipStar';
import React, { useState, useMemo, useEffect } from 'react';
import { CompletionIcon, COMPLETION_BTN } from './CompletionIcon';
import { isMidFilled } from '../utils/completion';
import { SORT_LABELS, SortKey, hasTimestamp, sortWords, splitCategoryName } from '../utils/wordSort';
import { Word } from '../types';
import { getCategories, resolveCat } from '../utils/storage';
import { IconBtn } from './IconBtn';
import { X, Eye, EyeOff } from 'lucide-react';

interface WordManagerModalProps {
  words: Word[];
  onClose: () => void;
  onMoveWords: (wordIds: string[], targetCategory: string) => void;
  onBatchDelete: (wordIds: string[]) => void;
  onBatchFull?: (wordIds: string[]) => void;
  onBatchMid?: (wordIds: string[]) => void;
  onOpenDuplicateDetector?: () => void;
  onOpenQualityControl?: () => void;
  onOpenCategoryManager?: () => void;
  qualityIssueCount?: number;
  /** inside the vocabulary sub-tab: no overlay, no own header (the tab provides it) */
  embedded?: boolean;
}
export const WordManagerModal: React.FC<WordManagerModalProps> = ({
  words,
  onClose,
  onMoveWords,
  onBatchDelete,
  onBatchFull,
  onBatchMid,
  onOpenDuplicateDetector,
  onOpenQualityControl,
  onOpenCategoryManager,
  qualityIssueCount = 0,
  embedded
}) => {
  const [srcCat, setSrcCat] = useState<string>('*'); // default: all words!
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [targetCat, setTargetCat] = useState<string>('');
  const [newCatName, setNewCatName] = useState<string>('');
  const [sortKey, setSortKey] = useState<SortKey>('cat');
  // ترجمه به‌صورت پیش‌فرض پنهان است؛ با آیکون چشمِ هر واژه همان‌جا نشان داده/پنهان می‌شود (چیدمان ردیف تغییر نمی‌کند)
  const [shownFa, setShownFa] = useState<Set<string>>(() => new Set());
  const toggleFa = (id: string, e: React.MouseEvent) => {
    e.preventDefault();   // ردیف یک <label> است؛ نباید انتخاب/عدم‌انتخاب واژه را تغییر دهد
    e.stopPropagation();
    setShownFa(prev => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  };

  const categories = useMemo(() => getCategories(words), [words]);

  // Drop IDs only after the corresponding records are actually gone; canceling confirmation preserves selection.
  useEffect(() => {
    const existingIds = new Set(words.map(word => word.id));
    setSelectedIds(prev => {
      const next = new Set(Array.from(prev).filter(id => existingIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [words]);

  // Filtered words
  const filteredWords = useMemo(() => {
    const visible = words
      .filter(w => {
        const matchesCategory =
          srcCat === '*' ||
          (srcCat === '__none' ? !w.cat : w.cat === srcCat);
        const matchesQuery =
          !searchQuery.trim() ||
          (w.de + ' ' + w.fa).toLowerCase().includes(searchQuery.trim().toLowerCase());
        return matchesCategory && matchesQuery;
      });
    // sorting works on a copy: the stored vocabulary order is never changed
    return sortWords(visible, sortKey);
  }, [words, srcCat, searchQuery, sortKey]);
  const anyTimestamp = useMemo(() => words.some(hasTimestamp), [words]);

  // نمایش/پنهان‌کردن ترجمهٔ همهٔ واژه‌های فهرست فعلی
  const withFa = filteredWords.filter(w => w.fa);
  const allFaShown = withFa.length > 0 && withFa.every(w => shownFa.has(w.id));
  const toggleAllFa = () => {
    setShownFa(prev => {
      const next = new Set(prev);
      withFa.forEach(w => { if (allFaShown) next.delete(w.id); else next.add(w.id); });
      return next;
    });
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      filteredWords.forEach(w => next.add(w.id));
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleMove = () => {
    if (selectedIds.size === 0) return;
    let finalCat = targetCat;
    if (targetCat === '__new') {
      const resolved = resolveCat(newCatName, words);
      if (!resolved) {
        alert('لطفاً نام دسته جدید را وارد کنید.');
        return;
      }
      finalCat = resolved;
    } else if (targetCat === '__none') {
      finalCat = '';
    } else if (!targetCat) {
      alert('لطفاً دسته مقصد را انتخاب کنید.');
      return;
    }

    onMoveWords(Array.from(selectedIds), finalCat);
    setSelectedIds(new Set());
    setTargetCat('');
    setNewCatName('');
  };

  const handleDelete = () => {
    if (selectedIds.size === 0) return;
    onBatchDelete(Array.from(selectedIds));
  };
  
  const handleFull = () => {
    if (selectedIds.size === 0 || !onBatchFull) return;
    onBatchFull(Array.from(selectedIds));
  };

  const handleMid = () => {
    if (selectedIds.size === 0 || !onBatchMid) return;
    onBatchMid(Array.from(selectedIds));
  };
  
  return (
    <div
      className={embedded ? '' : 'fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 overflow-y-auto'}
      onClick={e => {
        if (!embedded && e.target === e.currentTarget) onClose();
      }}
    >
      <div className={embedded
        ? 'bg-card border border-line rounded-2xl w-full overflow-hidden flex flex-col text-right'
        : 'bg-card border border-line rounded-2xl w-full max-w-3xl max-h-[92vh] overflow-hidden shadow-lg flex flex-col text-right'}>
        {/* Header (standalone popup only — the vocabulary sub-tab provides its own uniform header; help lives in HelpModal 'manager') */}
        {!embedded && (
          <div dir="ltr" className="px-4 py-3 border-b border-line flex items-center gap-2 bg-slate-50 dark:bg-sunken">
            <IconBtn onClick={onClose} title="خروج"><X size={18} className="text-red-500" /></IconBtn>
            <h3 dir="rtl" className="flex-1 text-right font-bold text-base md:text-lg text-slate-900 dark:text-slate-100">
              🗂 مدیریت و انتقال گروهی واژه‌ها
            </h3>
          </div>
        )}

        {/* Filters and Search Bar */}
        <div className="p-4 border-b border-line space-y-3 bg-slate-50/40 dark:bg-slate-900/20">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-muted mb-1">
                فیلتر بر اساس دسته:
              </label>
              <select
                value={srcCat}
                onChange={e => setSrcCat(e.target.value)}
                className="w-full bg-card border border-line rounded-xl px-3 py-2 text-xs md:text-sm outline-none"
              >
                <option value="*">همهٔ واژه‌ها ({words.length} واژه)</option>
                {categories.map(([c, n]) => (
                  <option key={c} value={c}>
                    {c} ({n} واژه)
                  </option>
                ))}
                <option value="__none">
                  بدون دسته ({words.filter(w => !w.cat).length} واژه)
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted mb-1">
                مرتب‌سازی: <span className="text-primary">{SORT_LABELS[sortKey]}</span>
              </label>
              <select
                value={sortKey}
                onChange={e => setSortKey(e.target.value as SortKey)}
                aria-label="مرتب‌سازی فهرست"
                className="w-full bg-card border border-line rounded-xl px-3 py-2 text-xs md:text-sm outline-none"
              >
                {(Object.keys(SORT_LABELS) as SortKey[])
                  .filter(k => anyTimestamp || (k !== 'newest' && k !== 'oldest'))
                  .map(k => (
                    <option key={k} value={k}>{SORT_LABELS[k]}</option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-muted mb-1">
                جستجوی واژه:
              </label>
              <input
                type="text"
                placeholder="جستجو به آلمانی یا فارسی..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-card border border-line rounded-xl px-3 py-2 text-xs md:text-sm outline-none"
              />
            </div>
          </div>

          {/* Quick Selection Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={selectAllVisible}
                className="bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 px-3 py-1 rounded-lg font-medium transition"
              >
                ☑️ انتخاب همه ({filteredWords.length})
              </button>
              <button
                onClick={clearSelection}
                className="bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 px-3 py-1 rounded-lg font-medium transition"
              >
                ⬜ لغو انتخاب
              </button>
              <button
                type="button"
                onClick={toggleAllFa}
                disabled={withFa.length === 0}
                aria-pressed={allFaShown}
                className="bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 px-3 py-1 rounded-lg font-medium transition disabled:opacity-40 flex items-center gap-1"
              >
                {allFaShown ? <EyeOff size={14} /> : <Eye size={14} />}
                {allFaShown ? 'پنهان‌کردن ترجمه‌ها' : 'نمایش همهٔ ترجمه‌ها'}
              </button>
            </div>
            <span className="font-bold text-primary">
              {selectedIds.size} واژه انتخاب شده
            </span>
            {selectedIds.size > 0 && (
              <span className="flex gap-2">
                <button type="button" onClick={() => setVip(Array.from(selectedIds), true)} className="font-bold text-amber-600">★ حیاتی</button>
                <button type="button" onClick={() => setVip(Array.from(selectedIds), false)} className="font-bold text-slate-500">☆ برداشتن</button>
              </span>
            )}
          </div>
        </div>

        {/* Word Table / List */}
        <div className="p-4 overflow-y-auto flex-1 max-h-[46vh] space-y-1.5 divide-y divide-slate-100 dark:divide-slate-800">
          {filteredWords.length === 0 ? (
            <p className="text-center py-10 text-slate-400 text-sm">هیچ واژه‌ای با این مشخصات یافت نشد.</p>
          ) : (
            filteredWords.map(w => {
              const isChecked = selectedIds.has(w.id);
              return (
                <label
                  key={w.id}
                  className={`flex items-center justify-between gap-3 p-2.5 rounded-xl cursor-pointer transition select-none ${
                    isChecked
                      ? 'bg-primary-50/80 dark:bg-primary-950/40 border border-primary-200 dark:border-primary-900'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelect(w.id)}
                      className="w-4 h-4 rounded-lg text-primary flex-shrink-0"
                    />
                    <div className="flex flex-col items-start gap-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 max-w-full">
                        <div className="flex items-baseline gap-2 min-w-0 break-words" dir="ltr">
                          {w.art && (
                            <span className={`text-xs font-bold ${
                              w.art === 'der' ? 'text-blue-600 dark:text-blue-400' :
                              isPluralWord(w) ? 'text-slate-500 dark:text-slate-400' :
 w.art === 'die' ? 'text-pink-600 dark:text-pink-400' :
                              'text-emerald-600 dark:text-emerald-400'
                            }`}>
                              {w.art}
                            </span>
                          )}
                          <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                            {w.de}
                          </span>
                        </div>
                        {w.fa && (
                          <button
                            type="button"
                            onClick={e => toggleFa(w.id, e)}
                            aria-label={shownFa.has(w.id) ? 'پنهان‌کردن ترجمه' : 'نمایش ترجمه'}
                            title={shownFa.has(w.id) ? 'پنهان‌کردن ترجمه' : 'نمایش ترجمه'}
                            className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 text-slate-500 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700 transition"
                          >
                            {shownFa.has(w.id) ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        )}
                      </div>
                      {w.fa && shownFa.has(w.id) && (
                        <span dir="rtl" className="block max-w-full text-right text-xs leading-5 text-muted break-words">
                          {w.fa}
                        </span>
                      )}
                    </div>
                  </div>
                  {(() => {
                    const c = splitCategoryName(w.cat || 'بدون دسته');
                    return (
                      <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-2xs leading-4 px-2 py-1 rounded-xl flex-shrink-0 max-w-[7.5rem] text-center">
                        <span className="block" dir="rtl">{c.fa}</span>
                        {c.de && <span className="block text-2xs opacity-80" dir="ltr">{c.de}</span>}
                      </span>
                    );
                  })()}
                </label>
              );
            })
          )}
        </div>

        {/* Action Bar at Bottom */}
        <div className="p-4 border-t border-line bg-slate-50 dark:bg-sunken space-y-3">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <label className="text-xs font-bold text-muted flex-shrink-0">
                انتقال به دستهٔ:
              </label>
              <select
                value={targetCat}
                onChange={e => setTargetCat(e.target.value)}
                className="bg-card border border-line rounded-xl px-3 py-1.5 text-xs md:text-sm flex-1 outline-none"
              >
                <option value="">— انتخاب دسته مقصد —</option>
                {categories.map(([c, n]) => (
                  <option key={c} value={c}>
                    {c} ({n} واژه)
                  </option>
                ))}
                <option value="__none">بدون دسته</option>
                <option value="__new">➕ دستهٔ جدید…</option>
              </select>

              {targetCat === '__new' && (
                <input
                  type="text"
                  placeholder="نام دسته جدید..."
                  value={newCatName}
                  onChange={e => setNewCatName(e.target.value)}
                  className="bg-card border border-line rounded-xl px-3 py-1.5 text-xs md:text-sm flex-1 outline-none"
                />
              )}

              <button
                onClick={handleMove}
                disabled={selectedIds.size === 0 || !targetCat}
                className="bg-primary-solid text-white px-4 py-1.5 rounded-xl font-bold text-xs md:text-sm disabled:opacity-40 transition"
              >
                انتقال ({selectedIds.size})
              </button>
            </div>

            {(onBatchFull || onBatchMid) && (
            /* دو دکمهٔ تکمیل: هم‌اندازه، در یک خط کامل، هم‌رنگ دکمه‌های پروفایل/فرم واژه */
            <div className={`grid gap-2 w-full ${onBatchFull && onBatchMid ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {onBatchMid && (
                <button
                  onClick={handleMid}
                  disabled={!words.some(w => selectedIds.has(w.id) && !isMidFilled(w))}
                  className={`${COMPLETION_BTN.mid} h-11 px-2 rounded-xl text-xs md:text-sm font-bold shadow-sm disabled:opacity-40 transition flex items-center justify-center gap-1 whitespace-nowrap`}
                >
                  <CompletionIcon depth="mid" />
                  <span>تکمیل نیمه</span>
                </button>
              )}
              {onBatchFull && (
                <button
                  onClick={handleFull}
                  disabled={selectedIds.size === 0}
                  className={`${COMPLETION_BTN.full} h-11 px-2 rounded-xl text-xs md:text-sm font-bold shadow-sm disabled:opacity-40 transition flex items-center justify-center gap-1 whitespace-nowrap`}
                >
                  <CompletionIcon depth="full" />
                  <span>تکمیل کامل</span>
                </button>
              )}
            </div>
            )}
              <button
                onClick={handleDelete}
                disabled={selectedIds.size === 0}
                className="bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-300 w-full h-10 px-3.5 rounded-xl text-xs md:text-sm font-bold disabled:opacity-40 transition flex items-center justify-center gap-1.5"
              >
                <span>🗑 حذف انتخاب‌شده‌ها</span>
                <span>({selectedIds.size})</span>
              </button>
          </div>
        </div>
      </div>
    </div>
  );
};
