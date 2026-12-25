/** جستجوی واژه در ویدیو و دکمهٔ پخش همهٔ جمله‌های آن */
import React, { useMemo, useState } from 'react';
import { Play, Square } from 'lucide-react';
import { inp } from './ui';
import { queryMatcher, wordHits, type WordPlay } from '../utils/wordHits';
import { PeekWords } from './PeekWords';
import { FaLine } from './pod/PodFa';
import { getFa, useFa } from '../utils/podFa';
import { fold } from '../utils/podStudy';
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

type Peek = Pick<React.ComponentProps<typeof PeekWords>, 'player' | 'findWord' | 'onAdd' | 'onProfile'>;
type ResultsProps = Peek & { lines: Line[]; q: string; playing: WordPlay | null; onPlay: OnPlay; noun?: string; actions?: (hit: [number, number]) => React.ReactNode };

/** شمارهٔ توکن واژه‌ها → جای آن‌ها در PeekWords (جدا شده با فاصله) */
const marked = (text: string, set: Set<number> | null) => {
  const out = new Set<number>();
  let w = 0;
  text.split(/(\s+)/).forEach((tok, k) => {
    for (let c = tok.match(/\p{L}+(?:-\p{L}+)*/gu)?.length || 0; c > 0; c--, w++) if (set?.has(w)) out.add(k);
  });
  return out;
};

/** نتایج مشترک ویدیو و پادکست: آلمانی با همهٔ صرف‌ها، فارسی در ترجمه‌ها */
export const WordResults: React.FC<ResultsProps> = ({ lines, q: raw, playing, onPlay, noun = 'ویدیو', actions, ...peek }) => {
  useFa();
  const q = raw.trim();
  const [limit, setLimit] = useState(50);
  const persian = /[\u0600-\u06FF]/.test(q);
  const text = ([a, b]: [number, number]) => lines.slice(a, b + 1).map(l => l.de).join(' ');
  const all = useMemo(() => wordHits(lines, '', false, true), [lines]);
  const german = useMemo(() => (persian ? [] : wordHits(lines, q)), [lines, q]);
  const has = (s: string) => fold(s).includes(fold(q));
  const hits = !q ? [] : german.length ? german : all.filter(h => has(persian
    ? [getFa(text(h)), ...lines.slice(h[0], h[1] + 1).map(l => getFa(l.de))].join(' ') : text(h)));
  const match = queryMatcher(q);
  if (!q) return null;
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="text-2xs text-muted">{hits.length ? `در ${hits.length} جمله پیدا شد.` : `در این ${noun} پیدا نشد.`}{persian ? ' جستجوی فارسی فقط جمله‌های ترجمه‌شده را می‌بیند.' : ''}</p>
        <PlayWord id={`?${q}`} hits={hits} playing={playing} onPlay={onPlay} />
      </div>
      {hits.slice(0, limit).map(h => {
        const s = text(h), on = persian ? null : marked(s, match(s));
        return (
          <div key={`${h[0]}-${s}`} data-no-lookup className="flex gap-2 p-1.5 text-left text-sm" dir="ltr">
            <div className="shrink-0 flex flex-col items-center gap-1">
              <PlayWord id={`#${h[0]}`} hits={[h]} playing={playing} onPlay={onPlay} />
              {actions?.(h)}
            </div>
            <div className="min-w-0 flex-1 break-words leading-7">
              <p><PeekWords text={s} float {...peek} wordClass={(_t, _i, k) => (on?.has(k) ? 'bg-primary-soft !text-primary font-bold' : '')} /></p>
              <FaLine de={s} showAll />
            </div>
          </div>
        );
      })}
      {hits.length > limit && <button data-no-ico type="button" onClick={() => setLimit(limit + 50)} className="w-full py-2 text-xs font-bold text-primary">بیشتر</button>}
    </>
  );
};

export const WordSearch: React.FC<Omit<ResultsProps, 'q'>> = props => {
  const [q, setQ] = useState('');
  return (
    <section className="rounded-2xl border border-line bg-card p-3 space-y-2 min-w-0">
      <p className="text-sm font-bold">جستجوی واژه در این ویدیو</p>
      <input dir="auto" type="search" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={`${inp} w-full min-w-0`} value={q} onChange={e => setQ(e.target.value)} placeholder="Wort suchen / جستجوی فارسی" />
      <div className="max-h-72 overflow-y-auto overscroll-contain space-y-1"><WordResults {...props} q={q} /></div>
    </section>
  );
};
