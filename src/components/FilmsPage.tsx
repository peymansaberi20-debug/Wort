/** فیلم و انیمیشن: یک ردیف برای هر گونه */
import React, { useEffect, useRef, useState } from 'react';
import { SubsOnly, useSubsOnly } from './SubsOnly';
import { Search } from 'lucide-react';
import { NetworkShelves, type Net } from './NetworkShelves';
import { Tile } from './TvChannel';
import { dedupeHits } from '../utils/tvDedupe';
import { GENRES, emptyRow, loadRow, merge, readRow, rowKey, youTube, type Genre, type Row } from '../utils/films';
import { queryMediathekPage, ytKey, type VideoHit } from '../utils/videoSearch';

const more = 'rounded-2xl bg-primary-soft text-primary text-xs font-bold disabled:opacity-50';
/** یکی در میان از تلویزیون و یوتیوب */
const mix = (r: Pick<Row, 'tv' | 'yt'>) => Array.from({ length: Math.max(r.tv.length, r.yt.length) }).flatMap((_, i) => [r.tv[i], r.yt[i]]).filter(Boolean) as VideoHit[];

/** جستجوی فیلم و انیمیشن: تلویزیون و یوتیوب با هم */
const Results: React.FC<{ q: string; cc: boolean; onWatch: (h: VideoHit) => void }> = ({ q, cc, onWatch }) => {
  const [s, set] = useState({ tv: [] as VideoHit[], yt: [] as VideoHit[], offset: 0, more: true, token: '', ytMore: !!ytKey(), busy: true, failed: false });
  const load = async () => {
    const n = { ...s, busy: true, failed: false };
    set(n);
    await Promise.all([
      n.more && queryMediathekPage([{ fields: ['title', 'topic'], query: q }], 60, n.offset, 3)
        .then(r => { n.tv = merge(n.tv, r.hits); n.offset += 60; n.more = r.more; }),
      n.ytMore && youTube(q, 0, cc, n.token || undefined)
        .then(r => { n.yt = merge(n.yt, r.hits); n.token = r.token || ''; n.ytMore = !!r.token; }),
    ].map(p => Promise.resolve(p).catch(() => { n.failed = true; })));
    set({ ...n, busy: false });
  };
  useEffect(() => { load(); }, []);
  const hits = dedupeHits(mix(s)).filter(h => !cc || !!h.subs);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">{hits.map(h => <Tile key={h.id} h={h} onWatch={onWatch} cls="" />)}</div>
      {s.busy && <p dir="rtl" role="status" className="text-xs text-muted">در حال جستجو…</p>}
      {s.failed && <p dir="rtl" role="alert" className="text-xs text-primary font-bold">بخشی دریافت نشد.</p>}
      {!s.busy && !hits.length && <p dir="rtl" className="text-xs text-muted">چیزی پیدا نشد.</p>}
      {(s.more || s.ytMore) && <button data-no-ico type="button" disabled={s.busy} onClick={load} className={`w-full min-h-11 ${more}`}>مشاهده بیشتر</button>}
    </div>
  );
};

const GenreRow: React.FC<{ g: Genre; big: boolean; all: number; cc: boolean; onWatch: (h: VideoHit) => void }> = ({ g, big, all, cc, onWatch }) => {
  const [row, setRow] = useState(emptyRow);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const load = async (older: boolean) => {
    if (running.current) return;
    running.current = true; setBusy(true);
    const r = await loadRow(g, older, cc);
    setRow(r.row); setFailed(r.failed); setBusy(false); running.current = false;
  };
  useEffect(() => { readRow(rowKey(g, cc)).then(r => { setRow(r); load(false); }); }, []);
  const seenAll = useRef(all);
  useEffect(() => { if (all !== seenAll.current) { seenAll.current = all; load(true); } }, [all]);
  const hits = dedupeHits(mix(row)).filter(h => !cc || !!h.subs);
  const canMore = row.more || (!!ytKey() && !row.ytDone);
  return (
    <section className="space-y-2">
      <h2 lang="de" className="text-base font-extrabold">{g.title}</h2>
      <div data-no-swipe className="flex gap-3 overflow-x-auto snap-x pb-1">
        {hits.map(h => <Tile key={h.id} h={h} onWatch={onWatch} cls={`shrink-0 ${big ? 'w-[75%] max-w-[20rem]' : 'w-40'}`} />)}
        {!!hits.length && canMore && <button data-no-ico type="button" disabled={busy} onClick={() => load(true)} className={`shrink-0 w-28 ${more}`}>مشاهده بیشتر</button>}
      </div>
      {busy && <p dir="rtl" role="status" className="text-xs text-muted">در حال دریافت…</p>}
      {failed && <p dir="rtl" role="alert" className="text-xs text-primary">بخشی دریافت نشد. <button data-no-ico type="button" onClick={() => load(false)} className="underline font-bold">تلاش دوباره</button></p>}
      {!busy && !failed && !hits.length && <p dir="rtl" className="text-xs text-muted">چیزی پیدا نشد.</p>}
    </section>
  );
};

export const FilmsPage: React.FC<{ color: string; onWatch: (h: VideoHit) => void; nets: Net[]; topic: string; onTopic: (t: string) => void }> = ({ color, onWatch, nets, topic, onTopic }) => {
  const [all, setAll] = useState(0);
  const [cc, setCc] = useSubsOnly();
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  return (
    <div dir="ltr" className="space-y-5">
      <header style={{ background: color }} className="rounded-2xl p-4 text-white">
        <h1 className="text-xl font-extrabold">Films und Animationen</h1>
        <p dir="rtl" className="text-2xs text-white/80 text-right">فیلم و انیمیشن</p>
      </header>
      {topic ? <><SubsOnly on={cc} onChange={setCc} /><NetworkShelves nets={nets} topic={topic} cc={cc} onWatch={onWatch} onTopic={onTopic} /></> : <>
      <form className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3" onSubmit={e => { e.preventDefault(); setQ(draft.trim()); }}>
        <button data-no-ico type="submit" aria-label="جستجو" className="text-muted"><Search size={16} /></button>
        <input dir="auto" value={draft} enterKeyHint="search" aria-label="جستجوی فیلم و انیمیشن" placeholder="جستجو در فیلم و انیمیشن…" onChange={e => { setDraft(e.target.value); if (!e.target.value) setQ(''); }} className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
      </form>
      <SubsOnly on={cc} onChange={setCc} />
      {!ytKey() && <p dir="rtl" className="text-xs text-muted">برای دیدن فیلم‌های یوتیوب هم، کلید یوتیوب را در بخش YouTube وارد کن.</p>}
      {q ? <Results key={`${q}|${cc}`} q={q} cc={cc} onWatch={onWatch} /> : <>
      {GENRES.map((g, i) => <GenreRow key={rowKey(g, cc)} cc={cc} g={g} big={i % 3 === 0} all={all} onWatch={onWatch} />)}
      <button data-no-ico type="button" onClick={() => setAll(n => n + 1)} className={`w-full min-h-11 ${more}`}>مشاهده بیشتر</button>
      <h2 lang="de" className="text-lg font-extrabold pt-2">Sender</h2>
      <NetworkShelves nets={nets} topic="" cc={cc} onWatch={onWatch} onTopic={onTopic} />
      </>}
      </>}
    </div>
  );
};
