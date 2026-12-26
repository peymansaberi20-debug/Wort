/** صفحهٔ یک شبکه به سبک ZDF Mediathek: قسمت شاخص، ردیف‌های افقی با کاشی بزرگ و کوچک، صفحهٔ کامل هر برنامه */
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { ChevronRight, Search } from 'lucide-react';
import { cleanName, dedupeHits, topicKey } from '../utils/tvDedupe';
import { queryMediathekPage, searchYouTube, ytKey, type VideoHit } from '../utils/videoSearch';
import { SubsOnly, useSubsOnly } from './SubsOnly';
import { ChannelLogo, EpArt } from './TvArt';
import { FollowButton } from './FollowButton';

const more = 'rounded-2xl bg-primary-soft text-primary text-xs font-bold disabled:opacity-50';
const date = (h: VideoHit) => [h.ts ? new Date(h.ts * 1000).toLocaleDateString('de-DE') : '', h.mins ? `${h.mins} min` : ''].filter(Boolean).join(' · ');

type Pages = { hits: VideoHit[]; offset: number; more: boolean; busy: boolean; error: boolean };
/** تا بستن برنامه: برگشت از برنامه یا پخش، همان فهرست و همان جای صفحه را نشان دهد */
const pageCache = new Map<string, { at: number; s: Pages }>();
type View = { q: string; rails: number; y?: number };
const views = new Map<string, View>();
const viewOf = (key: string): View => views.get(key) || { q: '', rails: 10 };
/** باز کردن دوبارهٔ شبکه از صفحهٔ اصلی، از بالا شروع شود */
export const resetChannelViews = () => views.clear();

/** جستجوی سرور کلمه‌ای است («ARD» ممکن است ARD-alpha را هم بیاورد) */
const sameChannel = (a = '', b = '') => a.toLowerCase().split('.')[0] === b.toLowerCase().split('.')[0];

/** همهٔ قسمت‌ها، صفحه‌به‌صفحه */
function usePages(channel: string, topic: string, q: string, term = '', yt = '') {
  const key = JSON.stringify([channel, topic, q, term, yt, ytKey()]);
  const cached = () => { const c = pageCache.get(key); return c && Date.now() - c.at < 10 * 60_000 ? c.s : undefined; };
  const [s, set] = useState<Pages>(() => cached() || { hits: [], offset: 0, more: false, busy: true, error: false });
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
        const add = r.hits.filter(h => (!channel || sameChannel(h.channel, channel)) && (!topic || topicKey(h.topic) === topicKey(topic)) && !seen.has(h.id) && !!seen.add(h.id));
        const next = { hits: dedupeHits([...o.hits, ...add]), offset: offset + size, more: r.more, busy: false, error: false };
        pageCache.set(key, { at: Date.now(), s: next });
        return next;
      });
    }).catch(() => { if (live()) set(o => ({ ...o, busy: false, error: true })); });
  };
  useEffect(() => {
    let on = true;
    const have = cached();
    if (have) set(have); else load(0, () => on);
    return () => { on = false; };
  }, [key]);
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
    <h2 lang="de" className="text-base font-extrabold">
      {onAll ? <button data-no-ico type="button" onClick={onAll} className="flex items-center gap-1 max-w-full text-left"><span className="min-w-0 [overflow-wrap:anywhere]">{title}</span><ChevronRight size={18} aria-hidden className="shrink-0 text-primary" /></button> : title}
    </h2>
    <div data-no-swipe className="flex gap-3 overflow-x-auto snap-x pb-1">
      {hits.slice(0, 12).map(h => <Tile key={h.id} h={h} onWatch={onWatch} cls={`shrink-0 ${big ? 'w-[75%] max-w-[20rem]' : 'w-40'}`} />)}
      {onAll && <button data-no-ico type="button" onClick={onAll} className={`shrink-0 w-28 ${more}`}>مشاهده بیشتر</button>}
    </div>
  </section>
);

type ChannelProps = { channel?: string; name: string; term?: string; yt?: string; color: string; row: (h: VideoHit) => React.ReactNode; onWatch: (h: VideoHit) => void; topic: string; onTopic: (t: string) => void };

/** فهرست برنامه‌ها (topic خالی) یا صفحهٔ یک برنامه؛ برنامهٔ باز را میزبان نگه می‌دارد تا «بازگشت» یک صفحه عقب برود */
export const TvChannel: React.FC<ChannelProps> = p => <ChannelView key={p.topic} {...p} />;

const ChannelView: React.FC<ChannelProps> = ({ channel = '', name, term, yt, color, row, onWatch, topic, onTopic }) => {
  const viewKey = `${name}|${topic}`;
  const [draft, setDraft] = useState(() => viewOf(viewKey).q);
  const [q, setQ] = useState(() => viewOf(viewKey).q);
  const [rails, setRails] = useState(() => viewOf(viewKey).rails);
  const pages = usePages(channel, topic, q, term, yt);
  const [cc, setCc] = useSubsOnly();
  // یوتیوبِ دوره‌های DW از قبل با فیلتر زیرنویس جستجو می‌شود
  const p = { ...pages, hits: cc ? pages.hits.filter(h => h.src === 'youtube' || !!h.subs) : pages.hits };
  // دو املای یک نام (خط تیره، فاصله، حروف بزرگ) یک ردیف است
  const groups = new Map<string, { title: string; hits: VideoHit[] }>();
  p.hits.forEach(h => {
    const title = cleanName(h.topic || name), k = topicKey(title);
    const g = groups.get(k) || { title, hits: [] };
    g.hits.push(h);
    groups.set(k, g);
  });
  const topics = [...groups.values()];
  // برنامهٔ تکی (logo!، Maus و …): همهٔ قسمت‌ها در یک شبکه
  const grid = !!topic || (!!term && !q && topics.length < 3);
  const hasMoreRails = !grid && topics.length > rails;

  const leave = () => views.set(viewKey, { q, rails, y: window.scrollY });
  const watch = (h: VideoHit) => { leave(); onWatch(h); };
  const open = (t: string) => { leave(); onTopic(t); };
  const ready = p.hits.length > 0;
  useLayoutEffect(() => {
    const v = views.get(viewKey);
    if (!ready || v?.y === undefined) return;
    // بعد از اسکرولِ «برو بالا»ی میزبان اجرا شود
    const f = requestAnimationFrame(() => { window.scrollTo({ top: v.y }); views.set(viewKey, { q: v.q, rails: v.rails }); });
    return () => cancelAnimationFrame(f);
  }, [ready, viewKey]);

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
      {topic && p.hits[0] && <FollowButton key={topic} hit={p.hits[0]} />}
      {grid ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {p.hits.map((h, i) => <Tile key={h.id} h={h} onWatch={watch} cls={i % 7 === 6 ? 'col-span-2' : ''} />)}
        </div>
      ) : q ? <div onClickCapture={leave} className="space-y-2">{p.hits.map(row)}</div> : (
        <>
          {!!p.hits.length && <Rail title="Neu" hits={p.hits} big onWatch={watch} />}
          {topics.slice(0, rails).map(({ title, hits }, i) => <Rail key={title} title={title} hits={hits} big={i % 3 === 2} onAll={() => open(title)} onWatch={watch} />)}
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
