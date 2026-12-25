import { ShadowLink } from '../components/TabExtras';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Search, Play, Pause, Star, ListPlus, ListCheck, ChevronRight, FileText, X, Heart } from 'lucide-react';
import { Art } from '../components/pod/Art';
import { IDEAS } from '../components/PodcastPicker';
import { Episode, Show, TextKind, allEpisodes, favShows, findShow, freshEpisodes, searchShows, showHasText, textKinds, toggleFav } from '../utils/podcasts';
import { LevelRows, LevelSheet } from '../components/pod/PodLevels';
import { ShowHero } from '../components/pod/ShowHero';
import { hasOwnText, syncOwnTexts, useOwnText } from '../utils/podTx';
import { enqueue, play, setOpen as openPlayer, toggle, usePod, toggleLove, takeShow, SHOW_EVENT, reloadPod, playNext, clearQueue } from '../utils/podPlayer';
import { MarkList, QueueArrows } from '../components/pod/PodStudy';
import { get, put, useMarks } from '../utils/podStudy';
import { POD_SYNCED_EVENT } from '../utils/podSync';
import { fuzzySearch, score, seenShows } from '../utils/podFuzzy';
import { useTextOnly } from '../utils/podTextOnly';
import { setPodSearchTab } from '../utils/podDockLayout';
import { PageTabs } from '../components/PageTabs';
import { Card, CompactGrid, ContinueTiles, Heading } from '../components/pod/PodHome';

const ART_KEY = 'wb_pod_ideas_v1';
const ideaCache = (): Record<string, Show> => { try { return JSON.parse(localStorage.getItem(ART_KEY) || '{}'); } catch { return {}; } };
/** بین رفت‌وبرگشت تب‌ها جای کاربر حفظ شود */
let memo: { q: string; found: Show[] | null; show: Show | null; sheet: string; tab: string; y: number; searching: boolean } = { q: '', found: null, show: null, sheet: '', tab: '', y: 0, searching: false };

const h2 = 'text-base font-extrabold';

const TABS = [['abos', 'Abos'], ['fav', 'Favoriten'], ['neu', 'Neu'], ['mark', 'Gemerkt']] as const;
type Tab = typeof TABS[number][0];
type Part = 'all' | 'mine' | 'neu' | 'saved' | 'levels';
const PARTS: { id: Part; label: string }[] = [{ id: 'all', label: 'همه' }, { id: 'mine', label: 'برای من' }, { id: 'neu', label: 'تازه‌ها' }, { id: 'saved', label: 'ذخیره‌شده‌ها' }, { id: 'levels', label: 'سطح‌ها' }];
/** کدام فهرست‌ها زیر هر سربرگ دیده شوند */
const PART_LISTS: Record<Part, Tab[]> = { all: ['abos', 'fav', 'neu', 'mark'], mine: ['abos', 'fav', 'neu', 'mark'], neu: ['neu'], saved: ['fav', 'mark'], levels: [] };
let lastPart: Part = 'all';
const Q_KEY = 'wb_pod_q_v1';
const read = (k: string) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* حافظه پر */ } };
const recentQ = (): string[] => { try { return JSON.parse(read(Q_KEY) || '[]'); } catch { return []; } };
const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => <p className="text-sm text-muted text-center py-6">{children}</p>;

const PROBE = 40;
const chip = (on: boolean) => `px-4 py-1.5 rounded-full text-xs font-bold border ${on ? 'bg-primary-solid text-white border-transparent' : 'bg-card border-line text-muted'}`;

const oneLine = (on: boolean) => `${chip(on).replace('px-4', 'px-0.5').replace('text-xs', 'text-2xs')} flex-auto whitespace-nowrap`;

const Row: React.FC<{ e: Episode; kind?: TextKind; list?: Episode[]; onShow?: (e: Episode) => void }> = ({ e, kind: published, list, onShow }) => {
  const art = <Art src={e.art} className="w-14 h-14 rounded-xl shrink-0" />;
  const pod = usePod();
  useOwnText();
  const own = hasOwnText(e);
  const kind: TextKind | undefined = own ? 'timed' : published;
  const current = pod.ep?.id === e.id;
  const prog = pod.recent.find(r => r.ep.id === e.id);
  const loved = pod.loved.some(x => x.id === e.id);
  const queued = pod.queue.some(q => q.id === e.id);
  const pct = current ? pod.time / (pod.dur || 1) : prog ? (prog.done ? 1 : prog.pos / (prog.dur || 1)) : 0;
  const playThis = () => { if (current) toggle(); else { play(e, undefined, list); openPlayer(true); } };
  return (
    <div className={`flex items-center gap-2 p-2.5 rounded-2xl border bg-card ${current ? 'border-primary' : 'border-line'}`}>
      <button data-no-ico type="button" aria-label={`پخش ${e.title}`} onClick={playThis} className="shrink-0 active:scale-95">{art}</button>
      <div className="flex-1 min-w-0">
        <button data-no-ico type="button" dir="ltr" onClick={playThis} className="w-full text-left"><span className="text-sm font-bold leading-snug line-clamp-2">{e.title}</span></button>
        <p className="text-2xs text-muted flex flex-wrap items-center gap-x-2 mt-1">
          <span>{e.date}</span>{!!e.mins && <span>{e.mins} دقیقه</span>}
          {kind && <span className={`flex items-center gap-1 px-1.5 rounded-full ${kind === 'none' || kind === 'unknown' ? 'bg-sunken' : 'bg-primary-soft text-primary font-bold'}`}><FileText size={10} />{own ? 'متن دارد' : kind === 'timed' ? 'متن همگام' : kind === 'text' ? 'متن دارد' : kind === 'none' ? 'بدون متن' : 'نامعلوم'}</span>}
          {prog?.done && <span className="text-primary font-bold">✓ شنیده شد</span>}
          {!current && <button data-no-ico type="button" onClick={() => playNext(e)} className="font-bold text-primary">پخش بعدی</button>}
          {onShow && <button data-no-ico type="button" aria-label={`صفحهٔ پادکست ${e.show}`} onClick={() => onShow(e)} className="font-bold text-primary">صفحهٔ پادکست</button>}
        </p>
        {pct > 0.01 && !prog?.done && <div dir="ltr" className="h-1 mt-1.5 rounded-full bg-sunken"><div className="h-full rounded-full bg-primary-solid" style={{ width: `${Math.min(100, pct * 100)}%` }} /></div>}
      </div>
      <button data-no-ico type="button" aria-label={loved ? 'حذف از محبوب‌ها' : 'افزودن به محبوب‌ها'} aria-pressed={loved} onClick={() => toggleLove(e)} className={`p-1 ${loved ? 'text-primary' : 'text-muted'}`}><Heart size={18} fill={loved ? 'currentColor' : 'none'} /></button>
      <button data-no-ico type="button" aria-label={queued ? 'حذف از صف' : 'افزودن به صف'} onClick={() => enqueue(e)} className={`p-1.5 ${queued ? 'text-primary' : 'text-muted'}`}>{queued ? <ListCheck size={18} /> : <ListPlus size={18} />}</button>
      <button data-no-ico type="button" aria-label="پخش" onClick={playThis} className="shrink-0 w-10 h-10 rounded-full bg-primary-solid text-white flex items-center justify-center active:scale-95">
        {current && pod.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
    </div>
  );
};

const Cover: React.FC<{ s: Show; onOpen: () => void; badge?: boolean | null; checking?: boolean }> = ({ s, onOpen, badge, checking }) => (
  <button data-no-ico type="button" onClick={onOpen} className="min-w-0 flex flex-col justify-start text-left active:scale-95 transition" dir="ltr">
    <Art src={s.art} className="w-full aspect-square rounded-2xl shadow-sm" />
    <span className="block text-xs font-bold leading-snug line-clamp-2 min-h-[2lh] mt-1.5">{s.title}</span>
    <span className="block text-2xs text-muted truncate">{s.by}</span>
    {(badge !== undefined || checking) && <span dir="rtl" className={`block text-2xs font-bold text-right ${badge ? 'text-primary' : 'text-muted'}`}>{badge === undefined ? 'در حال بررسی…' : badge ? '📄 متن دارد' : badge === false ? 'بدون متن' : 'نامعلوم'}</span>}
  </button>
);
const grid = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-8 gap-3';
const ONLY_KEY = 'wb_pod_onlytext_v1';

export const PodcastView: React.FC<{ onShadowing?: () => void }> = ({ onShadowing }: { onShadowing?: () => void }) => {
  const pod = usePod();
  const marks = useMarks();
  const [oldIds, setOldIds] = useState(() => get<number[]>('wb_pod_oldfirst_v1', []));
  const [q, setQ] = useState(memo.q);
  const [found, setFound] = useState<Show[] | null>(memo.found);
  const [show, setShow] = useState<Show | null>(memo.show);
  const [sheet, setSheet] = useState(memo.sheet);
  const [tab, setTab] = useState<Tab | ''>(memo.tab as Tab | '');
  const [history, setHistory] = useState(recentQ);
  const [searching, setSearching] = useState(memo.searching);
  const [part, setPartState] = useState<Part>(lastPart);
  const setPart = (p: Part) => { lastPart = p; setPartState(p); window.scrollTo({ top: 0 }); };
  const shownPart: Part = searching ? 'all' : part; // هنگام جستجو همه‌چیز مثل قبل
  const mine = shownPart === 'all' || shownPart === 'mine';
  const input = useRef<HTMLInputElement>(null);
  memo = { q, found, show, sheet, tab, y: memo.y, searching };
  // مینی‌پلیر در این تب جمع می‌شود و کنار دکمهٔ جستجو می‌نشیند
  useEffect(() => setPodSearchTab(true), []);
  const wasShow = useRef(!!show);
  // مرورگر خودش اسکرول را جابه‌جا نکند؛ برگشت از صفحهٔ پادکست ← همان جای قبلی
  useEffect(() => {
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = before; };
  }, []);
  useLayoutEffect(() => {
    if (show) { wasShow.current = true; return; }
    if (!wasShow.current) return;
    wasShow.current = false;
    const y = memo.y, back = () => window.scrollTo({ top: y, behavior: 'instant' });
    back();
    const f = requestAnimationFrame(back), t = setTimeout(back, 80);
    return () => { cancelAnimationFrame(f); clearTimeout(t); };
  }, [show]);
  useOwnText();
  useEffect(() => { syncOwnTexts(); }, []);
  // دادهٔ رسیده از دستگاه دیگر (همگام‌سازی ابری) بدون تازه‌سازی صفحه دیده شود
  useEffect(() => {
    const on = () => setFavs(favShows());
    reloadPod(); on();
    window.addEventListener(POD_SYNCED_EVENT, on);
    return () => window.removeEventListener(POD_SYNCED_EVENT, on);
  }, []);
  const [epQ, setEpQ] = useState('');
  const [partial, setPartial] = useState(false);
  const [probe, setProbe] = useState(PROBE);
  const [favs, setFavs] = useState(favShows);
  const [fresh, setFresh] = useState<Episode[]>([]);
  const [ideas, setIdeas] = useState(ideaCache);
  const [eps, setEps] = useState<Episode[]>([]);
  const [kinds, setKinds] = useState<Record<number, TextKind>>({});
  const [filter, setFilter] = useState<'all' | 'text' | 'none' | 'fav'>('all');
  const [count, setCount] = useState(30);
  const [onlyText, setOnlyText] = useState(() => read(ONLY_KEY) === '1');
  const [has, setHas] = useState<Record<number, boolean | null>>({});
  const [msg, setMsg] = useState('');
  const headMark = useRef<HTMLDivElement>(null);

  useEffect(() => { let on = true; freshEpisodes(favShows()).then(l => on && setFresh(l)).catch(() => { /* آفلاین */ }); return () => { on = false; }; }, [favs]);

  // کاور پیشنهادها: یکی‌یکی (سقف درخواست Apple) و فقط یک بار
  useEffect(() => {
    let on = true;
    (async () => {
      for (const [, term] of IDEAS.flatMap(x => x[1])) {
        if (ideaCache()[term]) continue;
        const s = (await searchShows(term, 1).catch(() => null))?.[0];
        if (!on) return;
        if (s === undefined) continue;
        const nextCache = { ...ideaCache(), [term]: s };
        try { localStorage.setItem(ART_KEY, JSON.stringify(nextCache)); } catch { /* حافظه پر */ }
        setIdeas(nextCache);
      }
    })();
    return () => { on = false; };
  }, []);

  // پنجرهٔ سطح: دکمهٔ «برگشت» گوشی از پادکست به پنجره و از پنجره به صفحهٔ اصلی برمی‌گردد
  useEffect(() => {
    if (!sheet && !show && !tab) return;
    if (!window.history.state?.wbPodLvl) window.history.pushState({ wbPodLvl: true }, '');
    const onPop = () => {
      if (window.history.state?.wbPodLvl) return; // پخش‌کننده یا لایهٔ بالاتر بسته شد
      if (memo.show) { setShow(null); setMsg(''); if (memo.sheet || memo.tab) window.history.pushState({ wbPodLvl: true }, ''); }
      else { setSheet(''); setTab(''); }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [!!(sheet || show || tab)]);
  const closeSheet = () => { if (window.history.state?.wbPodLvl) window.history.back(); else setSheet(''); };

  useEffect(() => {
    let on = true;
    setEps([]); setKinds({}); setFilter(onlyText ? 'text' : 'all'); setCount(30); setEpQ(''); setPartial(false);
    if (!show) return;
    setMsg('در حال گرفتن قسمت‌ها…');
    allEpisodes(show, part => { if (on) { setEps(part); setMsg('در حال گرفتن قسمت‌های قدیمی‌تر…'); } }).then(({ list: l, partial: p }) => {
      if (!on) return;
      setPartial(p); setEps(l); setMsg(l.length ? '' : 'قسمتی پیدا نشد');
      textKinds(l).then(k => on && setKinds(k));
    }).catch(() => on && setMsg('گرفتن قسمت‌ها ناموفق بود؛ اتصال را بررسی کن.'));
    return () => { on = false; };
  }, [show?.id]);

  // تیک «فقط متن‌دار» در جستجو: فیدها چهارتا چهارتا بررسی می‌شوند
  useEffect(() => {
    let on = true;
    if (!onlyText || !found) return;
    (async () => {
      for (let i = 0; i < Math.min(found.length, probe) && on; i += 4) {
        if (found.slice(i, i + 4).every(s => has[s.id] !== undefined)) continue;
        const part = await Promise.all(found.slice(i, i + 4).map(async s => [s.id, await showHasText(s.feed).catch(() => null)] as const));
        if (on) setHas(h => ({ ...h, ...Object.fromEntries(part) }));
      }
    })();
    return () => { on = false; };
  }, [onlyText, found, probe]);

  const search = async (term = q) => {
    if (!term.trim()) return;
    (document.activeElement as HTMLElement | null)?.blur();
    const h = [term.trim(), ...recentQ().filter(x => x !== term.trim())].slice(0, 6);
    write(Q_KEY, JSON.stringify(h)); setHistory(h);
    typed.current = false; setSearching(true); setQ(term); setShow(null); setFound(null); setSheet(''); setTab(''); setProbe(PROBE); setMsg('در حال جستجو…');
    const id = ++seq.current;
    try { const l = await fuzzySearch(term, [...favs, ...Object.values(ideas)]); if (id !== seq.current) return; setFound(l); setMsg(l.length ? '' : 'چیزی پیدا نشد'); }
    catch { if (id === seq.current) setMsg('جستجو ناموفق بود؛ اتصال را بررسی کن.'); }
  };
  const seq = useRef(0);
  /** هنگام تایپ: اول از پادکست‌های آشنا (فوری)، بعد از فهرست Apple */
  const typed = useRef(false);
  useEffect(() => {
    if (!typed.current) return;
    const term = q.trim(), id = ++seq.current;
    if (term.length < 2) { setFound(null); setMsg(''); return; }
    const known = [...favs, ...Object.values(ideas), ...seenShows()];
    const local = [...new Map(known.map(s => [s.id, s])).values()].filter(s => score(term, s.title, s.by));
    setProbe(PROBE); setMsg(''); setFound(local.length ? local : null);
    if (term.length < 3) return;
    const t = setTimeout(() => {
      fuzzySearch(term, known).then(l => { if (id === seq.current) { setFound(l); setMsg(l.length ? '' : 'چیزی پیدا نشد'); } })
        .catch(() => { if (id === seq.current) setMsg('جستجو ناموفق بود؛ اتصال را بررسی کن.'); });
    }, 700);
    return () => clearTimeout(t);
  }, [q]);
  const open = (s: Show) => { if (!memo.show) memo.y = window.scrollY; setMsg(''); setShow(s); window.scrollTo({ top: 0 }); };
  useEffect(() => {
    const go = () => { const s = takeShow(); if (s) open(s); };
    go();
    window.addEventListener(SHOW_EVENT, go);
    return () => window.removeEventListener(SHOW_EVENT, go);
  }, []);
  const openFrom = async (e: Episode) => {
    setMsg('در حال باز کردن پادکست…');
    const s = await findShow(e);
    if (s) open(s); else setMsg('صفحهٔ این پادکست پیدا نشد؛ اتصال را بررسی کن.');
  };
  const pickIdea = (term: string) => (ideas[term] ? open(ideas[term]) : search(term));
  const isFav = !!show && favs.some(f => f.id === show.id);
    const oldFirst = !!show && oldIds.includes(show.id);
  // با تغییر فیلتر/جستجو/ترتیب، اگر پایین صفحه بودیم به ابتدای فهرست (زیر سربرگ چسبان) برگرد
  useLayoutEffect(() => {
    const mark = headMark.current;
    if (!mark) return;
    const top = mark.getBoundingClientRect().top - (document.querySelector('header')?.offsetHeight || 0);
    if (top < 0) window.scrollBy({ top, behavior: 'instant' });
  }, [filter, epQ, oldFirst]);
  const toggleOrder = () => { if (!show) return; const n = oldFirst ? oldIds.filter(x => x !== show.id) : [...oldIds, show.id]; setOldIds(n); put('wb_pod_oldfirst_v1', n); setCount(30); };
  const list = (oldFirst ? [...eps].reverse() : eps).filter(e => {
    const kind = hasOwnText(e) ? 'timed' : kinds[e.id];
    if (filter === 'fav') { if (!pod.loved.some(x => x.id === e.id)) return false; }
    if (onlyText && !(kind && kind !== 'unknown' && kind !== 'none')) return false;
    if (filter !== 'fav' && filter !== 'all' && !(kind && kind !== 'unknown' && (filter === 'none') === (kind === 'none'))) return false;
    return !epQ.trim() || score(epQ, e.title, e.desc) > 0;
  });
  const cont = pod.recent.filter(r => !r.done && !r.hidden);
  const probed = found && onlyText ? found.slice(0, probe) : found || [];
  const ideaList = Object.values(ideas);
  const t = useTextOnly(onlyText && !show, [...favs, ...ideaList], [...pod.loved, ...cont.map(r => r.ep), ...fresh, ...pod.queue, ...marks.map(m => m.ep)]);
  const vFavs = favs.filter(s => t.show(s)), vLoved = pod.loved.filter(t.ep), vCont = cont.filter(r => t.ep(r.ep)), vFresh = fresh.filter(t.ep), vQueue = pod.queue.filter(t.ep);
  const checking = !!found && onlyText && probed.some(s => has[s.id] === undefined);

  const openList = (k: Tab) => { setTab(k); window.scrollTo({ top: 0 }); };
  const closeList = () => { if (window.history.state?.wbPodLvl) window.history.back(); else setTab(''); };
  const start = (e: Episode, list?: Episode[], at?: number) => { play(e, at, list); openPlayer(true); };
  /** قسمت تازهٔ از قبل گرفته‌شده فوراً پخش می‌شود؛ وگرنه اول فید خوانده می‌شود */
  const showCard = (s: Show): Card => {
    const e = vFresh.find(x => x.show === s.title);
    return {
      key: String(s.id), art: s.art, show: s.title, title: e?.title || 'Neueste Folge', mins: e?.mins, onTitle: () => open(s),
      onPlay: e ? () => start(e, vFresh) : async () => {
        setMsg('در حال گرفتن تازه‌ترین قسمت…');
        try {
          const { list } = await allEpisodes(s, () => {});
          const first = list.find(t.ep) || list[0];
          if (first) start(first, list);
          setMsg(first ? '' : 'قسمتی پیدا نشد');
        } catch { setMsg('گرفتن قسمت‌ها ناموفق بود؛ اتصال را بررسی کن.'); }
      },
    };
  };
  const epCard = (list: Episode[]) => (e: Episode): Card => ({ key: String(e.id), art: e.art, show: e.show, title: e.title, mins: e.mins, onPlay: () => start(e, list) });
  const vMarks = marks.filter(m => t.ep(m.ep));
  const cards: Record<Tab, Card[]> = {
    abos: vFavs.map(showCard),
    fav: vLoved.map(epCard(vLoved)),
    neu: vFresh.map(epCard(vFresh)),
    mark: vMarks.map(m => ({ key: String(m.id), art: m.ep.art, show: m.ep.show, title: m.text || m.ep.title, mins: m.ep.mins, onPlay: () => start(m.ep, undefined, m.t) })),
  };
  const emptyText: Record<Tab, string> = {
    abos: 'هنوز پادکستی را دنبال نکرده‌ای.',
    fav: 'قلب کنار هر قسمت را بزن تا اینجا بیاید.',
    neu: favs.length ? 'قسمت تازه‌ای نیست یا هنوز در حال دریافت است.' : 'با دنبال کردن پادکست‌ها، قسمت‌های تازه اینجا می‌آیند.',
    mark: 'در پخش‌کننده، نشان کنار هر جمله یا «نشان این لحظه» را بزن.',
  };

  const clearSearch = () => { typed.current = false; seq.current++; setFound(null); setQ(''); setMsg(''); };
  const closeSearch = () => { clearSearch(); setSearching(false); };
  /** فوکوس باید در همان لمس انجام شود تا صفحه‌کلید iOS باز شود */
  const openSearch = () => {
    flushSync(() => { setSearching(true); setShow(null); setTab(''); setSheet(''); setMsg(''); });
    window.scrollTo({ top: 0 });
    input.current?.focus({ preventScroll: true });
  };
  const fab = createPortal(
    <button data-no-ico data-pod-fab type="button" aria-label={searching && !show ? 'بستن جستجو' : 'جستجو'} aria-expanded={searching && !show} onClick={searching && !show ? closeSearch : openSearch}
      className="wb-glass wb-glass-accent fixed z-[35] right-2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:right-[calc(var(--wb-nav-w,270px)+2.75rem)] md:bottom-4 w-12 h-12 rounded-full flex items-center justify-center active:scale-95">
      {searching && !show ? <X size={20} /> : <Search size={20} />}
    </button>,
    document.body,
  );
  const onlyBox = (
    <label className="flex items-center gap-2 text-xs font-bold text-muted mt-2"><input type="checkbox" checked={onlyText} onChange={e => { setOnlyText(e.target.checked); write(ONLY_KEY, e.target.checked ? '1' : ''); }} />فقط متن‌دارها (همهٔ فهرست‌ها و جستجو){checking || t.busy ? ' (در حال بررسی…)' : ''}</label>
  );

  if (show) return (
    <div className="space-y-4 max-w-none mx-auto" dir="rtl">
      <button data-no-ico type="button" onClick={() => { if (window.history.state?.wbPodLvl) window.history.back(); else { setShow(null); setMsg(''); } }} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>
      <div ref={headMark} aria-hidden />
      {/* از تعداد قسمت‌ها به بالا هنگام اسکرول ثابت می‌ماند (در صفحهٔ خیلی کوتاه، مثل گوشی افقی، نه) */}
      <div className="[@media(min-height:560px)]:sticky top-16 md:top-[4.5rem] z-10 bg-page -mx-1 px-1 py-2 space-y-2">
        <ShowHero show={show} fav={isFav} onFav={() => setFavs(toggleFav(show))} />
        <div className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3">
          <Search size={16} className="text-muted shrink-0" />
          <input dir="auto" value={epQ} onChange={e => { setEpQ(e.target.value); setCount(30); }} enterKeyHint="search" placeholder="جستجو در قسمت‌های این پادکست…" className="flex-1 min-w-0 bg-transparent py-2.5 text-sm outline-none" />
          {epQ && <button data-no-ico type="button" aria-label="پاک کردن" onClick={() => setEpQ('')} className="p-1 text-muted"><X size={16} /></button>}
        </div>
        <div className="flex items-center gap-0.5 min-[360px]:gap-1">
          {([['all', 'همه'], ['text', '📄 متن‌دار'], ['none', 'بی‌متن'], ['fav', '♥ محبوب']] as const).map(([k, l]) => <button data-no-ico key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={oneLine(filter === k)}>{l}</button>)}
          <button data-no-ico type="button" onClick={toggleOrder} className={oneLine(oldFirst)}>{oldFirst ? '↑ قدیمی‌ترین' : '↓ جدیدترین'}</button>
        </div>
        {!!eps.length && <p className="text-2xs font-bold text-muted">{list.length.toLocaleString('fa')} قسمت{!Object.keys(kinds).length ? ' · در حال بررسی متن‌ها…' : ''}{partial ? ' · فهرست کامل ناشر در دسترس نبود؛ شاید قسمت‌های قدیمی‌تر دیده نشوند.' : ''}</p>}
      </div>
      {msg && <p className="text-sm font-bold text-primary">{msg}</p>}
      {filter === 'fav' && !!eps.length && !list.length && <p className="text-sm text-muted">{epQ ? 'در محبوب‌ها چیزی پیدا نشد.' : 'هنوز قسمتی از این پادکست در محبوب‌ها نیست؛ قلب کنار هر قسمت را بزن.'}</p>}
      <div className="space-y-2">
        {list.slice(0, count).map(e => <Row key={e.id} e={e} kind={kinds[e.id]} list={list} />)}
        {list.length > count && <button data-no-ico type="button" onClick={() => setCount(c => c + 30)} className={`${chip(false)} w-full`}>قسمت‌های بیشتر</button>}
      </div>
      <div aria-hidden className="h-16" />
      {fab}
    </div>
  );

  return (
    <div className="space-y-5 max-w-none mx-auto" dir="rtl">
      <header className={searching ? 'sticky top-16 md:top-[4.5rem] z-10 bg-page -mx-1 px-1 py-2' : ''}>
        {!searching && <div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-extrabold">پادکست‌ها</h1><ShadowLink onClick={onShadowing} /></div>}
        {searching && (
          <div className="flex items-center gap-2 bg-card border border-line rounded-xl px-3">
            <button data-no-ico type="button" aria-label="جستجو کن" onClick={() => search()} className="shrink-0 p-2 -mr-2 text-primary active:scale-90"><Search size={20} /></button>
            <input ref={input} dir="auto" value={q} onChange={e => { typed.current = true; setTab(''); window.scrollTo({ top: 0 }); setQ(e.target.value); }} onKeyDown={e => { if (e.key === 'Enter') search(); if (e.key === 'Escape') closeSearch(); }} enterKeyHint="search" placeholder="جستجوی پادکست آلمانی…" className="flex-1 min-w-0 bg-transparent py-2 text-base outline-none" />
            {(found || q) && <button data-no-ico type="button" aria-label="پاک کردن جستجو" onClick={() => { clearSearch(); input.current?.focus(); }} className="p-1 text-muted"><X size={16} /></button>}
          </div>
        )}
        {onlyBox}
      </header>
      {!searching && !found && !tab && (
        <div data-no-swipe className="sticky top-16 md:top-[4.5rem] z-10 bg-page -mx-2 px-2 pb-2">
          <PageTabs tabs={PARTS} active={part} onSelect={setPart} />
        </div>
      )}
      {msg && <p className="text-sm font-bold text-primary">{msg}</p>}

      {found && onlyText && !checking && !!found.length && probed.every(s => has[s.id] !== true) && <p className="text-sm text-muted">هیچ پادکست متن‌داری در این نتایج نبود؛ تیک را بردار یا عبارت دیگری جستجو کن.</p>}
      {found ? (
        <>
          {!!found.length && <p className="text-2xs font-bold text-muted">{found.length.toLocaleString('fa')} نتیجه{onlyText ? ` · ${probed.length.toLocaleString('fa')} تای آن برای متن بررسی شد` : ''}</p>}
          <div className={grid}>
            {probed.filter(s => !onlyText || has[s.id] === true).map(s => <Cover key={s.id} s={s} onOpen={() => open(s)} badge={onlyText ? has[s.id] : undefined} checking={onlyText} />)}
          </div>
          {onlyText && !checking && found.length > probe && <button data-no-ico type="button" onClick={() => setProbe(n => n + PROBE)} className={`${chip(false)} w-full`}>بررسی نتایج بیشتر ({(found.length - probe).toLocaleString('fa')} مانده)</button>}
        </>
      ) : (
        <>
          {tab ? (
            <section className="space-y-2">
              <button data-no-ico type="button" onClick={closeList} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>
              <Heading title={TABS.find(x => x[0] === tab)![1]} count={cards[tab].length} />
              {tab === 'mark' ? <MarkList keep={t.ep} />
                : !cards[tab].length ? <Empty>{emptyText[tab]}</Empty>
                : tab === 'abos' ? <div className={grid}>{vFavs.map(s => <Cover key={s.id} s={s} onOpen={() => open(s)} />)}</div>
                : (tab === 'fav' ? vLoved : vFresh).map(e => <Row key={e.id} e={e} list={tab === 'fav' ? vLoved : undefined} onShow={openFrom} />)}
            </section>
          ) : (
            <>
              {mine && !!vCont.length && <section className="space-y-2"><Heading title="Weiter" count={vCont.length} /><ContinueTiles items={vCont} onShow={openFrom} /></section>}
              {TABS.filter(([k]) => PART_LISTS[shownPart].includes(k)).map(([k, l]) => (
                <section key={k} className="space-y-1.5">
                  <Heading title={l} count={cards[k].length} onClick={() => openList(k)} />
                  {cards[k].length ? <CompactGrid cards={cards[k]} onMore={() => openList(k)} /> : <p className="text-xs text-muted">{emptyText[k]}</p>}
                </section>
              ))}
            </>
          )}
          {(!!tab || !!found || mine) && !!vQueue.length && <section className="space-y-2"><div className="flex justify-between items-center"><h2 className={h2}>صف پخش</h2><button data-no-ico type="button" onClick={clearQueue} className="text-xs font-bold text-danger">خالی کردن صف</button></div>{vQueue.map(e => <div key={e.id} className="flex gap-1"><QueueArrows id={e.id} i={pod.queue.indexOf(e)} n={pod.queue.length} /><div className="flex-1 min-w-0"><Row e={e} onShow={openFrom} /></div></div>)}</section>}
          {!tab && (shownPart === 'all' || shownPart === 'levels') && <section className="space-y-3">
            <h2 className={h2}>پیشنهاد بر اساس سطح</h2>
            <LevelRows keep={onlyText ? term => t.show(ideas[term]) : undefined} ideas={ideas} onOpenLevel={setSheet} onPick={pickIdea} />
          </section>}
          {sheet && <LevelSheet keep={onlyText ? term => t.show(ideas[term]) : undefined} level={sheet} ideas={ideas} onClose={closeSheet} onPick={pickIdea} />}
        </>
      )}
      <div aria-hidden className="h-16" />
      {fab}
    </div>
  );
};
