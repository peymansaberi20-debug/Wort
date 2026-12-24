/** صفحهٔ یک شبکه به سبک ZDF Mediathek: قسمت شاخص، ردیف‌های افقی با کاشی بزرگ و کوچک، صفحهٔ کامل هر برنامه */
import React, { useEffect, useState } from 'react';
import { Play, Search } from 'lucide-react';
import { queryMediathekPage, type VideoHit } from '../utils/videoSearch';
import { ChannelLogo, EpArt } from './TvArt';
import { FollowButton } from './FollowButton';

const more = 'rounded-2xl bg-primary-soft text-primary text-xs font-bold disabled:opacity-50';
const date = (h: VideoHit) => [h.ts ? new Date(h.ts * 1000).toLocaleDateString('de-DE') : '', h.mins ? `${h.mins} min` : ''].filter(Boolean).join(' · ');

/** همهٔ قسمت‌ها، صفحه‌به‌صفحه */
function usePages(channel: string, topic: string, q: string) {
  const [s, set] = useState({ hits: [] as VideoHit[], offset: 0, more: false, busy: true, error: false });
  const size = 300;
  const load = (offset: number, live = () => true) => {
    set(o => ({ ...o, busy: true, error: false, hits: offset ? o.hits : [] }));
    queryMediathekPage([
      { fields: ['channel'], query: channel },
      ...(topic ? [{ fields: ['topic'], query: topic }] : []),
      ...(q ? [{ fields: ['title', 'topic'], query: q }] : []),
    ], size, offset).then(r => {
      if (!live()) return;
      set(o => {
        const seen = new Set(o.hits.map(h => h.id));
        const add = r.hits.filter(h => (!topic || h.topic === topic) && !seen.has(h.id) && !!seen.add(h.id));
        return { hits: [...o.hits, ...add], offset: offset + size, more: r.more, busy: false, error: false };
      });
    }).catch(() => { if (live()) set(o => ({ ...o, busy: false, error: true })); });
  };
  useEffect(() => { let on = true; load(0, () => on); return () => { on = false; }; }, [channel, topic, q]);
  return { ...s, next: () => load(s.offset), retry: () => load(s.offset && s.hits.length ? s.offset : 0) };
}

const Tile: React.FC<{ h: VideoHit; cls: string; onWatch: (h: VideoHit) => void }> = ({ h, cls, onWatch }) => (
  <button data-no-ico type="button" onClick={() => onWatch(h)} className={`snap-start text-left min-w-0 ${cls}`}>
    <EpArt hit={h} className="w-full aspect-video rounded-xl" />
    <span lang="de" className="block mt-1.5 text-xs font-bold leading-snug line-clamp-2 [overflow-wrap:anywhere]">{h.title}</span>
    <span className="block text-2xs text-muted">{date(h)}</span>
  </button>
);

const Rail: React.FC<{ title: string; hits: VideoHit[]; big?: boolean; onAll?: () => void; onWatch: (h: VideoHit) => void }> = ({ title, hits, big, onAll, onWatch }) => (
  <section className="space-y-2">
    <h2 lang="de" className="text-base font-extrabold">{title}</h2>
    <div data-no-swipe className="flex gap-3 overflow-x-auto snap-x pb-1">
      {hits.slice(0, 12).map(h => <Tile key={h.id} h={h} onWatch={onWatch} cls={`shrink-0 ${big ? 'w-[75%] max-w-[20rem]' : 'w-40'}`} />)}
      {onAll && <button data-no-ico type="button" onClick={onAll} className={`shrink-0 w-28 ${more}`}>مشاهده بیشتر</button>}
    </div>
  </section>
);

export const TvChannel: React.FC<{ channel: string; color: string; row: (h: VideoHit) => React.ReactNode; onWatch: (h: VideoHit) => void }> = ({ channel, color, row, onWatch }) => {
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('');
  const [rails, setRails] = useState(10);
  const p = usePages(channel, topic, q);
  const groups = new Map<string, VideoHit[]>();
  p.hits.forEach(h => { const k = h.topic || channel; groups.set(k, [...(groups.get(k) || []), h]); });
  const topics = [...groups];
  const hero = p.hits.find(h => (h.mins || 0) >= 15) || p.hits[0];
  const open = (t: string) => { setTopic(t); window.scrollTo({ top: 0 }); };
  const hasMoreRails = topics.length > rails;
  return (
    <div dir="ltr" className="space-y-5">
      <header style={{ background: color }} className="rounded-2xl p-4 flex items-center gap-3 text-white">
        <ChannelLogo name={channel} size="h-12" />
        <h1 className="text-lg font-extrabold min-w-0 [overflow-wrap:anywhere]">{topic || channel}</h1>
      </header>
      <form className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3" onSubmit={e => { e.preventDefault(); setQ(draft.trim()); }}>
        <button data-no-ico type="submit" aria-label="جستجو" className="text-muted"><Search size={16} /></button>
        <input dir="auto" value={draft} enterKeyHint="search" onChange={e => { setDraft(e.target.value); if (!e.target.value) setQ(''); }} placeholder={`جستجو در ${topic || channel}`} className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
      </form>
      {topic ? (
        <>
          <button data-no-ico type="button" onClick={() => setTopic('')} className="text-sm font-bold text-primary">همهٔ برنامه‌ها</button>
          {p.hits[0] && <FollowButton key={topic} hit={p.hits[0]} />}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {p.hits.map((h, i) => <Tile key={h.id} h={h} onWatch={onWatch} cls={i ? '' : 'col-span-2 row-span-2'} />)}
          </div>
        </>
      ) : q ? p.hits.map(row) : (
        <>
          {hero && (
            <button data-no-ico type="button" onClick={() => onWatch(hero)} className="relative block w-full text-left rounded-3xl overflow-hidden text-white">
              <EpArt hit={hero} className="w-full aspect-video min-h-52" />
              <span className="absolute inset-x-0 bottom-0 p-4 pt-12 bg-gradient-to-t from-black/90 to-transparent">
                <span className="block text-2xs">{hero.topic}</span>
                <span className="block text-base font-extrabold line-clamp-2">{hero.title}</span>
                <span className="mt-1 inline-flex items-center gap-1 text-2xs font-bold"><Play size={12} fill="currentColor" />{date(hero)}</span>
              </span>
            </button>
          )}
          {!!p.hits.length && <Rail title="Neu" hits={p.hits} big onWatch={onWatch} />}
          {topics.slice(0, rails).map(([t, hits], i) => <Rail key={t} title={t} hits={hits} big={i % 3 === 2} onAll={() => open(t)} onWatch={onWatch} />)}
        </>
      )}
      {p.busy && <p dir="rtl" role="status" className="text-xs text-muted">در حال دریافت…</p>}
      {p.error && <p dir="rtl" role="alert" className="text-xs font-bold text-primary">دریافت نشد. <button data-no-ico type="button" onClick={p.retry} className="underline">تلاش دوباره</button></p>}
      {!p.busy && !p.error && !p.hits.length && <p dir="rtl" className="text-xs text-muted">چیزی پیدا نشد.</p>}
      {(p.more || (!topic && !q && hasMoreRails)) && (
        <button data-no-ico type="button" disabled={p.busy} className={`w-full min-h-11 ${more}`}
          onClick={() => { if (!topic && !q) setRails(n => n + 10); if (topic || q || !hasMoreRails) p.next(); }}>مشاهده بیشتر</button>
      )}
    </div>
  );
};
