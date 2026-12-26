import { VideoWords } from './VideoWords';
import { FilmsPage } from './FilmsPage';
import { ShadowLink } from './TabExtras';
import { ChannelLogo } from './TvArt';
import { MoreList } from './MoreList';
import { PageTabs } from './PageTabs';
/** صفحهٔ اصلی تب ویدیو، هم‌شکل تب پادکست: Weiter، Abos، Neu، Gespeichert، Ordner، Übungen */
import React, { useState } from 'react';
import { ChevronRight, Folder, Play, Search, Settings, Star, Trash2, X } from 'lucide-react';
import { CompactGrid, Heading, type Card } from './pod/PodHome';
import { DiscoverHome, DiscoverPage, SENDER } from './VideoDiscover';
import { resetChannelViews } from './TvChannel';
import { Art } from './pod/Art';
import { askConfirm } from '../utils/feedback';
import { ShowHero } from './pod/ShowHero';
import { YouTubeChannels, useFeeds } from './YouTubeChannels';
import { ytKey } from '../utils/videoSearch';
import { SortSelect } from './SortSelect';
import { ModalBackdrop } from './ModalBackdrop';
import { followed, followedChannels, patch, showId, thumbOf, toggleFollow, toggleSave, useVideoLib, vid, type TvShow, type VRec } from '../utils/videoLib';
import { useTvFeed } from '../utils/tvFeed';
import { score } from '../utils/podFuzzy';
import type { VideoHit } from '../utils/videoSearch';
import type { ShadowClip } from '../utils/shadowStore';

type Part = 'all' | 'mine' | 'learn' | 'films' | 'channels' | 'words';
const PARTS: [Part, string][] = [['all', 'همه'], ['mine', 'برای من'], ['learn', 'یادگیری'], ['films', 'فیلم'], ['channels', 'کانال‌ها'], ['words', 'واژه در ویدیو']];
let lastPart: Part = 'all';
let lastTab = ''; // برگشت از پخش، همان فهرست را نشان دهد

type Order = 'newest' | 'oldest' | 'alpha' | 'count';
const names = new Intl.Collator(['de', 'fa'], { sensitivity: 'base', numeric: true });
/** list به ترتیب «تازه‌ترین اول» داده می‌شود */
const ordered = <T,>(list: T[], order: Order, name: (x: T) => string, count?: (x: T) => number): T[] =>
  order === 'alpha' ? [...list].sort((a, b) => names.compare(name(a), name(b)))
  : order === 'count' && count ? [...list].sort((a, b) => count(b) - count(a))
  : order === 'oldest' ? [...list].reverse() : list;
/** ترتیب انتخابی روی همین دستگاه می‌ماند */
const useOrder = (key: string) => {
  const [v, set] = useState<Order>(() => { try { return (localStorage.getItem(key) as Order) || 'newest'; } catch { return 'newest'; } });
  return [v, (o: Order) => { set(o); try { localStorage.setItem(key, o); } catch { /* حافظه پر */ } }] as const;
};
const isTvClip = (c: ShadowClip) => c.kind === 'video' && c.source?.type !== 'youtube';
const meta = (h: VideoHit) => [h.ts ? new Date(h.ts * 1000).toLocaleDateString('de-DE') : '', h.mins ? `${h.mins} min` : ''].filter(Boolean).join(' · ');

export const FolderSelect: React.FC<{ id: string; className?: string }> = ({ id, className = 'max-w-[8rem]' }) => {
  const lib = useVideoLib();
  const folders = lib.filter(r => r.name && !r.del);
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState('');
  const close = () => { setAsking(false); setName(''); };
  /** پوشهٔ هم‌نام دوباره ساخته نمی‌شود */
  const create = () => {
    const n = name.trim();
    if (!n) return;
    let f = folders.find(x => x.name === n)?.id;
    if (!f) { f = `f_${Date.now()}`; patch(f, { name: n }); }
    patch(id, { folder: f });
    close();
  };
  return (
    <>
      <select aria-label="پوشه" value={folders.find(f => f.id === lib.find(r => r.id === id)?.folder)?.id || ''} onChange={e => (e.target.value === '__new' ? setAsking(true) : patch(id, { folder: e.target.value }))} className={`${className} min-w-0 bg-card border border-line rounded-lg text-2xs p-1`}>
        <option value="">بدون پوشه</option>
        {folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        <option value="__new">+ پوشهٔ جدید</option>
      </select>
      {asking && (
        <ModalBackdrop onClose={close} isolate className="bg-black/50 flex items-center justify-center p-4" aria-label="پوشهٔ جدید">
          <form dir="rtl" onSubmit={e => { e.preventDefault(); create(); }} className="w-full max-w-xs rounded-2xl border border-line bg-card text-ink p-4 space-y-3 text-right">
            <p className="text-sm font-bold">پوشهٔ جدید</p>
            <input autoFocus dir="auto" value={name} onChange={e => setName(e.target.value)} aria-label="نام پوشه" placeholder="نام پوشه" className="w-full bg-card border border-line rounded-xl px-3 py-2 text-sm outline-none focus:border-primary" />
            <div className="flex gap-2">
              <button data-no-ico type="submit" disabled={!name.trim()} className="flex-1 h-10 rounded-xl bg-primary-solid text-white text-xs font-bold disabled:opacity-40">ساختن</button>
              <button data-no-ico type="button" onClick={close} className="flex-1 h-10 rounded-xl border border-line text-xs font-bold">انصراف</button>
            </div>
          </form>
        </ModalBackdrop>
      )}
    </>
  );
};

export const VideoLibrary: React.FC<{
  clips: ShadowClip[]; onWatch: (h: VideoHit) => void; onClip: (id: string) => void;
  onShadowing?: () => void;
  renderClips: (list: ShadowClip[]) => React.ReactNode;
}> = ({ clips: all, onWatch, onClip, onShadowing, renderClips }) => {
  // تمرین‌های فقط‌صوتی (بدون تصویر) در تب ویدیو نشان داده نمی‌شوند
  const clips = all.filter(c => c.kind === 'video' || c.source?.type === 'youtube');
  const lib = useVideoLib();
  const [tab, setTabState] = useState(lastTab);
  const [name, setName] = useState('');
  const [part, setPartState] = useState<Part>(lastPart);
  const setPart = (p: Part) => { lastPart = p; setPartState(p); };
  const mineOn = part === 'all' || part === 'mine';
  const setTab = (t: string) => { lastTab = t; setTabState(t); setQ(''); window.scrollTo({ top: 0 }); };
  const [q, setQ] = useState('');
  const [videoOrder, setVideoOrder] = useOrder('wb_video_order_v1');
  const [folderOrder, setFolderOrder] = useOrder('wb_folder_order_v1');
  const abos = followed(lib);
  const shows = abos.map(r => r.follow!);
  const feed = useTvFeed(shows);
  // Abos و Neu هم برنامه‌های تلویزیون را دارند و هم کانال‌های یوتیوب
  const channels = followedChannels(lib);
  const yt = useFeeds(channels.map(c => c.id));
  const newest = [...feed.newest, ...channels.flatMap(c => yt.feeds[c.id]?.hits || [])].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const aboCount = shows.length + channels.length;
  // تنظیمات پوشه‌ها بالای صفحهٔ Ordner
  const [manage, setManage] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [target, setTarget] = useState('');
  // صفحهٔ برنامه بعد از لغو دنبال‌کردن هم باز می‌ماند
  const page = tab.startsWith('tv:') ? lib.find(r => r.id === tab)?.follow : undefined;
  const pageFeed = useTvFeed(page && !shows.some(s => showId(s) === tab) ? [page] : []);
  const folders = lib.filter(r => r.name && !r.del);
  const saved = lib.filter(r => r.saved && r.hit).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
  const cont = lib.filter(r => r.hit && r.seen && (r.pos || 0) > 5 && (r.pos || 0) < (r.dur || Infinity) * 0.95).sort((a, b) => b.seen! - a.seen!).slice(0, 10);
  const folder = folders.find(f => f.id === tab);
  const open = ['saved', 'clips', 'abos', 'neu', 'ordner'].includes(tab) || folder || page ? tab : '';

  const videoCard = (r: VRec): Card => ({ key: r.id, hit: r.hit, art: thumbOf(r.hit!), tv: r.hit!.src === 'mediathek', show: r.hit!.by, title: r.hit!.title, onPlay: () => onWatch(r.hit!) });
  const clipCard = (c: ShadowClip): Card => ({ key: c.id, tv: isTvClip(c), art: c.source?.type === 'youtube' ? `https://i.ytimg.com/vi/${c.source.id}/mqdefault.jpg` : undefined, show: [c.lvl, `${c.segs.length} جمله`].filter(Boolean).join(' · '), title: c.title, onPlay: () => onClip(c.id) });

  /** ردیف ویدیو؛ برای ذخیره‌ها (r) و قسمت‌های برنامهٔ دنبال‌شده (hit) یکی است */
  const row = (hit: VideoHit, r?: VRec) => {
    const on = lib.some(x => x.id === vid(hit) && x.saved);
    return (
      <div key={r?.id || vid(hit)} className="flex items-center gap-2 p-2.5 rounded-2xl border border-line bg-card" dir="ltr">
        <button data-no-ico type="button" aria-label={`پخش ${hit.title}`} onClick={() => onWatch(hit)} className="shrink-0"><Art src={thumbOf(hit)} tv={hit.src === 'mediathek'} className="w-14 h-14 rounded-xl" /></button>
        <div className="flex-1 min-w-0 text-left">
          <p className="text-2xs text-muted truncate">{hit.by}</p>
          <button data-no-ico type="button" onClick={() => onWatch(hit)} className="text-left text-xs font-bold line-clamp-2 [overflow-wrap:anywhere]">{hit.title}</button>
          {!!meta(hit) && <p className="text-2xs text-muted">{meta(hit)}</p>}
          {r && <FolderSelect id={r.id} />}
        </div>
        <button data-no-ico type="button" aria-label={on ? 'حذف از ذخیره‌ها' : 'ذخیره'} aria-pressed={on} onClick={() => toggleSave(hit)} className="p-2 text-primary shrink-0"><Star size={18} fill={on ? 'currentColor' : 'none'} /></button>
      </div>
    );
  };
  const removeFolder = async (id: string, label: string) => {
    if (!(await askConfirm('حذف پوشه', `«${label}» حذف شود؟ ویدیوها پاک نمی‌شوند.`, 'حذف'))) return;
    lib.filter(r => r.folder === id).forEach(r => patch(r.id, { folder: '' }));
    patch(id, { del: true });
    setPicked(p => p.filter(x => x !== id));
    if (tab === id) setTab('ordner');
  };
  /** محتوای پوشه‌های انتخاب‌شده به پوشهٔ مقصد می‌رود و بقیه حذف می‌شوند */
  const mergeFolders = async () => {
    const chosen = folders.filter(f => picked.includes(f.id));
    const to = chosen.find(f => f.id === target) || chosen[0];
    if (!to || chosen.length < 2) return;
    if (!(await askConfirm('ادغام پوشه‌ها', `${chosen.length} پوشه در «${to.name}» ادغام شوند؟ ویدیوها پاک نمی‌شوند.`, 'ادغام'))) return;
    const rest = chosen.filter(f => f.id !== to.id).map(f => f.id);
    lib.filter(r => r.folder && rest.includes(r.folder)).forEach(r => patch(r.id, { folder: to.id }));
    rest.forEach(id => patch(id, { del: true }));
    setPicked([]); setTarget('');
  };
  const empty = (t: string) => <p className="text-xs text-muted">{t}</p>;
  const match = (title: string, by?: string) => !q.trim() || score(q, title, by) > 0;
  const searchBox = (label: string) => (
    <div className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3">
      <Search size={16} className="text-muted shrink-0" />
      <input dir="auto" value={q} onChange={e => setQ(e.target.value)} enterKeyHint="search" aria-label={label} placeholder={label} className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
      {q && <button data-no-ico type="button" aria-label="پاک کردن" onClick={() => setQ('')} className="p-1 text-muted"><X size={16} /></button>}
    </div>
  );
  const status = (f: typeof feed) => (
    <>
      {f.busy && <p className="text-xs text-muted" role="status">در حال گرفتن قسمت‌های تازه…</p>}
      {f.error && <p className="text-xs font-bold text-primary" role="alert">{f.error} <button data-no-ico type="button" onClick={f.retry} className="underline">تلاش دوباره</button></p>}
    </>
  );

  const showCard = (s: TvShow): Card => {
    const e = feed.episodes(s)[0];
    const openPage = () => setTab(showId(s));
    return { key: showId(s), tv: true, logo: s.channel, show: s.topic, title: e?.title || 'Neueste Folge', mins: e?.mins, onTitle: openPage, onPlay: e ? () => onWatch(e) : openPage };
  };
  const epCard = (h: VideoHit): Card => ({ key: vid(h), hit: h, art: thumbOf(h), wide: h.src === 'youtube', tv: h.src === 'mediathek', logo: h.src === 'mediathek' ? h.channel : undefined, show: h.src === 'mediathek' ? h.topic || h.by : h.by, title: h.title, mins: h.mins, onPlay: () => onWatch(h) });
  const back = <button data-no-ico data-back type="button" onClick={() => setTab(page ? 'abos' : folder ? 'ordner' : '')} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>;
  const channelCard = (c: (typeof channels)[number]): Card => {
    const e = yt.feeds[c.id]?.hits[0];
    const openPage = () => setTab(`yt:${c.id}`);
    return { key: `yt:${c.id}`, art: c.art, show: 'YouTube', title: c.title, onTitle: openPage, onMore: openPage, onPlay: e ? () => onWatch(e) : openPage };
  };
  const noAbos = 'یک برنامهٔ تلویزیون یا کانال یوتیوب را دنبال کن تا اینجا بیاید.';
  const newStatus = <>{status(feed)}{yt.busy && <p className="text-xs text-muted" role="status">در حال گرفتن ویدیوهای کانال‌ها…</p>}{yt.error && <p className="text-xs font-bold text-primary" role="alert">{yt.error}</p>}{!ytKey() && !!channels.length && <p className="text-xs text-muted">برای ویدیوهای تازهٔ کانال‌ها، کلید یوتیوب را در بخش YouTube وارد کن.</p>}</>;
  const noNew = aboCount ? 'هنوز قسمتی دریافت نشده است.' : 'با دنبال کردن برنامه‌ها، قسمت‌های تازه اینجا می‌آیند.';

  if (tab.startsWith('yt:')) return (
    <div className="space-y-2 pb-16">
      {back}
      <YouTubeChannels key={tab} page={tab} onOpen={setTab} onWatch={onWatch} />
    </div>
  );

  if (tab.startsWith('d:')) {
    // «d:ZDF» فهرست برنامه‌هاست و «d:ZDF|نام برنامه» صفحهٔ همان برنامه
    const [base, ...rest] = tab.split('|');
    const topic = rest.join('|');
    return (
      <div className="space-y-2 pb-16">
        {topic ? <button data-no-ico data-back type="button" onClick={() => setTab(topic.includes('~') ? `${base}|${topic.split('~')[0]}` : base === 'd:films' && part === 'films' ? '' : base)} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button> : back}
        <DiscoverPage key={base} tab={base} row={h => row(h)} onWatch={onWatch} topic={topic} onTopic={t => setTab(`${base}|${t}`)} />
      </div>
    );
  }

  if (page) {
    const source = shows.some(s => showId(s) === tab) ? feed : pageFeed;
    const all = source.episodes(page), list = all.filter(h => match(h.title));
    return (
      <div className="space-y-2 pb-16">
        {back}
        <ShowHero tv show={{ id: 0, title: page.topic, by: page.channel, art: '' }} fav={shows.some(s => showId(s) === tab)} onFav={() => toggleFollow(page)} />
        {searchBox('جستجو در قسمت‌های این برنامه…')}
        {status(source)}
        <MoreList items={list} render={h => row(h)} />
        {!list.length && !source.busy && empty(q ? 'چیزی پیدا نشد.' : 'قسمتی پیدا نشد.')}
      </div>
    );
  }

  if (tab === 'abos' || tab === 'neu') return (
    <div className="space-y-2 pb-16">
      {back}
      <Heading title={tab === 'abos' ? 'Abos' : 'Neu'} count={tab === 'abos' ? aboCount : newest.length} />
      {newStatus}
      {tab === 'neu' ? <MoreList items={newest} render={h => row(h)} /> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-8 gap-3">
          {shows.map(s => (
            <button data-no-ico key={showId(s)} type="button" dir="ltr" onClick={() => setTab(showId(s))} className="min-w-0 flex flex-col justify-start text-left active:scale-95 transition">
              <span className="w-full aspect-square rounded-2xl shadow-sm border border-line bg-white flex items-center justify-center"><ChannelLogo name={s.channel} size="h-1/2" /></span>
              <span className="block text-xs font-bold leading-snug line-clamp-2 min-h-[2lh] mt-1.5 [overflow-wrap:anywhere]">{s.topic}</span>
              <ChannelLogo name={s.channel} size="h-4" />
            </button>
          ))}
          {channels.map(c => (
            <button data-no-ico key={c.id} type="button" dir="ltr" onClick={() => setTab(`yt:${c.id}`)} className="min-w-0 flex flex-col justify-start text-left active:scale-95 transition">
              <Art src={c.art} className="w-full aspect-square rounded-2xl shadow-sm" />
              <span className="block text-xs font-bold leading-snug line-clamp-2 min-h-[2lh] mt-1.5 [overflow-wrap:anywhere]">{c.title}</span>
              <span className="block text-2xs text-muted truncate">YouTube</span>
            </button>
          ))}
        </div>
      )}
      {tab === 'abos' && !aboCount && empty(noAbos)}
      {tab === 'neu' && !newest.length && !feed.busy && !yt.busy && empty(noNew)}
    </div>
  );

  const size = (id: string) => saved.filter(r => r.folder === id).length + clips.filter(c => lib.some(r => r.id === `clip:${c.id}` && r.folder === id)).length;
  // زمان ساخت در خود شناسه است (f_…)؛ updatedAt با تغییر نام عوض می‌شود
  const sortedFolders = ordered([...folders].sort((a, b) => Number(b.id.slice(2)) - Number(a.id.slice(2))), folderOrder, f => f.name!, f => size(f.id));

  if (tab === 'ordner') {
    const chosen = folders.filter(f => picked.includes(f.id));
    return (
      <div className="space-y-3 pb-16">
        {back}
        <div dir="ltr" className="flex items-center justify-between gap-2">
          <Heading title="Ordner" count={folders.length} />
          <button data-no-ico type="button" aria-pressed={manage} onClick={() => { setManage(!manage); setPicked([]); }} className={`h-10 px-3 flex items-center gap-1.5 rounded-xl text-xs font-bold ${manage ? 'bg-primary-solid text-white' : 'bg-primary-soft text-primary'}`}><Settings size={16} />{manage ? 'پایان' : 'تنظیمات'}</button>
        </div>
        {manage && (
          <div className="space-y-2 rounded-2xl border border-line bg-card p-3">
            <form className="flex gap-2" onSubmit={e => { e.preventDefault(); const n = name.trim(); if (n && !folders.some(f => f.name === n)) { patch(`f_${Date.now()}`, { name: n }); setName(''); } }}>
              <input dir="auto" value={name} onChange={e => setName(e.target.value)} aria-label="نام پوشهٔ تازه" placeholder="نام پوشهٔ تازه" className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-sm" />
              <button data-no-ico type="submit" disabled={!name.trim()} className="h-10 px-4 rounded-xl bg-primary-solid text-white text-xs font-bold disabled:opacity-40">ساختن</button>
            </form>
            <p className="text-2xs text-muted">ویرایش: نام را تغییر بده. ادغام: دست‌کم دو پوشه را تیک بزن.</p>
            {chosen.length > 1 && (
              <div className="flex gap-2">
                <select aria-label="پوشهٔ مقصد" value={chosen.some(f => f.id === target) ? target : chosen[0].id} onChange={e => setTarget(e.target.value)} className="flex-1 min-w-0 bg-card border border-line rounded-xl px-2 text-sm">
                  {chosen.map(f => <option key={f.id} value={f.id}>ادغام در «{f.name}»</option>)}
                </select>
                <button data-no-ico type="button" onClick={mergeFolders} className="h-10 px-4 rounded-xl bg-primary-solid text-white text-xs font-bold">ادغام</button>
              </div>
            )}
          </div>
        )}
        {folders.length > 1 && <div className="max-w-[14rem]"><SortSelect<Order> value={folderOrder} onChange={setFolderOrder} options={['newest', 'oldest', 'alpha', 'count']} /></div>}
        {sortedFolders.map(f => manage ? (
          <div key={f.id} className="flex items-center gap-2">
            <input type="checkbox" aria-label={`انتخاب ${f.name} برای ادغام`} checked={picked.includes(f.id)} onChange={e => setPicked(p => e.target.checked ? [...p, f.id] : p.filter(x => x !== f.id))} className="w-5 h-5 shrink-0" />
            <input dir="auto" aria-label="ویرایش نام پوشه" defaultValue={f.name} key={f.name} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} onBlur={e => { const n = e.target.value.trim(); if (n && n !== f.name && !folders.some(x => x.name === n)) patch(f.id, { name: n }); else e.target.value = f.name!; }} className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-sm" />
            <button data-no-ico type="button" aria-label={`حذف پوشهٔ ${f.name}`} onClick={() => removeFolder(f.id, f.name!)} className="p-2 text-danger shrink-0"><Trash2 size={18} /></button>
          </div>
        ) : (
          <button data-no-ico key={f.id} type="button" onClick={() => setTab(f.id)} className="w-full flex items-center gap-3 p-3 rounded-2xl border border-line bg-card text-right active:scale-[.98] transition">
            <span className="w-11 h-11 shrink-0 flex items-center justify-center rounded-xl bg-primary-soft text-primary"><Folder size={20} /></span>
            <span dir="auto" className="flex-1 min-w-0 truncate text-sm font-bold">{f.name}</span>
            <span className="text-xs text-muted">{size(f.id)} ویدیو</span>
          </button>
        ))}
        {!folders.length && empty('هنوز پوشه‌ای نساخته‌ای. از «تنظیمات» یک پوشه بساز.')}
      </div>
    );
  }

  if (open) {
    const inside = new Set(lib.filter(r => r.folder === tab).map(r => r.id));
    const allVids = folder ? saved.filter(r => r.folder === tab) : tab === 'saved' ? saved : [];
    const allClips = folder ? clips.filter(c => inside.has(`clip:${c.id}`)) : tab === 'clips' ? clips : [];
    const vids = ordered(allVids.filter(r => match(r.hit!.title, r.hit!.by)), videoOrder, r => r.hit!.title);
    const byNew = [...allClips].sort((a, b) => b.createdAt - a.createdAt);
    const cl = ordered(byNew.filter(c => match(c.title)), videoOrder, c => c.title);
    return (
      <div className="space-y-2 pb-16">
        {back}
        <Heading title={folder ? folder.name! : tab === 'saved' ? 'Gespeichert' : 'Übungen'} count={allVids.length + allClips.length} />
        {folder && (
          <div className="flex gap-2">
            <input dir="auto" aria-label="نام پوشه" defaultValue={folder.name} key={folder.id} onBlur={e => { const n = e.target.value.trim(); if (n && n !== folder.name) patch(folder.id, { name: n }); }} className="flex-1 min-w-0 bg-card border border-line rounded-xl px-3 py-2 text-sm" />
            <button data-no-ico type="button" aria-label="حذف پوشه" className="p-2 text-danger" onClick={() => removeFolder(folder.id, folder.name!)}><Trash2 size={18} /></button>
          </div>
        )}
        {allVids.length + allClips.length > 0 && (
          <>
            {searchBox('جستجو در ویدیوهای ذخیره‌شده…')}
            <div className="max-w-[14rem]"><SortSelect<Order> value={videoOrder} onChange={setVideoOrder} options={['newest', 'oldest', 'alpha']} /></div>
          </>
        )}
        {vids.map(r => row(r.hit!, r))}
        {!!cl.length && renderClips(cl)}
        {!vids.length && !cl.length && empty(q ? 'چیزی پیدا نشد.' : 'هنوز چیزی اینجا نیست.')}
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-16">
      <div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-extrabold">ویدیوها</h1><ShadowLink onClick={onShadowing} /></div>
      <div data-no-swipe className="sticky top-16 md:top-[4.5rem] z-20 bg-page -mx-2 px-2 pb-2">
        <PageTabs tabs={PARTS.map(([id, label]) => ({ id, label }))} active={part} onSelect={setPart} />
      </div>
      {part === 'words' && <VideoWords />}
      {mineOn && <section className="space-y-2">
        <div dir="ltr" className="flex items-center justify-between gap-2">
          {cont.length ? <Heading title="Weiter" count={cont.length} /> : <span />}
          <Heading title="Ordner" count={folders.length} onClick={() => { setManage(false); setPicked([]); setTab('ordner'); }} />
        </div>
        {!!cont.length && (
          <div data-no-swipe dir="ltr" className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1">
            {cont.map(r => {
              const art = thumbOf(r.hit!);
              return (
                <article key={r.id} className="relative isolate overflow-hidden shrink-0 snap-start w-[68%] max-w-[17rem] rounded-3xl bg-slate-700 text-white">
                  {art && <img src={art} alt="" aria-hidden className="absolute inset-0 -z-10 w-full h-full object-cover scale-150 blur-2xl saturate-150" />}
                  <div className="absolute inset-0 -z-10 bg-black/45" />
                  <button data-no-ico type="button" aria-label="حذف از Weiter" onClick={() => patch(r.id, { seen: 0 })} className="wb-glass absolute z-10 top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center"><X size={16} /></button>
                  <button data-no-ico type="button" aria-label={`ادامهٔ ${r.hit!.title}`} onClick={() => onWatch(r.hit!)} className="relative block w-[80%] mx-auto mt-12">
                    <Art src={art} tv={r.hit!.src === 'mediathek'} className="w-full aspect-video rounded-xl shadow-xl" />
                    <span className="absolute inset-0 m-auto w-12 h-12 flex items-center justify-center rounded-full bg-black/55 backdrop-blur"><Play size={22} fill="currentColor" /></span>
                  </button>
                  <div className="p-3 text-left">
                    <p className="text-2xs text-white/70 truncate">{r.hit!.by}</p>
                    <p className="text-sm font-bold leading-snug line-clamp-2 min-h-[2lh]">{r.hit!.title}</p>
                    <div className="mt-2 h-1 rounded-full bg-white/30 overflow-hidden"><div className="h-full bg-white" style={{ width: `${r.dur ? (r.pos! / r.dur) * 100 : 0}%` }} /></div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>}
      {(part === 'all' || part === 'learn' || part === 'channels') && <DiscoverHome part={part} onOpen={t => { resetChannelViews(); setTab(t); }} onWatch={onWatch} />}
      {part === 'films' && <FilmsPage color="#4a2766" onWatch={onWatch} nets={SENDER} topic="" onTopic={t => setTab(`d:films|${t}`)} />}
      {(part === 'all' || part === 'channels') && <YouTubeChannels onOpen={setTab} onWatch={onWatch} />}
      {mineOn && <>
      <section className="space-y-1.5">
        <Heading title="Abos" count={aboCount} onClick={() => setTab('abos')} />
        {aboCount ? <CompactGrid cards={[...shows.map(showCard), ...channels.map(channelCard)]} onMore={() => setTab('abos')} /> : empty(noAbos)}
      </section>
      <section className="space-y-1.5">
        <Heading title="Neu" count={newest.length} onClick={() => setTab('neu')} />
        {newest.length ? <CompactGrid cards={newest.map(epCard)} onMore={() => setTab('neu')} /> : empty(noNew)}
        {newStatus}
      </section>
      <section className="space-y-1.5">
        <Heading title="Gespeichert" count={saved.length} onClick={() => setTab('saved')} />
        {saved.length ? <CompactGrid cards={saved.map(videoCard)} onMore={() => setTab('saved')} /> : empty('ستارهٔ کنار هر نتیجهٔ جستجو را بزن تا اینجا بیاید.')}
      </section>
      <section className="space-y-1.5">
        <Heading title="Übungen" count={clips.length} onClick={() => setTab('clips')} />
        {clips.length ? <CompactGrid cards={clips.map(clipCard)} onMore={() => setTab('clips')} /> : empty('هنوز تمرینی نساخته‌ای.')}
      </section>
      </>}
    </div>
  );
};
