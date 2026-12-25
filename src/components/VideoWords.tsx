/** تب «واژه در ویدیو»: جستجوی یک واژه یا عبارت و شنیدن آن در ویدیوهای واقعی (YouGlish) */
import React, { useState } from 'react';
import { Search, Shuffle, X } from 'lucide-react';
import { Heading } from './pod/PodHome';
import { YouGlishPlayer } from './YouGlishPlayer';
import { youglishQuery, YG_RECENT_KEY } from '../utils/youglish';
import { vocabList } from '../utils/knownWords';

let lastQuery = ''; // با عوض کردن تب، آخرین واژه می‌ماند

const loadRecent = (): string[] => {
  try { const v = JSON.parse(localStorage.getItem(YG_RECENT_KEY) || '[]'); return Array.isArray(v) ? v.slice(0, 5) : []; } catch { return []; }
};
const saveRecent = (v: string[]) => { try { localStorage.setItem(YG_RECENT_KEY, JSON.stringify(v)); } catch { /* حافظه پر */ } };
/** واژه‌های سخت جلوتر، بقیه تصادفی */
const pick = () => [...new Set(vocabList()
  .map(w => ({ q: youglishQuery(w.de), rank: Math.random() + ((w.bad || 0) > 3 ? 1 : 0) }))
  .sort((a, b) => b.rank - a.rank).map(x => x.q).filter(Boolean))].slice(0, 10);

const chip = 'shrink-0 h-9 px-3.5 rounded-full border border-line bg-card text-sm font-bold whitespace-nowrap active:scale-95 transition';
const row = 'flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export const VideoWords: React.FC = () => {
  const [text, setText] = useState(lastQuery);
  const [q, setQ] = useState(lastQuery);
  const [recent, setRecent] = useState(loadRecent);
  const [mine, setMine] = useState(pick);
  const [searching, setSearching] = useState(false);
  const run = (s: string) => {
    const next = youglishQuery(s);
    if (!next) return;
    lastQuery = next; setText(next); setQ(next);
    const list = [next, ...recent.filter(x => x !== next)].slice(0, 5);
    setRecent(list); saveRecent(list);
    (document.activeElement as HTMLElement | null)?.blur();
  };
  const chips = (list: string[]) => (
    <div data-no-swipe dir="ltr" className={row}>
      {list.map(w => (
        <button data-no-ico key={w} type="button" lang="de" aria-pressed={w === q} onClick={() => run(w)}
          className={`${chip} ${w === q ? '!bg-primary-solid !border-transparent text-white' : ''}`}>{w}</button>
      ))}
    </div>
  );

  return (
    <div className="!-mt-3 space-y-2" onFocus={e => { if ((e.target as HTMLElement).tagName === 'INPUT') setSearching(true); }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSearching(false); }}>
      <form dir="ltr" role="search" onSubmit={e => { e.preventDefault(); run(text); }} className="flex items-center gap-2 bg-card border border-line rounded-2xl pl-3 pr-1.5 py-1.5 focus-within:border-primary">
        <Search size={18} className="text-muted shrink-0" />
        <input lang="de" value={text} onChange={e => setText(e.target.value)} enterKeyHint="search" aria-label="واژه یا عبارت آلمانی" placeholder="Wort oder Ausdruck …" className="flex-1 min-w-0 bg-transparent text-base outline-none" />
        {text && <button data-no-ico type="button" aria-label="پاک کردن" onClick={() => { setText(''); setQ(''); lastQuery = ''; }} className="p-1 text-muted"><X size={16} /></button>}
        <button data-no-ico type="submit" disabled={!youglishQuery(text)} className="h-9 px-4 rounded-xl bg-primary-solid text-white text-xs font-bold disabled:opacity-40">بشنو</button>
      </form>

      {(searching || !q) && (
      <div className="space-y-3" onMouseDown={e => e.preventDefault()}>
      {!!recent.length && (
        <section className="space-y-1.5">
          <div dir="ltr" className="flex items-center justify-between">
            <Heading title="Zuletzt" count={recent.length} />
            <button data-no-ico type="button" onClick={() => { setRecent([]); saveRecent([]); }} className="text-xs text-muted font-bold">پاک کردن</button>
          </div>
          {chips(recent)}
        </section>
      )}
      {mine.length ? (
        <section className="space-y-1.5">
          <div dir="ltr" className="flex items-center justify-between">
            <Heading title="Meine Wörter" count={mine.length} />
            <button data-no-ico type="button" aria-label="واژه‌های دیگر" onClick={() => setMine(pick())} className="p-2 text-primary"><Shuffle size={16} /></button>
          </div>
          {chips(mine)}
        </section>
      ) : !q && <p className="text-xs text-muted text-center">یک واژه یا عبارت آلمانی بنویس تا آن را در ویدیوهای واقعی بشنوی.</p>}
      </div>
      )}
      {q && <YouGlishPlayer query={q} />}
    </div>
  );
};
