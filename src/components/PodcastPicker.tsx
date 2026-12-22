import React, { useState } from 'react';
import { Episode, Show, episodes, favShows, searchShows, toggleFav } from '../utils/podcasts';

const IDEAS = ['Langsam gesprochene Nachrichten', 'Slow German', 'Easy German', 'Deutsch lernen B2', 'SWR Wissen', 'Deutschlandfunk Nova'];
const chip = 'px-2.5 py-1 rounded-full border border-line text-2xs font-bold';

export const PodcastPicker: React.FC<{ action: string; busy?: string; onPick: (e: Episode) => void }> = ({ action, busy, onPick }) => {
  const [q, setQ] = useState('');
  const [shows, setShows] = useState<Show[]>([]);
  const [favs, setFavs] = useState(favShows);
  const [open, setOpen] = useState<Show | null>(null);
  const [eps, setEps] = useState<Episode[]>([]);
  const [msg, setMsg] = useState('');

  const run = async (f: () => Promise<number>) => {
    setMsg('در حال جستجو…');
    try { setMsg((await f()) ? '' : 'چیزی پیدا نشد'); } catch (e: any) { setMsg(e?.message || 'خطا'); }
  };
  const search = (term: string) => { if (!term.trim()) return; setQ(term); setOpen(null); run(async () => { const l = await searchShows(term); setShows(l); return l.length; }); };
  const openShow = (s: Show) => { setOpen(s); setEps([]); run(async () => { const l = await episodes(s.id); setEps(l); return l.length; }); };

  return (
    <div className="space-y-2" dir="rtl">
      <div className="flex gap-2">
        <input dir="auto" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && search(q)} placeholder="جستجوی پادکست آلمانی…" className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-sm outline-none" />
        <button type="button" onClick={() => search(q)} className={chip}>🔎</button>
      </div>
      <div className="flex flex-wrap gap-1.5">{IDEAS.map(i => <button type="button" key={i} onClick={() => search(i)} className={chip}>{i}</button>)}</div>
      {(busy || msg) && <div className="text-xs text-primary font-bold">{busy || msg}</div>}
      {open ? (
        <>
          <button type="button" onClick={() => setOpen(null)} className={chip}>→ {open.title}</button>
          <div className="max-h-96 overflow-y-auto space-y-2">
            {eps.map(e => (
              <div key={e.id} className="p-2 rounded-xl border border-line bg-card space-y-1.5">
                <div dir="ltr" className="text-xs font-bold text-left">{e.title}</div>
                <div className="text-2xs text-muted">{e.date}{e.mins ? ` · ${e.mins} دقیقه` : ''}</div>
                <audio controls preload="none" src={e.url} className="w-full h-8" />
                <button type="button" disabled={!!busy} onClick={() => onPick(e)} className={`${chip} text-primary disabled:opacity-40`}>{action}</button>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="max-h-96 overflow-y-auto space-y-1.5">
          {[...favs, ...shows.filter(s => !favs.some(f => f.id === s.id))].map(s => (
            <div key={s.id} className="flex items-center gap-2 p-2 rounded-xl border border-line bg-card">
              <button type="button" onClick={() => openShow(s)} className="flex-1 min-w-0 flex items-center gap-2 text-left" dir="ltr">
                {s.art && <img src={s.art} alt="" className="w-10 h-10 rounded-lg" />}
                <span className="min-w-0"><span className="block text-xs font-bold truncate">{s.title}</span><span className="block text-2xs text-muted truncate">{s.by}</span></span>
              </button>
              <button type="button" aria-label="ذخیره" onClick={() => setFavs(toggleFav(s))}>{favs.some(f => f.id === s.id) ? '⭐' : '☆'}</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
