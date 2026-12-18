/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * GrammarSearchBox.tsx — باکس جستجو در صفحهٔ اول تب گرامر
 *   موضوع را بنویس (فارسی یا آلمانی)؛ تمرین‌های مربوطه و نزدیک به آن فهرست می‌شوند و با کلیک باز می‌شوند.
 *   علاوه بر تب‌ها، عنوان بازی‌های ذخیره‌شدهٔ «بازی و گرامر» هم جستجو می‌شود.
 */
import { useScrollReleaseAfter } from '../utils/scrollRelease';
import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { wwLoad, wwSubscribe, type WwData } from '../utils/wordwallStore';
import { ALL_LEAVES, isEmptyLeaf, searchGrammar, wwTitleMatches, type GramHit } from '../data/grammarCategories';

import { ModalBackdrop } from './ModalBackdrop';
interface GameHit { src: string; title: string; topic: string; lvl: string; hit: GramHit }

interface Props {
  /** تب انتخاب‌شده: تب با تمرین ← باز شدن تمرین؛ تب خالی ← صفحهٔ «به‌زودی» */
  onOpen: (hit: GramHit) => void;
  /** هنگام تایپ true؛ با خالی شدن باکس false */
  onSearching?: (active: boolean) => void;
}

export default function GrammarSearchBox({ onOpen, onSearching }: Props) {
  const [q, setQ] = useState('');
  const [data, setData] = useState<WwData>({});
  const [playing, setPlaying] = useState<string | null>(null);
  useScrollReleaseAfter(!!playing);

  useEffect(() => {
    let alive = true;
    const load = () => wwLoad().then(d => { if (alive) setData(d); }).catch(() => { /* ignore */ });
    load();
    const off = wwSubscribe(load);
    return () => { alive = false; off(); };
  }, []);

  const hits = useMemo(() => searchGrammar(q), [q]);
  const miscLeaf = useMemo(() => ALL_LEAVES.find(h => h.leaf.rest)!, []);
  const games = useMemo<GameHit[]>(() => {
    if (!q.trim()) return [];
    const out: GameHit[] = [];
    for (const [key, items] of Object.entries(data)) {
      const [lvl, topic] = key.split('|');
      const hit = ALL_LEAVES.find(h => h.leaf.ww?.includes(topic)) || miscLeaf;
      for (const it of items || []) {
        if (wwTitleMatches(q, `${it.title} ${topic}`)) out.push({ src: it.src, title: it.title, topic, lvl, hit });
        if (out.length >= 8) return out;
      }
    }
    return out;
  }, [q, data, miscLeaf]);

  const active = q.trim().length > 0;
  useEffect(() => { onSearching?.(active); }, [active, onSearching]);
  // با بسته شدن صفحه، حالت جستجو پاک شود
  useEffect(() => () => onSearching?.(false), [onSearching]);
  const safe = { paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center gap-2 bg-card border border-line rounded-xl px-3 py-2 shadow-sm focus-within:border-primary transition">
        <Search size={18} strokeWidth={1.75} className="text-muted flex-shrink-0" aria-hidden />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          dir="auto"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="جستجوی موضوع گرامر… (مثلاً Passiv، حروف ربط، Dativ، weil)"
          aria-label="جستجوی موضوع گرامر"
          className="flex-1 min-w-0 bg-transparent outline-none text-sm text-slate-900 dark:text-slate-100 placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {active && (
          <button onClick={() => setQ('')} aria-label="پاک کردن" className="flex-shrink-0 text-muted p-0.5">
            <X size={18} strokeWidth={1.75} aria-hidden />
          </button>
        )}
      </div>

      {active && (
        <div className="space-y-1.5">
          {hits.map(h => {
            const empty = isEmptyLeaf(h.leaf);
            return (
              <button
                key={h.leaf.id}
                onClick={() => onOpen(h)}
                className="w-full bg-card border border-line rounded-xl p-2.5 hover:border-primary transition flex items-center gap-2.5 text-right shadow-sm"
              >
                <span className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-lg flex-shrink-0">{h.cat.icon}</span>
                <div className="min-w-0 flex-1">
                  <b className="text-sm font-bold text-slate-900 dark:text-slate-100 block leading-snug">{h.leaf.fa}</b>
                  <span className="text-2xs leading-5 text-muted block font-sans" dir="ltr">{h.leaf.de}</span>
                  <span className="text-2xs leading-5 text-muted block">{h.cat.fa} › {h.group.fa}</span>
                </div>
                {empty
                  ? <span className="text-2xs font-bold text-muted flex-shrink-0">به‌زودی</span>
                  : <span className="text-slate-400 text-base flex-shrink-0">›</span>}
              </button>
            );
          })}

          {games.length > 0 && (
            <>
              <p className="text-2xs font-extrabold text-muted px-1 pt-1">🎮 بازی‌های ذخیره‌شده</p>
              {games.map(g => (
                <button
                  key={g.src}
                  onClick={() => setPlaying(g.src)}
                  className="w-full bg-card border border-line rounded-xl px-3 py-2 hover:border-primary transition text-left shadow-sm"
                  dir="ltr"
                >
                  <b className="text-xs font-bold block truncate">▶ {g.title}</b>
                  <span className="text-2xs text-muted block truncate">{g.topic} · {g.lvl === 'all' ? 'all' : g.lvl}</span>
                </button>
              ))}
            </>
          )}

          {!hits.length && !games.length && (
            <p className="text-2xs text-muted text-center py-3">موردی پیدا نشد؛ نام دیگری از موضوع را امتحان کن (فارسی یا آلمانی).</p>
          )}
        </div>
      )}

      {playing && (<ModalBackdrop layer="top" onClose={() => setPlaying(null)} closeOnBackdrop={false} className="flex flex-col bg-black" style={safe}>
          <button className="self-start m-2 rounded-xl bg-white text-black px-4 py-2 text-sm font-bold" onClick={() => setPlaying(null)}>✕ بستن</button>
          <iframe src={playing} title="Wordwall" className="flex-1 w-full border-0" allow="fullscreen; autoplay" allowFullScreen />
        </ModalBackdrop>)}
    </div>
  );
}
