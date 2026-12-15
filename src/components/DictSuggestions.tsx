import React, { useEffect, useState } from 'react';
import { Word } from '../types';
import { DictHit, dictSuggest } from '../utils/dictSuggest';

interface Props {
  query: string;
  words: Word[];
  onPick: (hit: DictHit) => void;
}

/** زیر نتایج جستجو: واژه‌هایی که هنوز در واژگان ذخیره نشده‌اند (آلمانی + یک معادل فارسی) */
export const DictSuggestions: React.FC<Props> = ({ query, words, onPick }) => {
  const [hits, setHits] = useState<DictHit[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || /[\u0600-\u06FF]/.test(q)) { setHits([]); setLoading(false); return; }
    const ctl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await dictSuggest(q, words, ctl.signal);
        if (!ctl.signal.aborted) setHits(r);
      } catch { if (!ctl.signal.aborted) setHits([]); }
      if (!ctl.signal.aborted) setLoading(false);
    }, 450);
    return () => { clearTimeout(t); ctl.abort(); };
    // words عمداً در وابستگی‌ها نیست: با هر تغییر کتابخانه دوباره جستجو نشود
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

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
      </div>
    </div>
  );
};
