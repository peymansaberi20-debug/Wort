/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * GrammarAccordion.tsx — فهرست تب گرامر در دو صفحه
 *   صفحهٔ ۱: کاشی دسته‌ها  ←  صفحهٔ ۲: دکمه‌های انتخاب گروه + کاشی مبحث‌ها
 * هر کاشی مبحث دکمهٔ 🎮 دارد. دسته‌بندی از src/data/grammarCategories.ts می‌آید.
 */
import { BackButton } from './BackIcon';
import React, { useEffect, useRef, useState } from 'react';
import { GRAM_CATEGORIES, catWwTopics, isEmptyLeaf, type GramCategory, type GramLeaf } from '../data/grammarCategories';
import { navReport, useNavTarget } from '../utils/navBus';
import { leafGameCount, useWwTopicCounts } from './GrammarCategoryPage';

import { tileSpan } from './tileSpan';
const faNum = (n: number): string => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
const KEY = 'wb_gram_page_v2';
/** هم‌رنگ کاشی‌های صفحهٔ اول (styles/tiles.css) */
const COLORS = ['#163a70', '#b85a10', '#05506b', '#a4421f', '#2f6b35', '#8e1f2b'];

type Saved = { cat: string; groups: Record<string, string> };
const load = (): Saved => {
  try { const v = JSON.parse(sessionStorage.getItem(KEY) || ''); return { cat: v?.cat || '', groups: v?.groups || {} }; } catch { return { cat: '', groups: {} }; }
};
const findLeaf = (id?: string) => {
  for (const c of GRAM_CATEGORIES) for (const g of c.groups) if (g.tabs.some(t => t.id === id)) return { cat: c.id, group: g.id };
  return null;
};

interface Props {
  activeLeafId?: string;
  onOpenLeaf: (leaf: GramLeaf) => void;
  onOpenGames: (leaf: GramLeaf) => void;
  onOpenVideos: (leaf: GramLeaf) => void;
  onOpenCatGames: (cat: GramCategory) => void;
  lastLeafId?: string;
  /** صفحهٔ دوم (داخل دسته) باز است؟ */
  onPage?: (inCategory: boolean) => void;
}

export default function GrammarAccordion({ activeLeafId, onOpenLeaf, onOpenGames, onOpenVideos, onOpenCatGames, lastLeafId, onPage }: Props) {
  const counts = useWwTopicCounts();
  const [view, setView] = useState<Saved>(load);
  const top = useRef<HTMLDivElement>(null);
  const listScroll = useRef(0);
  const cat = GRAM_CATEGORIES.find(c => c.id === view.cat);

  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(view)); } catch { /* ignore */ }
    onPage?.(!!cat);
  }, [view]);

  const open = (catId: string, groupId?: string) => {
    setView(v => ({ cat: catId, groups: groupId ? { ...v.groups, [catId]: groupId } : v.groups }));
    navReport('gram', groupId ? `${catId}/${groupId}` : catId);
    window.setTimeout(() => top.current?.scrollIntoView({ block: 'start' }), 60);
  };
  const back = () => {
    setView(v => ({ ...v, cat: '' }));
    navReport('gram', '');
    window.setTimeout(() => window.scrollTo({ top: listScroll.current }), 60);
  };

  // برگشت از تمرین: همان دسته و گروه
  useEffect(() => {
    const at = findLeaf(activeLeafId);
    if (at) setView(v => ({ cat: at.cat, groups: { ...v.groups, [at.cat]: at.group } }));
  }, [activeLeafId]);

  // منوی درختی دسکتاپ
  useNavTarget('gram', value => {
    const [catId, groupId] = value.split('/');
    open(catId, groupId);
  });

  if (!cat) {
    return (
      <div className="wb-tiles">
        {GRAM_CATEGORIES.map((c, ci) => (
          <div key={c.id} style={{ '--span': tileSpan(ci, GRAM_CATEGORIES.length) } as React.CSSProperties}>
            <button onClick={() => { listScroll.current = window.scrollY; open(c.id); }} data-gram={c.id}
              className="wb-tile w-full h-full min-h-[7.5rem] p-3 flex flex-col justify-between gap-2 text-right active:scale-[.98]">
              <span className="w-full flex items-center justify-between">
                <span className="text-xl">{c.icon}</span>
                <span className="relative z-10 text-2xs font-bold bg-white/20 rounded-full px-2 py-0.5">{faNum(c.groups.reduce((a, g) => a + g.tabs.length, 0))}</span>
              </span>
              <span className="block">
                <b className="block text-sm font-extrabold leading-snug">{c.fa}</b>
                <span dir="ltr" className="block text-2xs text-white/85 text-right">{c.de}</span>
                <span className="block text-2xs leading-4 text-white/85 mt-1 line-clamp-2">{c.desc}</span>
              </span>
            </button>
          </div>
        ))}
      </div>
    );
  }

  const color = COLORS[GRAM_CATEGORIES.indexOf(cat) % COLORS.length];
  const wanted = view.groups[cat.id] || (findLeaf(lastLeafId)?.cat === cat.id ? findLeaf(lastLeafId)!.group : '');
  const group = cat.groups.find(g => g.id === wanted) || cat.groups[0];
  const tint = (p: number) => `color-mix(in srgb, ${color} ${p}%, transparent)`;

  return (
    <div ref={top} className="ex-drop space-y-3 scroll-mt-40">
      <div className="flex items-center gap-2 rounded-2xl p-2.5 text-white" style={{ background: color }}>
        <BackButton onClick={back} />
        <div className="min-w-0 flex-1 text-right">
          <b className="block text-sm font-extrabold">{cat.icon} {cat.fa}</b>
          <span className="block text-2xs text-white/85" dir="ltr">Grammatik › {cat.de}</span>
        </div>
      </div>

      {cat.groups.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {cat.groups.map(g => {
            const on = g.id === group.id;
            return (
              <button key={g.id} type="button" data-no-ico data-gram={`${cat.id}/${g.id}`} aria-pressed={on} onClick={() => { setView(v => ({ ...v, groups: { ...v.groups, [cat.id]: g.id } })); navReport('gram', `${cat.id}/${g.id}`); }}
                className="min-h-[2.5rem] px-3 !rounded-lg border text-xs font-bold"
                style={on ? { background: color, borderColor: color, color: '#fff' } : { borderColor: tint(40) }}>
                {g.fa} <span className="opacity-75">{faNum(g.tabs.length)}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
        {group.tabs.map(t => {
          const n = leafGameCount(t, counts);
          return (
            <div key={t.id} data-leaf-id={t.id} className="flex items-stretch gap-2 border-b border-line">
              <button type="button" data-no-ico onClick={() => onOpenLeaf(t)} className="flex-1 min-w-0 min-h-[3.5rem] py-2 flex items-center gap-2.5 text-right !border-0 !rounded-none !shadow-none">
                <span aria-hidden="true" className="w-1 self-stretch rounded-full flex-shrink-0" style={{ background: isEmptyLeaf(t) ? tint(25) : color }} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-sm font-bold text-ink leading-snug">{t.fa}{lastLeafId === t.id && <span className="text-2xs font-bold bg-primary-soft text-primary rounded-md px-1.5">آخرین</span>}</span>
                  <span className="block text-2xs leading-5 text-muted text-right" dir="ltr">{t.de}</span>
                </span>
                <span aria-hidden="true" className="text-muted">‹</span>
              </button>
              <button type="button" data-no-ico onClick={() => onOpenGames(t)} aria-label={`بازی و گرامر — ${t.fa}`}
                className="self-center min-w-[2.75rem] min-h-[2.5rem] rounded-lg text-2xs font-bold text-muted bg-card border border-line">🎮{n > 0 ? ` ${faNum(n)}` : ''}</button>
              <button type="button" data-no-ico onClick={() => onOpenVideos(t)} aria-label={`ویدیوی آموزشی — ${t.fa}`}
                className="self-center min-w-[2.75rem] min-h-[2.5rem] rounded-lg text-2xs font-bold text-muted bg-card border border-line">🎬</button>
            </div>
          );
        })}
      </div>

      {catWwTopics(cat).length > 0 && (
        <button type="button" data-no-ico onClick={() => onOpenCatGames(cat)}
          className="w-full min-h-[3rem] rounded-2xl bg-card border border-line px-3 text-xs font-bold text-muted flex items-center justify-between">
          <span>🎮 همهٔ بازی‌های این دسته</span>
          <span>{faNum(catWwTopics(cat).reduce((a, x) => a + (counts[x] || 0), 0))}</span>
        </button>
      )}
    </div>
  );
}
