import React, { useEffect, useState } from 'react';
import { Search, Play, Pause, Star, ListPlus, ListCheck, ChevronRight, FileText, X } from 'lucide-react';
import { Art } from '../components/pod/Art';
import { IDEAS } from '../components/PodcastPicker';
import { Episode, Show, TextKind, episodes, favShows, freshEpisodes, searchShows, showHasText, textKinds, toggleFav } from '../utils/podcasts';
import { enqueue, play, setOpen as openPlayer, toggle, usePod } from '../utils/podPlayer';

const ART_KEY = 'wb_pod_ideas_v1';
const ideaCache = (): Record<string, Show> => { try { return JSON.parse(localStorage.getItem(ART_KEY) || '{}'); } catch { return {}; } };
/** بین رفت‌وبرگشت تب‌ها جای کاربر حفظ شود */
let memo: { q: string; found: Show[] | null; show: Show | null; lvl: string } = { q: '', found: null, show: null, lvl: 'B1' };

const h2 = 'text-base font-extrabold';
const chip = (on: boolean) => `px-4 py-1.5 rounded-full text-xs font-bold border ${on ? 'bg-primary-solid text-white border-transparent' : 'bg-card border-line text-muted'}`;

const Row: React.FC<{ e: Episode; kind?: TextKind }> = ({ e, kind }) => {
  const pod = usePod();
  const current = pod.ep?.id === e.id;
  const prog = pod.recent.find(r => r.ep.id === e.id);
  const queued = pod.queue.some(q => q.id === e.id);
  const pct = current ? pod.time / (pod.dur || 1) : prog ? (prog.done ? 1 : prog.pos / (prog.dur || 1)) : 0;
  return (
    <div className={`flex items-center gap-3 p-2.5 rounded-2xl border bg-card ${current ? 'border-primary' : 'border-line'}`}>
      <Art src={e.art} className="w-14 h-14 rounded-xl shrink-0" />
      <div className="flex-1 min-w-0">
        <p dir="ltr" className="text-sm font-bold leading-snug line-clamp-2 text-left">{e.title}</p>
        <p className="text-2xs text-muted flex flex-wrap items-center gap-x-2 mt-1">
          <span>{e.date}</span>{!!e.mins && <span>{e.mins} دقیقه</span>}
          {kind && <span className={`flex items-center gap-1 px-1.5 rounded-full ${kind === 'none' || kind === 'unknown' ? 'bg-sunken' : 'bg-primary-soft text-primary font-bold'}`}><FileText size={10} />{kind === 'timed' ? 'متن همگام' : kind === 'text' ? 'متن دارد' : kind === 'none' ? 'بدون متن' : 'نامعلوم'}</span>}
          {prog?.done && <span className="text-primary font-bold">✓ شنیده شد</span>}
        </p>
        {pct > 0.01 && !prog?.done && <div dir="ltr" className="h-1 mt-1.5 rounded-full bg-sunken"><div className="h-full rounded-full bg-primary-solid" style={{ width: `${Math.min(100, pct * 100)}%` }} /></div>}
      </div>
      <button data-no-ico type="button" aria-label={queued ? 'حذف از صف' : 'افزودن به صف'} onClick={() => enqueue(e)} className={`p-1.5 ${queued ? 'text-primary' : 'text-muted'}`}>{queued ? <ListCheck size={18} /> : <ListPlus size={18} />}</button>
      <button data-no-ico type="button" aria-label="پخش" onClick={() => { if (current) toggle(); else { play(e); openPlayer(true); } }} className="shrink-0 w-10 h-10 rounded-full bg-primary-solid text-white flex items-center justify-center active:scale-95">
        {current && pod.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
    </div>
  );
};

const Cover: React.FC<{ s: Show; onOpen: () => void; badge?: boolean | null; checking?: boolean }> = ({ s, onOpen, badge, checking }) => (
  <button data-no-ico type="button" onClick={onOpen} className="min-w-0 text-left active:scale-95 transition" dir="ltr">
    <Art src={s.art} className="w-full aspect-square rounded-2xl shadow-sm" />
    <span className="block text-xs font-bold leading-snug line-clamp-2 mt-1.5">{s.title}</span>
    <span className="block text-2xs text-muted truncate">{s.by}</span>
    {(badge !== undefined || checking) && <span dir="rtl" className={`block text-2xs font-bold text-right ${badge ? 'text-primary' : 'text-muted'}`}>{badge === undefined ? 'در حال بررسی…' : badge ? '📄 متن دارد' : badge === false ? 'بدون متن' : 'نامعلوم'}</span>}
  </button>
);
const grid = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3';

export const PodcastView: React.FC = () => {
  const pod = usePod();
  const [q, setQ] = useState(memo.q);
  const [found, setFound] = useState<Show[] | null>(memo.found);
  const [show, setShow] = useState<Show | null>(memo.show);
  const [lvl, setLvl] = useState(memo.lvl);
  memo = { q, found, show, lvl };
  const [favs, setFavs] = useState(favShows);
  const [fresh, setFresh] = useState<Episode[]>([]);
  const [ideas, setIdeas] = useState(ideaCache);
  const [eps, setEps] = useState<Episode[]>([]);
  const [kinds, setKinds] = useState<Record<number, TextKind>>({});
  const [filter, setFilter] = useState<'all' | 'text' | 'none'>('all');
  const [count, setCount] = useState(30);
  const [onlyText, setOnlyText] = useState(false);
  const [has, setHas] = useState<Record<number, boolean | null>>({});
  const [msg, setMsg] = useState('');

  useEffect(() => { let on = true; freshEpisodes(favShows()).then(l => on && setFresh(l)).catch(() => { /* آفلاین */ }); return () => { on = false; }; }, []);

  // کاور پیشنهادها (یک بار خوانده و نگه داشته می‌شود)
  useEffect(() => {
    let on = true;
    (IDEAS.find(x => x[0] === lvl)?.[1] || []).forEach(async ([, term]) => {
      if (ideaCache()[term]) return;
      const s = (await searchShows(term).catch(() => []))[0];
      if (!s) return;
      const nextCache = { ...ideaCache(), [term]: s };
      try { localStorage.setItem(ART_KEY, JSON.stringify(nextCache)); } catch { /* حافظه پر */ }
      if (on) setIdeas(nextCache);
    });
    return () => { on = false; };
  }, [lvl]);

  useEffect(() => {
    let on = true;
    setEps([]); setKinds({}); setFilter('all'); setCount(30);
    if (!show) return;
    setMsg('در حال گرفتن قسمت‌ها…');
    episodes(show.id, 200).then(l => {
      if (!on) return;
      setEps(l); setMsg(l.length ? '' : 'قسمتی پیدا نشد');
      textKinds(l).then(k => on && setKinds(k));
    }).catch(() => on && setMsg('گرفتن قسمت‌ها ناموفق بود؛ اتصال را بررسی کن.'));
    return () => { on = false; };
  }, [show?.id]);

  // تیک «فقط متن‌دار» در جستجو: فیدها چهارتا چهارتا بررسی می‌شوند
  useEffect(() => {
    let on = true;
    if (!onlyText || !found) return;
    (async () => {
      for (let i = 0; i < found.length && on; i += 4) {
        const part = await Promise.all(found.slice(i, i + 4).map(async s => [s.id, await showHasText(s.feed).catch(() => null)] as const));
        if (on) setHas(h => ({ ...h, ...Object.fromEntries(part) }));
      }
    })();
    return () => { on = false; };
  }, [onlyText, found]);

  const search = async (term = q) => {
    if (!term.trim()) return;
    setQ(term); setShow(null); setFound(null); setMsg('در حال جستجو…');
    try { const l = await searchShows(term); setFound(l); setMsg(l.length ? '' : 'چیزی پیدا نشد'); }
    catch { setMsg('جستجو ناموفق بود؛ اتصال را بررسی کن.'); }
  };
  const open = (s: Show) => { setMsg(''); setShow(s); window.scrollTo({ top: 0 }); };
  const isFav = !!show && favs.some(f => f.id === show.id);
  const list = eps.filter(e => filter === 'all' || (kinds[e.id] && kinds[e.id] !== 'unknown' && (filter === 'none') === (kinds[e.id] === 'none')));
  const cont = pod.recent.filter(r => !r.done).slice(0, 4);
  const checking = !!found && onlyText && found.some(s => has[s.id] === undefined);

  if (show) return (
    <div className="space-y-4 max-w-3xl mx-auto" dir="rtl">
      <button data-no-ico type="button" onClick={() => { setShow(null); setMsg(''); }} className="flex items-center gap-1 text-sm font-bold text-primary"><ChevronRight size={18} />بازگشت</button>
      <div className="rounded-3xl p-4 bg-gradient-to-br from-primary-solid to-primary-strong text-white flex items-center gap-4 shadow-lg">
        <Art src={show.art} className="w-28 h-28 rounded-2xl shrink-0 shadow-md" />
        <div className="min-w-0 flex-1">
          <h2 dir="ltr" className="text-lg font-extrabold leading-snug text-left line-clamp-3">{show.title}</h2>
          <p dir="ltr" className="text-xs opacity-90 text-left truncate">{show.by}</p>
          <button data-no-ico type="button" onClick={() => setFavs(toggleFav(show))} className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/20 text-xs font-bold"><Star size={14} fill={isFav ? 'currentColor' : 'none'} />{isFav ? 'دنبال می‌کنی' : 'دنبال کردن'}</button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {([['all', 'همه'], ['text', '📄 متن‌دار'], ['none', 'بدون متن']] as const).map(([k, l]) => <button data-no-ico key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={chip(filter === k)}>{l}</button>)}
        {!!eps.length && !Object.keys(kinds).length && <span className="text-2xs text-muted">در حال بررسی متن‌ها…</span>}
      </div>
      {msg && <p className="text-sm font-bold text-primary">{msg}</p>}
      <div className="space-y-2">{list.slice(0, count).map(e => <Row key={e.id} e={e} kind={kinds[e.id]} />)}</div>
      {list.length > count && <button data-no-ico type="button" onClick={() => setCount(c => c + 30)} className={`${chip(false)} w-full`}>قسمت‌های بیشتر</button>}
    </div>
  );

  return (
    <div className="space-y-5 max-w-3xl mx-auto" dir="rtl">
      <header>
        <h1 className="text-2xl font-extrabold">پادکست‌ها</h1>
        <p className="text-xs text-muted mt-1">آلمانی گوش بده، متن را ببین و واژه‌های تازه را ذخیره کن.</p>
      </header>
      <div className="flex items-center gap-2 bg-card border border-line rounded-2xl px-3 shadow-sm">
        <Search size={18} className="text-muted shrink-0" />
        <input dir="auto" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()} enterKeyHint="search" placeholder="جستجوی پادکست آلمانی…" className="flex-1 min-w-0 bg-transparent py-3 text-sm outline-none" />
        {found && <button data-no-ico type="button" aria-label="پاک کردن جستجو" onClick={() => { setFound(null); setQ(''); setMsg(''); }} className="p-1 text-muted"><X size={16} /></button>}
        <button data-no-ico type="button" onClick={() => search()} className="px-3 py-1.5 rounded-xl bg-primary-solid text-white text-xs font-bold">جستجو</button>
      </div>
      <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={onlyText} onChange={e => setOnlyText(e.target.checked)} />در نتایج جستجو فقط پادکست‌های متن‌دار{checking ? ' (در حال بررسی…)' : ''}</label>
      {msg && <p className="text-sm font-bold text-primary">{msg}</p>}

      {found && onlyText && !checking && !!found.length && found.every(s => has[s.id] === false) && <p className="text-sm text-muted">هیچ پادکست متن‌داری در این نتایج نبود؛ تیک را بردار یا عبارت دیگری جستجو کن.</p>}
      {found ? (
        <div className={grid}>
          {found.filter(s => !onlyText || has[s.id] !== false).map(s => <Cover key={s.id} s={s} onOpen={() => open(s)} badge={onlyText ? has[s.id] : undefined} checking={onlyText} />)}
        </div>
      ) : (
        <>
          {!!cont.length && <section className="space-y-2"><h2 className={h2}>ادامهٔ گوش دادن</h2>{cont.map(r => <Row key={r.ep.id} e={r.ep} />)}</section>}
          {!!pod.queue.length && <section className="space-y-2"><h2 className={h2}>صف پخش</h2>{pod.queue.map(e => <Row key={e.id} e={e} />)}</section>}
          {!!fresh.length && <section className="space-y-2"><h2 className={h2}>تازه‌ها از پادکست‌های تو</h2>{fresh.map(e => <Row key={e.id} e={e} />)}</section>}
          {!!favs.length && <section className="space-y-2"><h2 className={h2}>دنبال‌شده‌ها</h2><div className={grid}>{favs.map(s => <Cover key={s.id} s={s} onOpen={() => open(s)} />)}</div></section>}
          <section className="space-y-3">
            <h2 className={h2}>پیشنهاد بر اساس سطح</h2>
            <div className="flex gap-2" dir="ltr">{IDEAS.map(([l]) => <button data-no-ico key={l} type="button" aria-pressed={l === lvl} onClick={() => setLvl(l)} className={chip(l === lvl)}>{l}</button>)}</div>
            <div className={grid}>
              {(IDEAS.find(x => x[0] === lvl)?.[1] || []).map(([name, term]) => <Cover key={term} s={{ ...(ideas[term] || { id: 0, by: '', art: '' }), title: name } as Show} onOpen={() => (ideas[term] ? open(ideas[term]) : search(term))} />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
};
