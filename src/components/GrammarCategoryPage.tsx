/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * GrammarCategoryPage.tsx — صفحهٔ یک دستهٔ گرامر: گروه‌های جمع‌شونده + تب‌ها (فارسی و آلمانی)
 *   • تب با تمرین  → با کلیک همان تمرین باز می‌شود؛ اگر موضوع بازی دارد، دکمهٔ 🎮 کنارش هست.
 *   • تب خالی      → با کلیک فهرست بازی‌های ذخیره‌شدهٔ «بازی و گرامر» همان موضوع باز می‌شود.
 * دسته‌بندی از src/data/grammarCategories.ts می‌آید؛ این فایل فقط نمایش است.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { wwLoad, wwSubscribe, type WwData } from '../utils/wordwallStore';
import { catLeaves, catWwTopics, isEmptyLeaf, isMappedWwTopic, leafTopic, type GramCategory, type GramLeaf } from '../data/grammarCategories';

const faNum = (n: number): string => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);

/** تعداد بازی‌های ذخیره‌شده بر اساس نام موضوع (از همان ذخیره‌سازی مشترک) */
export function useWwTopicCounts(): Record<string, number> {
  const [data, setData] = useState<WwData>({});
  useEffect(() => {
    let alive = true;
    const load = () => wwLoad().then(d => { if (alive) setData(d); }).catch(() => { /* ignore */ });
    load();
    const off = wwSubscribe(load);
    return () => { alive = false; off(); };
  }, []);
  return useMemo(() => {
    const out: Record<string, number> = {};
    for (const [key, items] of Object.entries(data)) {
      const name = key.split('|')[1];
      if (name) out[name] = (out[name] || 0) + (items?.length || 0);
    }
    return out;
  }, [data]);
}

/** شمار بازی‌های یک تب */
export const leafGameCount = (leaf: GramLeaf, counts: Record<string, number>): number =>
  leaf.rest
    ? Object.entries(counts).filter(([n]) => !isMappedWwTopic(n)).reduce((a, [, c]) => a + c, 0)
    : Array.from(new Set([...(leaf.ww || []), leafTopic(leaf)])).reduce((a, n) => a + (counts[n] || 0), 0);

interface Props {
  cat: GramCategory;
  /** شناسهٔ تب فعال (تمرین باز) برای هایلایت */
  activeLeafId?: string;
  onBack: () => void;
  onOpenLeaf: (leaf: GramLeaf) => void;
  /** leaf = null ⇒ بازی‌های کل دسته */
  onOpenGames: (leaf: GramLeaf | null) => void;
}

export default function GrammarCategoryPage({ cat, activeLeafId, onBack, onOpenLeaf, onOpenGames }: Props) {
  const counts = useWwTopicCounts();
  const total = catLeaves(cat).length;
  const [open, setOpen] = useState<Set<string>>(() => {
    const activeGroup = cat.groups.find(g => g.tabs.some(t => t.id === activeLeafId));
    if (total <= 8) return new Set(cat.groups.map(g => g.id));
    return new Set(activeGroup ? [activeGroup.id] : []);
  });
  const toggle = (id: string) => setOpen(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allGames = catWwTopics(cat).reduce((a, n) => a + (counts[n] || 0), 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <button data-back onClick={onBack} className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-sm font-bold">→ همهٔ دسته‌ها</button>
        <b className="text-sm text-muted text-left">
          {cat.icon} {cat.fa} <span dir="ltr" className="font-sans text-2xs font-semibold">· {cat.de}</span>
        </b>
      </div>

      {cat.groups.map(g => {
        const isOpen = open.has(g.id);
        return (
          <div key={g.id} className="bg-card border border-line rounded-2xl shadow-sm overflow-hidden">
            <button onClick={() => toggle(g.id)} aria-expanded={isOpen} className="w-full flex items-center gap-2.5 p-3 text-right">
              <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg flex-shrink-0">{g.icon}</span>
              <div className="min-w-0 flex-1">
                <b className="text-sm font-bold block leading-snug text-slate-900 dark:text-slate-100">{g.fa}</b>
                <span className="text-2xs leading-5 text-muted block font-sans" dir="ltr">{g.de}</span>
              </div>
              <span className="text-2xs font-bold text-muted bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-0.5 flex-shrink-0">{faNum(g.tabs.length)}</span>
              <span className={`text-slate-400 text-base flex-shrink-0 transition-transform ${isOpen ? 'rotate-90' : '-rotate-90'}`}>›</span>
            </button>
            {isOpen && (
              <div className="px-2 pb-2 space-y-1.5">
                {g.tabs.map(t => {
                  const empty = isEmptyLeaf(t);
                  const n = leafGameCount(t, counts);
                  const isActive = activeLeafId === t.id;
                  const hasGames = !!t.rest || !!t.ww?.length;
                  return (
                    <div key={t.id} className="flex items-stretch gap-1.5">
                      <button
                        onClick={() => (empty ? onOpenGames(t) : onOpenLeaf(t))}
                        className={`flex-1 min-w-0 text-right rounded-xl px-3 py-2 transition ${isActive
                          ? 'bg-primary-solid text-white shadow-md'
                          : empty
                            ? 'border border-dashed border-line text-muted hover:bg-slate-100 dark:hover:bg-slate-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'}`}
                      >
                        <span className="block text-xs font-bold leading-snug">{t.fa}</span>
                        <span className={`block text-2xs font-sans leading-5 ${isActive ? 'text-white/80' : 'text-muted'}`} dir="ltr">{t.de}</span>
                      </button>
                      {hasGames && (
                        <button
                          onClick={() => onOpenGames(t)}
                          aria-label="بازی و گرامر"
                          title="بازی و گرامر"
                          className="flex-shrink-0 min-w-[3rem] rounded-xl bg-slate-100 dark:bg-slate-800 text-2xs font-bold text-muted hover:bg-slate-200 dark:hover:bg-slate-700 px-2"
                        >🎮 {faNum(n)}</button>
                      )}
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
          onClick={() => onOpenGames(null)}
          className="w-full rounded-xl border border-line bg-card px-3 py-2.5 text-xs font-bold text-muted hover:border-primary transition flex items-center justify-between"
        >
          <span>🎮 همهٔ بازی‌های این دسته</span>
          <span>{faNum(allGames)}</span>
        </button>
      )}
    </div>
  );
}
