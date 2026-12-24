/** کانال‌های یوتیوب در تب ویدیو: نوار کانال‌ها + خوراک، صفحهٔ کانال، افزودن کانال */
import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
import { CompactGrid, Heading } from './pod/PodHome';
import { ModalBackdrop } from './ModalBackdrop';
import { SaveButton, VideoThumb, watched } from './VideoCardParts';
import { btnPrimary, inp } from './ui';
import { followedChannels, thumbOf, useVideoLib, vid, type YtChannel } from '../utils/videoLib';
import { cachedFeed, channelFeed, findChannels, toggleChannel, channelPlaylists, playlistVideos, type Playlist, type Feed } from '../utils/ytChannels';
import { ytKey, type VideoHit } from '../utils/videoSearch';
import { score } from '../utils/podFuzzy';

const pill = (on: boolean) => `shrink-0 px-4 min-h-9 rounded-full text-xs font-bold ${on ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`;
const Avatar = ({ c, size }: { c: YtChannel; size: string }) => c.art
  ? <img src={c.art} alt="" referrerPolicy="no-referrer" loading="lazy" className={`${size} rounded-full object-cover shrink-0`} />
  : <span className={`${size} rounded-full bg-primary-soft text-primary font-bold flex items-center justify-center shrink-0`}>{c.title[0]}</span>;

const ago = (ts = 0) => {
  const d = Math.floor((Date.now() / 1000 - ts) / 86400);
  const f = new Intl.RelativeTimeFormat('de', { numeric: 'auto' });
  return d < 30 ? f.format(-d, 'day') : d < 365 ? f.format(-Math.floor(d / 30), 'month') : f.format(-Math.floor(d / 365), 'year');
};

export function useFeeds(ids: string[]) {
  const [feeds, setFeeds] = useState<Record<string, Feed>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const key = ids.join();
  const load = async (force = false, more?: string) => {
    setBusy(true); setError('');
    await Promise.all(ids.map(async id => {
      const old = cachedFeed(id);
      if (old) setFeeds(f => ({ [id]: old, ...f }));
      if (!ytKey()) return;
      try { const next = await channelFeed(id, { force, page: more }); setFeeds(f => ({ ...f, [id]: next })); }
      catch (e: any) { setError(navigator.onLine ? e.message : 'اینترنت وصل نیست؛ آخرین فهرست نمایش داده می‌شود.'); }
    }));
    setBusy(false);
  };
  useEffect(() => { load(); }, [key]);
  return { feeds, busy, error, load };
}

const AddChannel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const lib = useVideoLib();
  const mine = followedChannels(lib);
  const [key, setKey] = useState(ytKey);
  const [draft, setDraft] = useState('');
  const [q, setQ] = useState('');
  const [list, setList] = useState<YtChannel[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim() || busy) return;
    setBusy(true); setMsg('');
    try { const r = await findChannels(q); setList(r); if (!r.length) setMsg('کانالی پیدا نشد.'); }
    catch (err: any) { setMsg(err.message); }
    setBusy(false);
  };
  return (
    <ModalBackdrop onClose={onClose} isolate className="bg-black/50 flex items-end sm:items-center justify-center" aria-label="افزودن کانال">
      <div dir="rtl" className="w-full max-w-md max-h-[85dvh] flex flex-col gap-3 rounded-t-3xl sm:rounded-3xl border border-line bg-card text-ink p-4 text-right">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">افزودن کانال یوتیوب</p>
          <button data-no-ico type="button" aria-label="بستن" onClick={onClose} className="p-1 text-danger"><X size={18} /></button>
        </div>
        {!key ? (
          <form className="space-y-2" onSubmit={e => { e.preventDefault(); if (draft.trim()) { localStorage.setItem('shadow_yt_key', draft.trim()); setKey(draft.trim()); } }}>
            <p className="text-xs text-muted">برای کانال‌ها کلید YouTube Data API لازم است (یک بار).</p>
            <input dir="ltr" type="password" className={inp} value={draft} onChange={e => setDraft(e.target.value)} placeholder="YouTube API key" />
            <button type="submit" className={btnPrimary}>ذخیره</button>
          </form>
        ) : (
          <form onSubmit={run} className="flex gap-2">
            <input autoFocus dir="auto" className={`${inp} flex-1 min-w-0`} value={q} onChange={e => setQ(e.target.value)} enterKeyHint="search" placeholder="نام کانال، @handle یا لینک" />
            <button data-no-ico type="submit" aria-label="جستجو" disabled={busy} className={`${btnPrimary} disabled:animate-pulse`}><Search size={16} /></button>
          </form>
        )}
        {msg && <p className="text-xs text-muted" role="status">{msg}</p>}
        <div className="overflow-y-auto overscroll-contain space-y-2" dir="ltr">
          {list.map(c => {
            const on = mine.some(m => m.id === c.id);
            return (
              <div key={c.id} className="flex items-center gap-3">
                <Avatar c={c} size="w-11 h-11" />
                <span className="flex-1 min-w-0 truncate text-left text-sm font-bold">{c.title}</span>
                <button data-no-ico type="button" dir="rtl" aria-pressed={on} onClick={() => toggleChannel(c)} className={pill(on)}>{on ? 'دنبال می‌کنی' : 'دنبال کردن'}</button>
              </div>
            );
          })}
        </div>
      </div>
    </ModalBackdrop>
  );
};

type PlState = { items: any[]; next?: string; busy: boolean; error: string };
/** فهرست صفحه‌به‌صفحه برای پلی‌لیست‌ها و ویدیوهای داخلشان */
function usePaged(get: (page?: string) => Promise<{ items: any[]; next?: string }>) {
  const [s, set] = useState<PlState>({ items: [], busy: true, error: '' });
  const load = (page?: string) => {
    set(o => ({ ...o, busy: true, error: '' }));
    get(page).then(r => set(o => ({ items: page ? [...o.items, ...r.items] : r.items, next: r.next, busy: false, error: '' })))
      .catch(e => set(o => ({ ...o, busy: false, error: e.message })));
  };
  useEffect(() => { load(); }, []);
  return { ...s, load };
}
const More: React.FC<{ p: ReturnType<typeof usePaged>; empty: string }> = ({ p, empty }) => (
  <div dir="rtl" className="space-y-2">
    {p.busy && <p className="text-xs text-muted" role="status">در حال دریافت…</p>}
    {p.error && <p className="text-xs font-bold text-primary" role="alert">{p.error}</p>}
    {!p.busy && !p.error && !p.items.length && <p className="text-xs text-muted">{empty}</p>}
    {p.next && <button type="button" disabled={p.busy} onClick={() => p.load(p.next)} className="w-full min-h-10 rounded-full bg-primary-soft text-primary text-xs font-bold disabled:opacity-50">بیشتر</button>}
  </div>
);
const PlaylistVideos: React.FC<{ list: Playlist; c: YtChannel; onWatch: (h: VideoHit) => void }> = ({ list, c, onWatch }) => {
  const [q, setQ] = useState('');
  const p = usePaged(page => playlistVideos(list.id, c.id, page).then(r => ({ items: r.hits, next: r.next })));
  return (
    <div className="space-y-3">
      <h3 dir="auto" className="text-sm font-extrabold">{list.title}</h3>
      <input dir="auto" value={q} onChange={e => setQ(e.target.value)} aria-label="جستجو در این پلی‌لیست" placeholder="جستجو در این پلی‌لیست…" className={`${inp} w-full`} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" dir="ltr">
        {(p.items as VideoHit[]).filter(h => !q.trim() || score(q, h.title) > 0).map(h => <VideoCard key={h.id} h={h} progress={0} onWatch={onWatch} />)}
      </div>
      <More p={p} empty="ویدیویی در این پلی‌لیست نیست." />
    </div>
  );
};
const Playlists: React.FC<{ c: YtChannel; onWatch: (h: VideoHit) => void }> = ({ c, onWatch }) => {
  const p = usePaged(page => channelPlaylists(c.id, page).then(r => ({ items: r.list, next: r.next })));
  const [open, setOpen] = useState<Playlist | null>(null);
  const [q, setQ] = useState('');
  if (open) return (
    <div className="space-y-2">
      <button data-no-ico type="button" onClick={() => setOpen(null)} className="text-xs font-bold text-primary">همهٔ پلی‌لیست‌ها</button>
      <PlaylistVideos list={open} c={c} onWatch={onWatch} />
    </div>
  );
  return (
    <div className="space-y-3">
      <input dir="auto" value={q} onChange={e => setQ(e.target.value)} aria-label="جستجو در پلی‌لیست‌ها" placeholder="جستجو در پلی‌لیست‌ها…" className={`${inp} w-full`} />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3" dir="ltr">
        {(p.items as Playlist[]).filter(l => !q.trim() || score(q, l.title) > 0).map(l => (
          <button data-no-ico key={l.id} type="button" onClick={() => setOpen(l)} className="min-w-0 text-left space-y-1">
            {l.art && <img src={l.art} alt="" referrerPolicy="no-referrer" loading="lazy" className="w-full aspect-video rounded-xl object-cover" />}
            <span className="block text-xs font-bold line-clamp-2 [overflow-wrap:anywhere]">{l.title}</span>
            <span className="block text-2xs text-muted">{l.count} Videos</span>
          </button>
        ))}
      </div>
      <More p={p} empty="این کانال پلی‌لیستی ندارد." />
    </div>
  );
};

const VideoCard: React.FC<{ h: VideoHit; art?: YtChannel; progress: number; onWatch: (h: VideoHit) => void }> = ({ h, art, progress, onWatch }) => (
  <article className="min-w-0 space-y-2">
    <button data-no-ico type="button" aria-label={`پخش ${h.title}`} onClick={() => onWatch(h)} className="relative block w-full">
      <VideoThumb hit={h} progress={progress} className="w-full !rounded-2xl" />
    </button>
    <div className="flex gap-2 text-left">
      {art && <Avatar c={art} size="w-9 h-9" />}
      <button data-no-ico type="button" onClick={() => onWatch(h)} className="flex-1 min-w-0 text-left">
        <span className="block text-sm font-bold leading-snug line-clamp-2 [overflow-wrap:anywhere]">{h.title}</span>
        <span className="block text-2xs text-muted truncate">{h.by} · {ago(h.ts)}</span>
      </button>
      <SaveButton hit={h} />
    </div>
  </article>
);

/** page = 'yt:<channelId>' صفحهٔ یک کانال؛ بدون آن، بخش خانهٔ تب ویدیو */
export const YouTubeChannels: React.FC<{ page?: string; onOpen: (tab: string) => void; onWatch: (h: VideoHit) => void }> = ({ page, onOpen, onWatch }) => {
  const lib = useVideoLib();
  const mine = followedChannels(lib);
  const one = page ? lib.find(r => r.id === page)?.yt : undefined;
  const { feeds, busy, error, load } = useFeeds(one ? [one.id] : mine.map(c => c.id));
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState('');
  const [view, setView] = useState<'videos' | 'lists'>('videos');
  const picked = mine.find(c => c.id === sel);
  const all = (one ? feeds[one.id]?.hits || [] : mine.flatMap(c => feeds[c.id]?.hits || []).sort((a, b) => (b.ts || 0) - (a.ts || 0)));
  const list = all.filter(h => !picked || one || h.channelId === picked.id).filter(h => !q.trim() || score(q, h.title, h.by) > 0);
  const next = one && feeds[one.id]?.next;
  const on = !!one && mine.some(c => c.id === one.id);
  const refresh = (
    <button data-no-ico type="button" aria-label="تازه‌سازی" onClick={() => load(true)} disabled={busy} className="p-2 text-primary"><RefreshCw size={18} className={busy ? 'animate-spin' : ''} /></button>
  );
  return (
    <section className="space-y-3">
      {one ? (
        <div className="flex items-center gap-3" dir="ltr">
          <Avatar c={one} size="w-16 h-16" />
          <h2 className="flex-1 min-w-0 text-left text-lg font-extrabold [overflow-wrap:anywhere]">{one.title}</h2>
          {refresh}
          <button data-no-ico type="button" dir="rtl" aria-pressed={on} onClick={() => toggleChannel(one)} className={pill(on)}>{on ? 'دنبال می‌کنی' : 'دنبال کردن'}</button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2"><Heading title="YouTube" count={mine.length} />{!!mine.length && refresh}</div>
          <div data-no-swipe dir="ltr" className="flex gap-3 overflow-x-auto pb-1">
            <button data-no-ico type="button" onClick={() => setAdding(true)} className="shrink-0 w-16 flex flex-col items-center gap-1">
              <span className="w-14 h-14 rounded-full border-2 border-dashed border-primary text-primary flex items-center justify-center"><Plus size={22} /></span>
              <span className="text-2xs font-bold text-primary">کانال</span>
            </button>
            {mine.map(c => (
              <button data-no-ico key={c.id} type="button" aria-pressed={sel === c.id} onClick={() => setSel(sel === c.id ? '' : c.id)} className={`shrink-0 w-16 flex flex-col items-center gap-1 py-1 rounded-xl ${sel === c.id ? 'bg-primary-soft text-primary font-bold' : ''}`}>
                <Avatar c={c} size="w-14 h-14" />
                <span className="w-full truncate text-2xs">{c.title}</span>
              </button>
            ))}
          </div>
          {picked && (
            <div className="flex items-center justify-between gap-2" dir="ltr">
              <span className="min-w-0 truncate text-sm font-bold">{picked.title}</span>
              <button data-no-ico type="button" dir="rtl" onClick={() => onOpen(`yt:${picked.id}`)} className={pill(true)}>ورود به کانال</button>
            </div>
          )}
          {!mine.length && <p className="text-xs text-muted">کانال‌های دلخواهت را دنبال کن تا ویدیوهای تازه‌شان اینجا بیاید.</p>}
        </>
      )}
      {one && (
        <div className="flex gap-2">
          <button data-no-ico type="button" aria-pressed={view === 'videos'} onClick={() => setView('videos')} className={pill(view === 'videos')}>ویدیوها</button>
          <button data-no-ico type="button" aria-pressed={view === 'lists'} onClick={() => setView('lists')} className={pill(view === 'lists')}>پلی‌لیست‌ها</button>
        </div>
      )}
      {one && view === 'lists' ? <Playlists c={one} onWatch={onWatch} /> : <>
      {!!all.length && <input dir="auto" value={q} onChange={e => setQ(e.target.value)} aria-label="جستجو در ویدیوها" placeholder="جستجو در ویدیوها…" className={`${inp} w-full`} />}
      {!ytKey() && !!mine.length && <button type="button" onClick={() => setAdding(true)} className="text-xs font-bold text-primary underline">برای ویدیوهای تازه، کلید یوتیوب را وارد کن</button>}
      {error && <p className="text-xs font-bold text-primary" role="alert">{error}</p>}
      {busy && !all.length && <p className="text-xs text-muted" role="status">در حال گرفتن ویدیوها…</p>}
      {one ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" dir="ltr">
          {list.map(h => <VideoCard key={h.id} h={h} art={one} progress={watched(lib.find(r => r.id === vid(h)))} onWatch={onWatch} />)}
        </div>
      ) : !!list.length && (
        <CompactGrid onMore={() => {}} cards={list.map(h => ({ key: h.id, art: thumbOf(h), wide: true, show: `${h.by} · ${ago(h.ts)}`, title: h.title, mins: h.mins, onPlay: () => onWatch(h), onMore: () => onOpen(`yt:${h.channelId}`) }))} />
      )}
      {next && !q && (
        <button type="button" disabled={busy} onClick={() => load(false, next)} className="w-full min-h-10 rounded-full bg-primary-soft text-primary text-xs font-bold disabled:opacity-50">ویدیوهای بیشتر</button>
      )}
      </>}
      {adding && <AddChannel onClose={() => { setAdding(false); if (ytKey()) load(); }} />}
    </section>
  );
};
