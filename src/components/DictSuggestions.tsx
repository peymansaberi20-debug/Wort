import React, { useEffect, useRef, useState } from 'react';
import { Word } from '../types';
import { DictHit, dictCandidates, dictTranslate } from '../utils/dictSuggest';

interface Props {
  query: string;
  words: Word[];
  onPick: (hit: DictHit) => void;
}

/** زیر نتایج جستجو: واژه‌هایی که هنوز در واژگان ذخیره نشده‌اند (آلمانی + یک معادل فارسی) */
const PAGE = 8;

export const DictSuggestions: React.FC<Props> = ({ query, words, onPick }) => {
  const [hits, setHits] = useState<DictHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const [cands, setCands] = useState<string[]>([]);
  const [next, setNext] = useState(0); // چند کاندید تا الان ترجمه/بررسی شده‌اند
  const run = useRef(0);

  /** از کاندیدهای بعدی ترجمه می‌گیرد تا PAGE نتیجهٔ تازه جمع شود (یا کاندید تمام شود) */
  const fill = async (list: string[], from: number, base: DictHit[], token: number): Promise<{ hits: DictHit[]; next: number }> => {
    let acc = base, i = from;
    const target = base.length + PAGE;
    for (let round = 0; round < 4 && acc.length < target && i < list.length; round++) {
      const chunk = list.slice(i, i + PAGE);
      i += chunk.length;
      const got = await dictTranslate(chunk);
      if (token !== run.current) return { hits: acc, next: i };
      acc = [...acc, ...got.filter(g => !acc.some(a => a.de === g.de))];
    }
    return { hits: acc, next: i };
  };

  useEffect(() => {
    const q = query.trim();
    const token = ++run.current;
    if (q.length < 2 || /[\u0600-\u06FF]/.test(q)) { setHits([]); setCands([]); setNext(0); setLoading(false); return; }
    const ctl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const list = await dictCandidates(q, words, ctl.signal);
        if (ctl.signal.aborted) return;
        setCands(list);
        const r = await fill(list, 0, [], token);
        if (!ctl.signal.aborted && token === run.current) { setHits(r.hits); setNext(r.next); }
      } catch { if (!ctl.signal.aborted) { setHits([]); setCands([]); setNext(0); } }
      if (!ctl.signal.aborted) setLoading(false);
    }, 450);
    return () => { clearTimeout(t); ctl.abort(); };
    // words عمداً در وابستگی‌ها نیست: با هر تغییر کتابخانه دوباره جستجو نشود
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const showMore = async () => {
    if (moreLoading) return;
    const token = run.current;
    setMoreLoading(true);
    try {
      const r = await fill(cands, next, hits, token);
      if (token === run.current) { setHits(r.hits); setNext(r.next); }
    } catch { /* بی‌صدا؛ دوباره قابل‌تلاش است */ }
    setMoreLoading(false);
  };
  const hasMore = next < cands.length;

  if (!loading && !hits.length) return null;
  return (
    <div className="mt-3">
      <div className="text-xs font-bold text-muted mb-1.5 px-1">واژه‌هایی که هنوز توی واژگانت ذخیره نکردی:</div>
      <div className="bg-card border border-line rounded-2xl overflow-hidden divide-y divide-line">
        {loading && !hits.length && (
          <div className="px-3 py-3 text-xs text-muted text-center"><span className="inline-block animate-spin">⏳</span> در حال یافتن…</div>
        )}
        {hits.map(h => (
          <button
            key={h.de}
            type="button"
            onClick={() => onPick(h)}
            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50"
          >
            <span className="font-bold text-sm font-sans" dir="ltr">{h.art ? h.art + ' ' : ''}{h.de}</span>
            <span className="flex items-center gap-1.5 min-w-0">
              <span dir="rtl" className="text-xs italic text-accent truncate">{h.fa}</span>
              {h.pos && <span dir="ltr" className="text-2xs italic text-muted flex-shrink-0">{h.pos}</span>}
            </span>
          </button>
        ))}
        {hasMore && !loading && (
          <button
            type="button"
            onClick={showMore}
            disabled={moreLoading}
            className="w-full px-3 py-2.5 text-xs font-bold text-primary hover:bg-slate-50 dark:hover:bg-slate-800/50 disabled:opacity-50"
          >
            {moreLoading ? <><span className="inline-block animate-spin">⏳</span> در حال یافتن…</> : 'بیشتر ▾'}
          </button>
        )}
      </div>
    </div>
  );
};
