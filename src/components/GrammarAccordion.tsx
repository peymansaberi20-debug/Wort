/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * GrammarAccordion.tsx — فهرست تب گرامر به‌صورت اکاردئونی و پله‌کانی
 *   دسته ← (باز می‌شود) گروه‌ها ← (باز می‌شود) تب‌ها
 * هر سطح کمی جلوتر (پله‌کانی) از سطح بالاتر است و همه در همین صفحه باز می‌شوند، نه در تب جدید.
 * جلوی هر تب آیکون 🎮 هست (حتی اگر بازی ندارد) که پنجرهٔ بازی‌های همان تب را باز می‌کند.
 * دسته‌بندی از src/data/grammarCategories.ts می‌آید؛ این فایل فقط نمایش است.
 */
import React, { useEffect, useState } from 'react';
import { GRAM_CATEGORIES, catWwTopics, isEmptyLeaf, type GramCategory, type GramLeaf } from '../data/grammarCategories';
import { navReport, useNavTarget } from '../utils/navBus';
import { leafGameCount, useWwTopicCounts } from './GrammarCategoryPage';

const faNum = (n: number): string => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const KEY = 'wb_gram_acc_v1';

const loadOpen = (): { cats: string[]; groups: string[] } => {
  try { const v = JSON.parse(sessionStorage.getItem(KEY) || ''); return { cats: Array.isArray(v?.cats) ? v.cats : [], groups: Array.isArray(v?.groups) ? v.groups : [] }; } catch { return { cats: [], groups: [] }; }
};

interface Props {
  /** شناسهٔ تبِ در حال اجرا — دسته و گروه آن خودکار باز می‌شوند و تب هایلایت می‌شود */
  activeLeafId?: string;
  onOpenLeaf: (leaf: GramLeaf) => void;
  /** آیکون 🎮 جلوی تب */
  onOpenGames: (leaf: GramLeaf) => void;
  /** بازی‌های کل یک دسته */
  onOpenCatGames: (cat: GramCategory) => void;
  /** آخرین تبی که از این فهرست باز شده — نشان «آخرین» می‌گیرد و مسیرش باز می‌شود */
  lastLeafId?: string;
}

export default function GrammarAccordion({ activeLeafId, onOpenLeaf, onOpenGames, onOpenCatGames, lastLeafId }: Props) {
  const counts = useWwTopicCounts();
  const [openCats, setOpenCats] = useState<Set<string>>(() => new Set(loadOpen().cats));
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set(loadOpen().groups));

  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ cats: [...openCats], groups: [...openGroups] })); } catch { /* ignore */ }
  }, [openCats, openGroups]);

  // وقتی تمرینی باز است، دسته و گروه همان تمرین هنگام برگشت باز بمانند
  useEffect(() => {
    if (!activeLeafId) return;
    for (const c of GRAM_CATEGORIES) for (const g of c.groups) {
      if (g.tabs.some(t => t.id === activeLeafId)) {
        setOpenCats(p => (p.has(c.id) ? p : new Set(p).add(c.id)));
        setOpenGroups(p => (p.has(`${c.id}/${g.id}`) ? p : new Set(p).add(`${c.id}/${g.id}`)));
      }
    }
  }, [activeLeafId]);

  // مسیر آخرین تب باز‌شده (در نشست تازه هم) باز می‌شود تا جایت را پیدا کنی
  useEffect(() => {
    if (!lastLeafId) return;
    for (const c of GRAM_CATEGORIES) for (const g of c.groups) {
      if (g.tabs.some(t => t.id === lastLeafId)) {
        setOpenCats(p => (p.has(c.id) ? p : new Set(p).add(c.id)));
        setOpenGroups(p => (p.has(`${c.id}/${g.id}`) ? p : new Set(p).add(`${c.id}/${g.id}`)));
      }
    }
  }, [lastLeafId]);

  // منوی درختی دسکتاپ: باز کردن دسته/گروه خواسته‌شده و رساندن آن جلوی چشم
  useNavTarget('gram', value => {
    const [catId, groupId] = value.split('/');
    setOpenCats(p => new Set(p).add(catId));
    if (groupId) setOpenGroups(p => new Set(p).add(value));
    navReport('gram', value);
    window.setTimeout(() => document.querySelector(`[data-gram="${value}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
  });

  const flip = (set: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) =>
    set(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="space-y-3">
      {GRAM_CATEGORIES.map((cat, ci) => {
        const catOpen = openCats.has(cat.id);
        const catGames = catWwTopics(cat).reduce((a, n) => a + (counts[n] || 0), 0);
        return (
          <div key={cat.id} className="ex-rise space-y-1.5" style={{ '--d': `${Math.min(ci, 8) * 40}ms` } as React.CSSProperties}>
            {/* سطح ۱: دسته */}
            <button
              onClick={() => { flip(setOpenCats, cat.id); navReport('gram', catOpen ? '' : cat.id); }}
              data-gram={cat.id}
              aria-expanded={catOpen}
              className={`group w-full bg-card border rounded-xl p-3 hover:border-primary transition-all duration-200 active:scale-[.985] flex items-center gap-2.5 text-right ${catOpen ? 'border-primary shadow-md' : 'border-line shadow-sm'}`}
            >
              <span className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl flex-shrink-0 transition-transform duration-200 group-hover:scale-110 ${catOpen ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`}>{cat.icon}</span>
              <div className="min-w-0 flex-1">
                <b className="text-sm font-bold text-slate-900 dark:text-slate-100 block leading-snug">{cat.fa} <span dir="ltr" className="font-sans text-2xs font-semibold text-muted">· {cat.de}</span></b>
                <span className="text-2xs leading-5 text-muted block mt-0.5">{cat.desc}</span>
              </div>
              <span className="text-2xs font-bold text-muted bg-sunken rounded-lg px-2 py-0.5 flex-shrink-0">{faNum(cat.groups.reduce((a, g) => a + g.tabs.length, 0))}</span>
              <span className={`text-slate-400 text-base flex-shrink-0 transition-transform duration-200 ${catOpen ? 'rotate-90' : '-rotate-90'}`}>›</span>
            </button>

            {catOpen && (
              <div className="ex-drop ms-3 ps-2 border-s-2 border-primary/30 space-y-1.5">
                {cat.groups.map(g => {
                  const gid = `${cat.id}/${g.id}`;
                  const gOpen = openGroups.has(gid);
                  return (
                    <div key={g.id} className="space-y-1.5">
                      {/* سطح ۲: گروه */}
                      <button
                        onClick={() => { flip(setOpenGroups, gid); navReport('gram', gOpen ? cat.id : gid); }}
                        data-gram={gid}
                        aria-expanded={gOpen}
                        className={`w-full bg-card border rounded-xl p-2.5 hover:border-primary transition flex items-center gap-2.5 text-right ${gOpen ? 'border-primary' : 'border-line'}`}
                      >
                        <span className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-base flex-shrink-0">{g.icon}</span>
                        <div className="min-w-0 flex-1">
                          <b className="text-xs font-bold block leading-snug text-slate-900 dark:text-slate-100">{g.fa}</b>
                          <span className="text-2xs leading-5 text-muted block font-sans" dir="ltr">{g.de}</span>
                        </div>
                        <span className="text-2xs font-bold text-muted bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-0.5 flex-shrink-0">{faNum(g.tabs.length)}</span>
                        <span className={`text-slate-400 text-base flex-shrink-0 transition-transform ${gOpen ? 'rotate-90' : '-rotate-90'}`}>›</span>
                      </button>

                      {gOpen && (
                        <div className="ex-drop ms-3 ps-2 border-s-2 border-primary/30 space-y-1.5">
                          {g.tabs.map(t => {
                            const empty = isEmptyLeaf(t);
                            const isActive = activeLeafId === t.id;
                            const n = leafGameCount(t, counts);
                            return (
                              /* سطح ۳: تب + آیکون بازی */
                              <div key={t.id} data-leaf-id={t.id} className="flex items-stretch gap-1.5">
                                <button
                                  onClick={() => onOpenLeaf(t)}
                                  className={`flex-1 min-w-0 text-right rounded-xl px-3 py-2 transition ${isActive
                                    ? 'bg-primary-solid text-white shadow-md'
                                    : empty
                                      ? 'border border-dashed border-line text-muted hover:bg-slate-100 dark:hover:bg-slate-800'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                                >
                                  <span className="flex items-center gap-1.5 text-xs font-bold leading-snug">{t.fa}{!isActive && lastLeafId === t.id && <span className="ex-ring text-2xs font-bold bg-primary-soft text-primary rounded-lg px-1.5">آخرین</span>}</span>
                                  <span className={`block text-2xs font-sans leading-5 ${isActive ? 'text-white/80' : 'text-muted'}`} dir="ltr">{t.de}</span>
                                </button>
                                <button
                                  onClick={() => onOpenGames(t)}
                                  aria-label="بازی و گرامر"
                                  title="بازی و گرامر"
                                  className="flex-shrink-0 min-w-[3rem] rounded-xl bg-slate-100 dark:bg-slate-800 text-2xs font-bold text-muted hover:bg-slate-200 dark:hover:bg-slate-700 px-2"
                                >🎮{n > 0 ? ` ${faNum(n)}` : ''}</button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}

                {catWwTopics(cat).length > 0 && (
                  <button
                    onClick={() => onOpenCatGames(cat)}
                    className="w-full rounded-xl border border-line bg-card px-3 py-2 text-2xs font-bold text-muted hover:border-primary transition flex items-center justify-between"
                  >
                    <span>🎮 همهٔ بازی‌های این دسته</span>
                    <span>{faNum(catGames)}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
