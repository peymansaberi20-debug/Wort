/** صفحهٔ یک شبکه به سبک ZDF Mediathek: قسمت شاخص، ردیف‌های افقی با کاشی بزرگ و کوچک، صفحهٔ کامل هر برنامه */
import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { queryMediathekPage, searchYouTube, ytKey, type VideoHit } from '../utils/videoSearch';
import { SubsOnly, useSubsOnly } from './SubsOnly';
import { ChannelLogo, EpArt } from './TvArt';
import { FollowButton } from './FollowButton';

const more = 'rounded-2xl bg-primary-soft text-primary text-xs font-bold disabled:opacity-50';
const date = (h: VideoHit) => [h.ts ? new Date(h.ts * 1000).toLocaleDateString('de-DE') : '', h.mins ? `${h.mins} min` : ''].filter(Boolean).join(' · ');

/** همهٔ قسمت‌ها، صفحه‌به‌صفحه */
function usePages(channel: string, topic: string, q: string, term = '', yt = '') {
  const [s, set] = useState({ hits: [] as VideoHit[], offset: 0, more: false, busy: true, error: false });
  const size = 300;
  const load = (offset: number, live = () => true) => {
    set(o => ({ ...o, busy: true, error: false, hits: offset ? o.hits : [] }));
    queryMediathekPage([
      ...(channel ? [{ fields: ['channel'], query: channel }] : []),
      ...(term ? [{ fields: ['title', 'topic'], query: term }] : []),
      ...(topic ? [{ fields: ['topic'], query: topic }] : []),
      ...(q ? [{ fields: ['title', 'topic'], query: q }] : []),
    ], size, offset).catch(e => { if (yt && ytKey()) return { hits: [] as VideoHit[], more: false }; throw e; }).then(async r => {
      // دوره‌های DW اگر در Mediathek نبودند، از یوتیوب
      if (!offset && !r.hits.length && yt && ytKey()) r = { more: false, hits: (await searchYouTube(`${yt} ${q}`.trim())).filter(h => /DW|Deutsch/i.test(h.by)) };
      if (!live()) return;
      set(o => {
        const seen = new Set(o.hits.map(h => h.id));
        const add = r.hits.filter(h => (!topic || h.topic === topic) && !seen.has(h.id) && !!seen.add(h.id));
        return { hits: [...o.hits, ...add], offset: offset + size, more: r.more, busy: false, error: false };
      });
    }).catch(() => { if (live()) set(o => ({ ...o, busy: false, error: true })); });
  };
  useEffect(() => { let on = true; load(0, () => on); return () => { on = false; }; }, [channel, topic, q, term]);
  return { ...s, next: () => load(s.offset), retry: () => load(s.offset && s.hits.length ? s.offset : 0) };
}

export const Tile: React.FC<{ h: VideoHit; cls: string; onWatch: (h: VideoHit) => void }> = ({ h, cls, onWatch }) => (
  <button data-no-ico type="button" onClick={() => onWatch(h)} className={`flex flex-col justify-start items-stretch snap-start text-left min-w-0 ${cls}`}>
    <EpArt hit={h} className="w-full aspect-video rounded-xl" />
    <span lang="de" className="block mt-1.5 text-xs font-bold leading-snug line-clamp-2 min-h-[2lh] [overflow-wrap:anywhere]">{h.title}</span>
    <span className="block text-2xs text-muted truncate min-h-[1lh]">{date(h)}</span>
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

export const TvChannel: React.FC<{ channel?: string; name: string; term?: string; yt?: string; color: string; row: (h: VideoHit) => React.ReactNode; onWatch: (h: VideoHit) => void }> = ({ channel = '', name, term, yt, color, row, onWatch }) => {
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState('');
  const [rails, setRails] = useState(10);
  const pages = usePages(channel, topic, q, term, yt);
  const [cc, setCc] = useSubsOnly();
  // یوتیوبِ دوره‌های DW از قبل با فیلتر زیرنویس جستجو می‌شود
  const p = { ...pages, hits: cc ? pages.hits.filter(h => h.src === 'youtube' || !!h.subs) : pages.hits };
  const groups = new Map<string, VideoHit[]>();
  p.hits.forEach(h => { const k = h.topic || name; groups.set(k, [...(groups.get(k) || []), h]); });
  const topics = [...groups];
  // برنامهٔ تکی (logo!، Maus و …): همهٔ قسمت‌ها در یک شبکه
  const grid = !!topic || (!!term && !q && topics.length < 3);
  const open = (t: string) => { setTopic(t); window.scrollTo({ top: 0 }); };
  const hasMoreRails = !grid && topics.length > rails;
  return (
    <div dir="ltr" className="space-y-5">
      <header style={{ background: color }} className="rounded-2xl p-4 flex items-center gap-3 text-white">
        {(channel || p.hits[0]?.channel) && <ChannelLogo name={channel || p.hits[0].channel!} size="h-12" />}
        <h1 className="text-lg font-extrabold min-w-0 [overflow-wrap:anywhere]">{topic || name}</h1>
      </header>
      <form className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3" onSubmit={e => { e.preventDefault(); setQ(draft.trim()); }}>
        <button data-no-ico type="submit" aria-label="جستجو" className="text-muted"><Search size={16} /></button>
        <input dir="auto" value={draft} enterKeyHint="search" onChange={e => { setDraft(e.target.value); if (!e.target.value) setQ(''); }} placeholder={`جستجو در ${topic || name}`} className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
      </form>
      <SubsOnly on={cc} onChange={setCc} />
      {topic && <button data-no-ico type="button" onClick={() => setTopic('')} className="text-sm font-bold text-primary">همهٔ برنامه‌ها</button>}
      {topic && p.hits[0] && <FollowButton key={topic} hit={p.hits[0]} />}
      {grid ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {p.hits.map((h, i) => <Tile key={h.id} h={h} onWatch={onWatch} cls={i % 7 === 6 ? 'col-span-2' : ''} />)}
        </div>
      ) : q ? p.hits.map(row) : (
        <>
          {!!p.hits.length && <Rail title="Neu" hits={p.hits} big onWatch={onWatch} />}
          {topics.slice(0, rails).map(([t, hits], i) => <Rail key={t} title={t} hits={hits} big={i % 3 === 2} onAll={() => open(t)} onWatch={onWatch} />)}
        </>
      )}
      {p.busy && <p dir="rtl" role="status" className="text-xs text-muted">در حال دریافت…</p>}
      {p.error && <p dir="rtl" role="alert" className="text-xs font-bold text-primary">دریافت نشد. <button data-no-ico type="button" onClick={p.retry} className="underline">تلاش دوباره</button></p>}
      {!p.busy && !p.error && !p.hits.length && <p dir="rtl" className="text-xs text-muted">چیزی پیدا نشد.</p>}
      {(p.more || (!q && hasMoreRails)) && (
        <button data-no-ico type="button" disabled={p.busy} className={`w-full min-h-11 ${more}`}
          onClick={() => { if (!grid && !q) setRails(n => n + 10); if (grid || q || !hasMoreRails) p.next(); }}>مشاهده بیشتر</button>
      )}
    </div>
  );
};
