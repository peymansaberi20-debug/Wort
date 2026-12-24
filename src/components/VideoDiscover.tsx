/** کشف ویدیو: برنامه‌های مناسب زبان‌آموز، دوره‌های DW و کانال‌های تلویزیون. همه از همان VideoHit استفاده می‌کنند. */
import React, { useEffect, useState } from 'react';
import { Play, Search } from 'lucide-react';
import { VideoHit, queryMediathek, searchYouTube, ytKey } from '../utils/videoSearch';
import { vid } from '../utils/videoLib';
import { FollowButton } from './FollowButton';
import { ChannelLogo } from './TvArt';
import { TvChannel } from './TvChannel';
import { MoreList } from './MoreList';

interface Item { id: string; name: string; note: string; color: string; q?: string; channel?: string; yt?: string }
const SHOWS: Item[] = [
  { id: 'einfach', name: 'tagesschau in Einfacher Sprache', note: 'اخبار روز با آلمانی ساده', color: '#14365c', q: 'Einfacher Sprache' },
  { id: 'logo', name: 'logo!', note: 'اخبار کودکان', color: '#9a3b22', q: 'logo!' },
  { id: 'maus', name: 'Die Sendung mit der Maus', note: 'توضیح سادهٔ چیزهای روزمره', color: '#8a5a0a', q: 'Sendung mit der Maus' },
  { id: 'terrax', name: 'Terra X', note: 'مستند علمی و تاریخی · سخت‌تر', color: '#1f4d3a', q: 'Terra X' },
];
const COURSES: Item[] = [
  { id: 'trainer', name: 'Deutschtrainer', note: 'A1', color: '#0b4f6c', q: 'Deutschtrainer', channel: 'DW', yt: 'DW Deutschtrainer' },
  { id: 'thema', name: 'Video-Thema', note: 'B1', color: '#3b3f46', q: 'Video-Thema', channel: 'DW', yt: 'DW Video-Thema Deutsch lernen' },
];
const NICOS = [['A1', '4-eDoThe6qo'], ['A2', 'Lg5P2w_Ro1c'], ['B1', 'LkufozluseI']];
const SENDER: Item[] = ([['ZDF', '#b85a10'], ['ARD', '#163a70'], ['DW', '#05506b'], ['ARTE', '#a4421f'], ['KiKA', '#2f6b35'], ['3sat', '#8e1f2b']] as const)
  .map(([n, color]) => ({ id: n, name: n, note: 'تازه‌ترین برنامه‌ها', color, channel: n }));
const ALL = [...SHOWS, ...COURSES, ...SENDER];
const cache = new Map<string, VideoHit[]>();

async function load(it: Item, q: string): Promise<VideoHit[]> {
  const queries = [
    ...(it.q ? [{ fields: ['title', 'topic'], query: it.q }] : []),
    ...(q ? [{ fields: ['title', 'topic'], query: q }] : []),
    ...(it.channel ? [{ fields: ['channel'], query: it.channel }] : []),
  ];
  const tv = await queryMediathek(queries, 500).catch(e => { if (it.yt && ytKey()) return []; throw e; });
  if (tv.length || !it.yt || !ytKey()) return tv;
  return (await searchYouTube(`${it.yt} ${q}`.trim())).filter(h => /DW|Deutsch/i.test(h.by));
}

const Title: React.FC<{ de: string; fa: string }> = ({ de, fa }) => (
  <div dir="ltr" className="flex items-baseline justify-between gap-2"><h2 className="text-base font-extrabold">{de}</h2><span dir="rtl" className="text-2xs text-muted">{fa}</span></div>
);

const isSender = (id: string) => SENDER.some(s => s.id === id);

export const DiscoverHome: React.FC<{ onOpen: (tab: string) => void; onWatch: (h: VideoHit) => void }> = ({ onOpen, onWatch }) => {
  const [hero, ...shows] = SHOWS;
  const tile = (it: Item, cls: string, big?: boolean) => (
    <button data-no-ico key={it.id} type="button" dir="ltr" onClick={() => onOpen(`d:${it.id}`)} style={{ background: it.color }}
      className={`relative overflow-hidden rounded-2xl text-white text-left p-3 flex flex-col justify-end shadow-sm active:scale-[.98] transition ${cls}`}>
      <span aria-hidden className="absolute -right-6 -top-8 w-28 h-28 rounded-full bg-white/10" />
      <span className={`font-extrabold leading-tight [overflow-wrap:anywhere] ${big ? 'text-xl' : 'text-sm'}`}>{it.name}</span>
      <span dir="rtl" className="text-2xs text-white/80 text-right self-stretch">{it.note}</span>
    </button>
  );
  return (
    <>
      <section className="space-y-2">
        <Title de="Zum Lernen" fa="برای زبان‌آموز" />
        {tile(hero, 'w-full h-32', true)}
        <div className="grid grid-cols-3 gap-2">{shows.map(s => tile(s, 'h-28'))}</div>
      </section>
      <section className="space-y-2">
        <Title de="Deutsch mit der DW" fa="دوره‌های ویدیویی" />
        <div data-no-swipe dir="ltr" className="flex gap-3 overflow-x-auto snap-x pb-1">
          {NICOS.map(([lvl, id]) => (
            <button data-no-ico key={id} type="button" className="snap-start shrink-0 w-52 text-left"
              onClick={() => onWatch({ src: 'youtube', id, page: `https://www.youtube.com/watch?v=${id}`, title: `Nicos Weg ${lvl}`, by: 'DW' })}>
              <span className="relative block">
                <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy" className="w-full aspect-video object-cover rounded-2xl" />
                <span className="absolute top-2 left-2 px-2 rounded-full bg-black/70 text-white text-2xs font-bold">{lvl}</span>
                <Play size={20} fill="currentColor" className="absolute bottom-2 right-2 text-white drop-shadow" />
              </span>
              <span className="block mt-1 text-xs font-bold">Nicos Weg · ganzer Film</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">{COURSES.map(c => tile(c, 'h-20'))}</div>
      </section>
      <section className="space-y-2">
        <Title de="Sender" fa="کانال‌ها" />
        <div className="grid grid-cols-3 gap-2">{SENDER.map(s => (
          <button data-no-ico key={s.id} type="button" onClick={() => onOpen(`d:${s.id}`)} style={{ background: s.color }} aria-label={s.name} className="h-14 rounded-2xl flex items-center justify-center active:scale-95 transition"><ChannelLogo name={s.name} size="h-9" /></button>
        ))}</div>
      </section>
    </>
  );
};

export const DiscoverPage: React.FC<{ tab: string; row: (h: VideoHit) => React.ReactNode; onWatch: (h: VideoHit) => void }> = ({ tab, row, onWatch }) => {
  const it = ALL.find(x => `d:${x.id}` === tab);
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<VideoHit[] | null>(null);
  const [err, setErr] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!it || isSender(it.id)) return;
    let dead = false;
    const key = `${it.id}|${q}`;
    setHits(cache.get(key) || null); setErr(false);
    load(it, q).then(h => { if (h.length) cache.set(key, h); if (!dead) setHits(h); })
      .catch(() => { if (!dead) setErr(true); });
    return () => { dead = true; };
  }, [it, q, retry]);
  if (!it) return null;
  if (isSender(it.id)) return <TvChannel channel={it.id} color={it.color} row={row} onWatch={onWatch} />;
  const follow = it.q && hits?.find(h => h.src === 'mediathek' && h.topic?.toLowerCase().includes(it.q!.toLowerCase()));
  return (
    <div className="space-y-2">
      <header dir="ltr" style={{ background: it.color }} className="rounded-2xl p-4 text-white">
        <h1 className="text-xl font-extrabold">{it.name}</h1>
        <p dir="rtl" className="text-2xs text-white/80 text-right">{it.note}</p>
      </header>
      {follow && <FollowButton key={vid(follow)} hit={follow} />}
      <form className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3" onSubmit={e => { e.preventDefault(); setQ(draft.trim()); }}>
        <button data-no-ico type="submit" aria-label="جستجو" className="text-muted"><Search size={16} /></button>
        <input dir="auto" value={draft} enterKeyHint="search" onChange={e => { setDraft(e.target.value); if (!e.target.value) setQ(''); }} placeholder={`جستجو در ${it.name}`} className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
      </form>
      {err ? <p role="alert" className="text-xs font-bold text-primary">دریافت نشد. <button data-no-ico type="button" className="underline" onClick={() => setRetry(n => n + 1)}>تلاش دوباره</button></p>
        : !hits ? <p role="status" className="text-xs text-muted">در حال دریافت…</p>
        : !hits.length ? <p className="text-xs text-muted">چیزی پیدا نشد.{it.yt && !ytKey() ? ' برای این دوره، کلید یوتیوب را در جستجوی ویدیو وارد کن.' : ''}</p>
        : <MoreList items={hits} render={row} />}
    </div>
  );
};
