/** فیلم و انیمیشن: یک ردیف برای هر گونه */
import React, { useEffect, useRef, useState } from 'react';
import { SubsOnly, useSubsOnly } from './SubsOnly';
import { Tile } from './TvChannel';
import { GENRES, emptyRow, loadRow, readRow, rowKey, type Genre, type Row } from '../utils/films';
import { ytKey, type VideoHit } from '../utils/videoSearch';

const more = 'rounded-2xl bg-primary-soft text-primary text-xs font-bold disabled:opacity-50';
/** یکی در میان از تلویزیون و یوتیوب */
const mix = (r: Row) => Array.from({ length: Math.max(r.tv.length, r.yt.length) }).flatMap((_, i) => [r.tv[i], r.yt[i]]).filter(Boolean) as VideoHit[];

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
  const hits = mix(row).filter(h => !cc || !!h.subs);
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

export const FilmsPage: React.FC<{ color: string; onWatch: (h: VideoHit) => void }> = ({ color, onWatch }) => {
  const [all, setAll] = useState(0);
  const [cc, setCc] = useSubsOnly();
  return (
    <div dir="ltr" className="space-y-5">
      <header style={{ background: color }} className="rounded-2xl p-4 text-white">
        <h1 className="text-xl font-extrabold">Films und Animationen</h1>
        <p dir="rtl" className="text-2xs text-white/80 text-right">فیلم و انیمیشن</p>
      </header>
      <SubsOnly on={cc} onChange={setCc} />
      {!ytKey() && <p dir="rtl" className="text-xs text-muted">برای دیدن فیلم‌های یوتیوب هم، کلید یوتیوب را در بخش YouTube وارد کن.</p>}
      {GENRES.map((g, i) => <GenreRow key={rowKey(g, cc)} cc={cc} g={g} big={i % 3 === 0} all={all} onWatch={onWatch} />)}
      <button data-no-ico type="button" onClick={() => setAll(n => n + 1)} className={`w-full min-h-11 ${more}`}>مشاهده بیشتر</button>
    </div>
  );
};
