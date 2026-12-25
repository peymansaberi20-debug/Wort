/** جستجوی واژه در ویدیو و دکمهٔ پخش همهٔ جمله‌های آن */
import React, { useMemo, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { inp } from './ui';
import { queryMatcher, wordHits, type WordPlay } from '../utils/wordHits';
import type { Line } from '../utils/videoSubs';

type OnPlay = (key: string, hits: [number, number][]) => void;

export const PlayWord: React.FC<{ id: string; hits: [number, number][]; playing: WordPlay | null; onPlay: OnPlay }> = ({ id, hits, playing, onPlay }) => {
  const on = playing?.key === id;
  return (
    <button data-no-ico type="button" dir="ltr" disabled={!hits.length} onClick={() => onPlay(id, hits)} aria-label={on ? 'توقف پخش' : 'پخش جمله‌های این واژه'}
      className={`shrink-0 h-8 min-w-8 px-1.5 rounded-full border flex items-center justify-center gap-1 text-2xs font-bold text-primary disabled:opacity-30 ${on ? 'border-primary bg-primary-soft' : 'border-line'}`}>
      {on ? <><Square size={11} />{playing.at}/{playing.total}</> : <Play size={13} />}
    </button>
  );
};

export const WordSearch: React.FC<{ lines: Line[]; playing: WordPlay | null; onPlay: OnPlay }> = ({ lines, playing, onPlay }) => {
  const [q, setQ] = useState('');
  const hits = useMemo(() => wordHits(lines, q), [lines, q]);
  const match = useMemo(() => queryMatcher(q), [q]);
  const mark = (s: string) => {
    const on = match(s);
    let i = 0;
    return s.split(/(\p{L}+(?:-\p{L}+)*)/u).map((p, k) => k % 2 && on?.has(i++) ? <mark key={k} className="rounded bg-primary-soft text-primary font-bold">{p}</mark> : p);
  };
  return (
    <section className="rounded-2xl border border-line bg-card p-3 space-y-2 min-w-0">
      <p className="text-sm font-bold">جستجوی واژه در این ویدیو</p>
      <div className="flex items-center gap-2" dir="ltr">
        <input dir="ltr" type="search" className={`${inp} flex-1 min-w-0`} value={q} onChange={e => setQ(e.target.value)} placeholder="Wort suchen" />
        <PlayWord id={`?${q}`} hits={hits} playing={playing} onPlay={onPlay} />
      </div>
      {q.trim() && <p className="text-2xs text-muted">{hits.length ? `در ${hits.length} جمله پیدا شد.` : 'در این ویدیو پیدا نشد.'}</p>}
      <div className="max-h-48 overflow-y-auto overscroll-contain space-y-1" dir="ltr">
        {hits.slice(0, 50).map(h => (
          <div key={h[0]} data-no-lookup className="flex gap-2 p-1.5 text-left text-sm">
            <PlayWord id={`#${h[0]}`} hits={[h]} playing={playing} onPlay={onPlay} />
            <span className="min-w-0 break-words leading-6">{mark(lines.slice(h[0], h[1] + 1).map(l => l.de).join(' '))}</span>
          </div>
        ))}
      </div>
    </section>
  );
};
