import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronRight, Ellipsis, Heart, ListCheck, ListPlus, ListStart, Pause, Play } from 'lucide-react';
import { Art } from './Art';
import { Episode } from '../../utils/podcasts';
import { enqueue, play, playNext, setOpen as openPlayer, toggle, toggleLove, usePod } from '../../utils/podPlayer';

export const Heading: React.FC<{ title: string; count: number; onClick?: () => void }> = ({ title, count, onClick }) => (
  <h2 dir="ltr" className="text-left">
    <button data-no-ico type="button" disabled={!onClick} onClick={onClick} className="flex items-center gap-1 min-h-[36px] text-xl font-extrabold">
      {title}<span className="text-sm text-muted font-bold">{count}</span>{onClick && <ChevronRight size={20} className="text-muted" />}
    </button>
  </h2>
);

/** کاشی‌های «Weiter»؛ پس‌زمینه همان کاورِ محوشده است (بدون نیاز به CORS) */
export const ContinueTiles: React.FC<{ items: { ep: Episode; pos: number; dur: number }[]; onShow: (e: Episode) => void }> = ({ items, onShow }) => {
  const pod = usePod();
  const icon = 'w-9 h-9 flex items-center justify-center rounded-full active:scale-90';
  return (
    <div data-no-swipe dir="ltr" className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1">
      {items.map(({ ep, pos, dur }) => {
        const current = pod.ep?.id === ep.id;
        const playing = current && pod.playing;
        const d = current ? pod.dur || dur : dur, p = current ? pod.time : pos;
        const left = d ? Math.max(1, Math.round((d - p) / 60)) : ep.mins;
        const go = () => { if (current) toggle(); else { play(ep); openPlayer(true); } };
        const loved = pod.loved.some(x => x.id === ep.id), queued = pod.queue.some(x => x.id === ep.id);
        return (
          <article key={ep.id} className="relative isolate overflow-hidden shrink-0 snap-start w-[68%] max-w-[17rem] rounded-3xl bg-slate-700 text-white">
            {ep.art && <img src={ep.art} alt="" aria-hidden className="absolute inset-0 -z-10 w-full h-full object-cover scale-150 blur-2xl saturate-150" />}
            <div className="absolute inset-0 -z-10 bg-black/45" />
            <button data-no-ico type="button" aria-label={`پخش ${ep.title}`} onClick={go} className="relative block w-[68%] mx-auto mt-5">
              <Art src={ep.art} className="w-full aspect-square rounded-xl shadow-xl" />
              <span className="absolute inset-0 m-auto w-12 h-12 flex items-center justify-center rounded-full bg-black/55 backdrop-blur">
                {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
              </span>
            </button>
            <div className="p-3 text-left">
              <p className="text-2xs text-white/70 truncate">{ep.show}</p>
              <p className="text-sm font-bold leading-snug line-clamp-2 min-h-[2lh]">{ep.title}</p>
              <div className="flex items-center justify-between mt-2">
                <button data-no-ico type="button" onClick={go} className="flex items-center gap-1.5 h-9 px-3 rounded-full bg-white/20 text-xs font-bold">
                  {playing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                  {!!d && <span className="w-8 h-1 rounded-full bg-white/30 overflow-hidden"><span className="block h-full bg-white" style={{ width: `${Math.min(100, (p / d) * 100)}%` }} /></span>}
                  {!!left && `${left}min`}
                </button>
                <div className="flex">
                  <button data-no-ico type="button" aria-label="محبوب" aria-pressed={loved} onClick={() => toggleLove(ep)} className={icon}><Heart size={16} fill={loved ? 'currentColor' : 'none'} /></button>
                  <button data-no-ico type="button" aria-label="صف پخش" aria-pressed={queued} onClick={() => enqueue(ep)} className={icon}>{queued ? <ListCheck size={16} /> : <ListPlus size={16} />}</button>
                  {!current && <button data-no-ico type="button" aria-label="پخش بعدی" onClick={() => playNext(ep)} className={icon}><ListStart size={16} /></button>}
                  <button data-no-ico type="button" aria-label="صفحهٔ پادکست" onClick={() => onShow(ep)} className={icon}><Ellipsis size={16} /></button>
                </div>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};

export type Card = { key: string; art?: string; title: string; onPlay: () => void; onTitle?: () => void };

/** کارت‌های فشرده: دو ستون، دو ردیف، اسکرول افقی */
export const CompactGrid: React.FC<{ cards: Card[]; onMore: () => void }> = ({ cards, onMore }) => (
  <div data-no-swipe dir="ltr" className="grid grid-flow-col grid-rows-[repeat(2,auto)] justify-start auto-cols-[calc(50%-0.25rem)] md:auto-cols-[16rem] gap-2 overflow-x-auto snap-x snap-mandatory">
    {cards.slice(0, 30).map((c, i) => (
      <article key={c.key} className={`${cards.length < 3 && i ? 'row-start-1' : ''} snap-start min-w-0 flex gap-2 p-1.5 rounded-xl border border-line bg-card text-left`}>
        <button data-no-ico type="button" aria-label={c.title} onClick={c.onTitle || c.onPlay} className="shrink-0 self-center">
          <Art src={c.art} className="w-14 h-14 rounded-lg shadow" />
        </button>
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
          <button data-no-ico type="button" onClick={c.onTitle || c.onPlay} className="text-left text-2xs font-bold leading-tight line-clamp-2 min-h-[2lh]">{c.title}</button>
          <div className="flex items-center justify-between">
            <button data-no-ico type="button" aria-label={`پخش ${c.title}`} onClick={c.onPlay} className="h-7 px-3 flex items-center rounded-full bg-primary-soft text-primary"><Play size={12} fill="currentColor" /></button>
            <button data-no-ico type="button" aria-label="نمایش فهرست" onClick={onMore} className="w-7 h-7 flex items-center justify-center text-muted"><Ellipsis size={16} /></button>
          </div>
        </div>
      </article>
    ))}
  </div>
);

const WIDE = '(min-width: 768px)';
/** موبایل: ثابت بالای منوی اصلی (مینی‌پلیر بالاتر می‌رود)؛ دسکتاپ: پایین همین بخش */
export const BottomDock: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const m = window.matchMedia(WIDE), on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (wide || !el) return;
    const root = document.documentElement;
    const set = () => { root.style.setProperty('--pod-bar', `${el.offsetHeight}px`); document.body.style.paddingBottom = `${el.offsetHeight}px`; };
    const ro = new ResizeObserver(set);
    ro.observe(el); set();
    return () => { ro.disconnect(); root.style.removeProperty('--pod-bar'); document.body.style.paddingBottom = ''; };
  }, [wide]);
  const dock = <div ref={ref} dir="rtl" data-no-swipe className="space-y-2 p-2 rounded-2xl border border-line bg-card shadow-lg max-md:fixed max-md:inset-x-2 max-md:z-30 max-md:bottom-[calc(4.75rem+env(safe-area-inset-bottom))]">{children}</div>;
  return wide ? dock : createPortal(dock, document.body);
};
