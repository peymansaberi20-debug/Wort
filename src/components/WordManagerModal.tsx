import React, { useState, useMemo, useEffect } from 'react';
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
        ? 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-3xl w-full overflow-hidden flex flex-col text-right'
        : 'bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-3xl w-full max-w-3xl max-h-[92vh] overflow-hidden shadow-2xl flex flex-col text-right'}>
        {/* Header (standalone popup only — the vocabulary sub-tab provides its own uniform header; help lives in HelpModal 'manager') */}
        {!embedded && (
          <div dir="ltr" className="px-4 py-3 border-b border-[#dde1ea] dark:border-[#333b4a] flex items-center gap-2 bg-slate-50 dark:bg-[#141923]">
            <IconBtn onClick={onClose} title="خروج"><X size={18} className="text-red-500" /></IconBtn>
            <h3 dir="rtl" className="flex-1 text-right font-bold text-base md:text-lg text-slate-900 dark:text-slate-100">
              🗂 مدیریت و انتقال گروهی واژه‌ها
            </h3>
          </div>
        )}

        {/* Filters and Search Bar */}
        <div className="p-4 border-b border-[#dde1ea] dark:border-[#333b4a] space-y-3 bg-slate-50/40 dark:bg-slate-900/20">
          {onOpenCategoryManager && (
            <button onClick={onOpenCategoryManager} className="w-full bg-sky-50 hover:bg-sky-100 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-xl px-3 py-2.5 text-sm font-bold flex items-center justify-center gap-2">
              <span className="text-xl">📁</span> مدیریت دسته‌ها (افزودن، تغییر نام، حذف)
            </button>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd] mb-1">
                فیلتر بر اساس دسته:
              </label>
              <select
                value={srcCat}
                onChange={e => setSrcCat(e.target.value)}
                className="w-full bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-xs md:text-sm outline-none"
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
              <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd] mb-1">
                مرتب‌سازی: <span className="text-[#1f5fbf] dark:text-[#7fb0ff]">{SORT_LABELS[sortKey]}</span>
              </label>
              <select
                value={sortKey}
                onChange={e => setSortKey(e.target.value as SortKey)}
                aria-label="مرتب‌سازی فهرست"
                className="w-full bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-xs md:text-sm outline-none"
              >
                {(Object.keys(SORT_LABELS) as SortKey[])
                  .filter(k => anyTimestamp || (k !== 'newest' && k !== 'oldest'))
                  .map(k => (
                    <option key={k} value={k}>{SORT_LABELS[k]}</option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#5d6676] dark:text-[#a3adbd] mb-1">
                جستجوی واژه:
              </label>
              <input
                type="text"
                placeholder="جستجو به آلمانی یا فارسی..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-2 text-xs md:text-sm outline-none"
              />
            </div>
          </div>

          {/* Quick Selection Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex items-center gap-2">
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
            </div>
            <span className="font-bold text-[#1f5fbf] dark:text-[#7fb0ff]">
              {selectedIds.size} واژه انتخاب شده
            </span>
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
                      ? 'bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelect(w.id)}
                      className="w-4 h-4 rounded text-[#1f5fbf] flex-shrink-0"
                    />
                    <div className="flex items-baseline gap-2" dir="ltr">
                      {w.art && (
                        <span className={`text-xs font-bold ${
                          w.art === 'der' ? 'text-blue-600 dark:text-blue-400' :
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
                    {w.fa && shownFa.has(w.id) && (
                      <span className="text-xs text-[#5d6676] dark:text-[#a3adbd] truncate max-w-xs">
                        — {w.fa}
                      </span>
                    )}
                  </div>
                  {(() => {
                    const c = splitCategoryName(w.cat || 'بدون دسته');
                    return (
                      <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 text-[11px] leading-4 px-2 py-1 rounded-xl flex-shrink-0 max-w-[7.5rem] text-center">
                        <span className="block" dir="rtl">{c.fa}</span>
                        {c.de && <span className="block text-[10px] opacity-80" dir="ltr">{c.de}</span>}
                      </span>
                    );
                  })()}
                </label>
              );
            })
          )}
        </div>

        {/* Action Bar at Bottom */}
        <div className="p-4 border-t border-[#dde1ea] dark:border-[#333b4a] bg-slate-50 dark:bg-[#141923] space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
            <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <label className="text-xs font-bold text-[#5d6676] flex-shrink-0">
                انتقال به دستهٔ:
              </label>
              <select
                value={targetCat}
                onChange={e => setTargetCat(e.target.value)}
                className="bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-1.5 text-xs md:text-sm flex-1 outline-none"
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
                  className="bg-white dark:bg-[#1b2029] border border-[#dde1ea] dark:border-[#333b4a] rounded-xl px-3 py-1.5 text-xs md:text-sm flex-1 outline-none"
                />
              )}

              <button
                onClick={handleMove}
                disabled={selectedIds.size === 0 || !targetCat}
                className="bg-gradient-to-r from-[#1f5fbf] to-[#6b4fd8] text-white px-4 py-1.5 rounded-xl font-bold text-xs md:text-sm disabled:opacity-40 transition"
              >
                انتقال ({selectedIds.size})
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              {onBatchFull && (
                <button
                  onClick={handleFull}
                  disabled={selectedIds.size === 0}
                  className="bg-blue-50 text-blue-600 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 px-3 py-1.5 rounded-xl text-xs md:text-sm font-bold disabled:opacity-40 transition flex items-center justify-center gap-1"
                >
                  <span>✨ تکمیل کامل</span>
                </button>
              )}
              {onBatchMid && (
                <button
                  onClick={handleMid}
                  disabled={selectedIds.size === 0}
                  className="bg-indigo-50 text-indigo-600 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300 px-3 py-1.5 rounded-xl text-xs md:text-sm font-bold disabled:opacity-40 transition flex items-center justify-center gap-1"
                >
                  <span>⚡ تکمیل نیمه</span>
                </button>
              )}
              <button
                onClick={handleDelete}
                disabled={selectedIds.size === 0}
                className="bg-red-50 text-red-600 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-300 px-3.5 py-1.5 rounded-xl text-xs md:text-sm font-bold disabled:opacity-40 transition flex items-center justify-center gap-1.5"
              >
                <span>🗑 حذف انتخاب‌شده‌ها</span>
                <span>({selectedIds.size})</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
