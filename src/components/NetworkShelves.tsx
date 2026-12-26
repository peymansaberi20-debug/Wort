/** فیلم و انیمیشن شبکه‌ها: یک ردیف برای هر شبکه، صفحهٔ شبکه، فهرست قسمت‌های سریال */
import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Layers } from 'lucide-react';
import { Tile } from './TvChannel';
import { ChannelLogo, EpArt } from './TvArt';
import { showEpisodes } from '../utils/tvFeed';
import { classify, episodeOrder, isKids, loadShelf, shelves, type FilmItem, type Shelf } from '../utils/filmCatalog';
import type { VideoHit } from '../utils/videoSearch';

export interface Net { name: string; channel?: string; color: string }
type Props = { cc: boolean; onWatch: (h: VideoHit) => void; onTopic: (t: string) => void };
const more = 'rounded-2xl bg-primary-soft text-primary text-xs font-bold disabled:opacity-50';
const grid = 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3';
const Status: React.FC<{ busy: boolean; failed?: boolean; empty: boolean; retry: () => void }> = ({ busy, failed, empty, retry }) => (
  <>
    {busy && <p dir="rtl" role="status" className="text-xs text-muted">در حال دریافت…</p>}
    {!busy && failed && <p dir="rtl" role="alert" className="text-xs font-bold text-primary">بخشی دریافت نشد. <button data-no-ico type="button" onClick={retry} className="underline">تلاش دوباره</button></p>}
    {!busy && !failed && empty && <p dir="rtl" className="text-xs text-muted">چیزی پیدا نشد.</p>}
  </>
);

function useShelf(channel: string, start: boolean) {
  const [s, set] = useState<Shelf | undefined>(() => shelves.get(channel));
  const [busy, setBusy] = useState(false);
  const load = async () => { if (busy) return; setBusy(true); set(await loadShelf(channel)); setBusy(false); };
  useEffect(() => { if (start && !s) load(); }, [start]);
  const items = s ? classify(s.hits, isKids(channel)) : [];
  return { items, busy, failed: s?.failed, more: !!s?.open.length, loaded: !!s, load };
}

/** سریال مثل چند ویدیوی روی هم دیده می‌شود */
const Card: React.FC<{ it: FilmItem; cls?: string; net: string } & Pick<Props, 'onWatch' | 'onTopic'>> = ({ it, cls = '', net, onWatch, onTopic }) => !it.series
  ? <Tile h={it.hit} onWatch={onWatch} cls={cls} />
  : (
    <button data-no-ico type="button" onClick={() => onTopic(`${net}~${it.hit.topic || it.title}`)} className={`flex flex-col items-stretch justify-start snap-start text-left min-w-0 ${cls}`}>
      <span className="relative block pt-2">
        <span aria-hidden className="absolute top-0 inset-x-4 h-4 rounded-t-xl bg-line" />
        <span aria-hidden className="absolute top-1 inset-x-2 h-4 rounded-t-xl bg-muted/50" />
        <EpArt hit={it.hit} className="w-full aspect-video rounded-xl ring-2 ring-card" />
        <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 px-1.5 rounded-md bg-black/75 text-white text-2xs font-bold"><Layers size={12} aria-hidden />Serie</span>
      </span>
      <span lang="de" className="block mt-1.5 text-xs font-bold leading-snug line-clamp-2 min-h-[2lh] [overflow-wrap:anywhere]">{it.title}</span>
    </button>
  );

const Row: React.FC<{ net: Net } & Props> = ({ net, cc, onWatch, onTopic }) => {
  const box = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '200px' });
    io.observe(box.current);
    return () => io.disconnect();
  }, []);
  const s = useShelf(net.channel || net.name, seen);
  const items = s.items.filter(i => !cc || i.subs);
  const open = () => onTopic(net.name);
  return (
    <section ref={box} className="space-y-2 min-h-32">
      <h2 className="text-base font-extrabold">
        <button data-no-ico type="button" onClick={open} className="flex items-center gap-2"><ChannelLogo name={net.name} size="h-6" />{net.name}<ChevronRight size={18} aria-hidden className="text-primary" /></button>
      </h2>
      {!!items.length && (
        <div data-no-swipe className="flex gap-3 overflow-x-auto snap-x pb-1">
          {items.slice(0, 12).map(it => <Card key={it.key} it={it} cls="shrink-0 w-44" net={net.name} onWatch={onWatch} onTopic={onTopic} />)}
          <button data-no-ico type="button" onClick={open} className={`shrink-0 w-28 ${more}`}>مشاهده بیشتر</button>
        </div>
      )}
      <Status busy={s.busy} failed={s.failed} empty={s.loaded && !items.length} retry={s.load} />
    </section>
  );
};

const NetPage: React.FC<{ net: Net } & Props> = ({ net, cc, onWatch, onTopic }) => {
  const s = useShelf(net.channel || net.name, true);
  const items = s.items.filter(i => !cc || i.subs);
  return (
    <div className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-extrabold"><ChannelLogo name={net.name} size="h-9" />{net.name}</h2>
      <div className={grid}>{items.map(it => <Card key={it.key} it={it} net={net.name} onWatch={onWatch} onTopic={onTopic} />)}</div>
      <Status busy={s.busy} failed={s.failed} empty={s.loaded && !items.length} retry={s.load} />
      {s.more && <button data-no-ico type="button" disabled={s.busy} onClick={s.load} className={`w-full min-h-11 ${more}`}>مشاهده بیشتر</button>}
    </div>
  );
};

const Episodes: React.FC<{ net: Net; show: string; cc: boolean; onWatch: (h: VideoHit) => void }> = ({ net, show, cc, onWatch }) => {
  const [list, setList] = useState<VideoHit[]>([]);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const load = () => {
    const channel = net.channel || net.name;
    // همان املای نام شبکه که در نتیجه‌ها آمده است
    const exact = shelves.get(channel)?.hits.find(h => h.topic === show)?.channel || channel;
    setBusy(true); setFailed(false);
    showEpisodes({ channel: exact, topic: show }).then(l => setList([...l].sort(episodeOrder))).catch(() => setFailed(true)).finally(() => setBusy(false));
  };
  useEffect(load, []);
  const hits = list.filter(h => !cc || !!h.subs);
  return (
    <div className="space-y-3">
      <h2 lang="de" className="text-lg font-extrabold [overflow-wrap:anywhere]">{show}</h2>
      <div className={grid}>{hits.map(h => <Tile key={h.id} h={h} onWatch={onWatch} cls="" />)}</div>
      <Status busy={busy} failed={failed} empty={!hits.length} retry={load} />
    </div>
  );
};

/** topic خالی: ردیف‌ها؛ «شبکه»: صفحهٔ شبکه؛ «شبکه~سریال»: قسمت‌ها */
export const NetworkShelves: React.FC<{ nets: Net[]; topic: string } & Props> = ({ nets, topic, ...p }) => {
  const [name, ...rest] = topic.split('~');
  const net = nets.find(n => n.name === name);
  if (net) return rest.length ? <Episodes key={topic} net={net} show={rest.join('~')} cc={p.cc} onWatch={p.onWatch} /> : <NetPage key={name} net={net} {...p} />;
  return <div className="space-y-6">{nets.map(n => <Row key={n.name} net={n} {...p} />)}</div>;
};
