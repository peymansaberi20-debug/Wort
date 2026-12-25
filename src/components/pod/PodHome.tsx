import { WatchMarks } from '../WatchMarks';
import { ChannelLogo } from '../TvArt';
import React from 'react';
import { ChevronRight, Ellipsis, Heart, ListCheck, ListPlus, ListStart, Pause, Play, X } from 'lucide-react';
import { Art } from './Art';
import { Episode } from '../../utils/podcasts';
import { enqueue, hideRecent, play, playNext, setOpen as openPlayer, toggle, toggleLove, usePod } from '../../utils/podPlayer';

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
            <button data-no-ico type="button" aria-label={`حذف از Weiter: ${ep.title}`} onClick={() => hideRecent(ep.id)}
              className="wb-glass absolute z-10 top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center active:scale-90 after:absolute after:-inset-1.5">
              <X size={16} />
            </button>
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

export type Card = { logo?: string; hit?: import('../../utils/videoSearch').VideoHit; key: string; art?: string; show: string; title: string; mins?: number; onPlay: () => void; onTitle?: () => void; tv?: boolean; onMore?: () => void; /** تصویر ۱۶:۹ (ویدیو) */ wide?: boolean };

/** کارت‌های فشرده: دو ردیف، اسکرول افقی؛ حدود ۱۰٪ کارت بعدی دیده می‌شود */
export const CompactGrid: React.FC<{ cards: Card[]; onMore: () => void }> = ({ cards, onMore }) => {
  const [n, setN] = React.useState(30);
  return (
  <div data-no-swipe dir="ltr" className="grid grid-flow-col grid-rows-[repeat(2,auto)] justify-start auto-cols-[calc((100%-0.5rem)/1.1)] md:auto-cols-[22rem] gap-2 overflow-x-auto snap-x snap-mandatory">
    {cards.slice(0, n).map((c, i) => (
      <article key={c.key} className={`${cards.length < 3 && i ? 'row-start-1' : ''} snap-start min-w-0 flex gap-3 p-2 rounded-xl border border-line bg-card text-left`}>
        <button data-no-ico type="button" aria-label={c.title} onClick={c.onTitle || c.onPlay} className="shrink-0 self-center">
          <span className="relative block overflow-hidden rounded-lg"><Art src={c.art} tv={c.tv} className={`${c.wide ? 'w-28 aspect-video' : 'w-20 h-20'} rounded-lg shadow`} />{c.hit && <WatchMarks hit={c.hit} />}</span>
        </button>
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
          <p className="flex items-center gap-1.5 text-2xs text-muted min-w-0">{c.logo && <ChannelLogo name={c.logo} size="h-4" />}<span className="truncate">{c.show}</span></p>
          <button data-no-ico type="button" onClick={c.onTitle || c.onPlay} className="text-left text-xs font-bold leading-snug min-h-[2lh]"><span className="line-clamp-2 [overflow-wrap:anywhere]">{c.title}</span></button>
          <div className="flex items-center justify-between">
            <button data-no-ico type="button" aria-label={`پخش ${c.title}`} onClick={c.onPlay} className="h-7 px-3 flex items-center gap-1.5 rounded-full bg-primary-soft text-primary text-2xs font-bold"><Play size={12} fill="currentColor" />{!!c.mins && `${c.mins} min`}</button>
            <button data-no-ico type="button" aria-label="نمایش فهرست" onClick={c.onMore || onMore} className="w-7 h-7 flex items-center justify-center text-muted"><Ellipsis size={16} /></button>
          </div>
        </div>
      </article>
    ))}
    {cards.length > n && <button data-no-ico type="button" onClick={() => setN(n + 30)} className="row-span-2 snap-start px-5 rounded-xl bg-primary-soft text-primary text-xs font-bold">مشاهده بیشتر</button>}
  </div>
  );
};
