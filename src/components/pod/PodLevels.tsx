/** پیشنهادها بر اساس سطح: هر سطح یک ردیف افقی؛ لمس عنوان → پنجرهٔ همهٔ پادکست‌های آن سطح */
import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, X } from 'lucide-react';
import { Art } from './Art';
import { IDEAS } from '../PodcastPicker';
import type { Show } from '../../utils/podcasts';

type Props = { ideas: Record<string, Show>; onPick: (term: string) => void; keep?: (term: string) => boolean };

const pos: Record<string, number> = {};
/** جای اسکرول پس از برگشت از صفحهٔ پادکست حفظ می‌شود */
const Keep: React.FC<React.HTMLAttributes<HTMLDivElement> & { id: string; x?: boolean }> = ({ id, x, ...rest }) => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (ref.current) ref.current[x ? 'scrollLeft' : 'scrollTop'] = pos[id] ?? ref.current[x ? 'scrollLeft' : 'scrollTop']; }, []);
  return <div ref={ref} onScroll={e => { pos[id] = e.currentTarget[x ? 'scrollLeft' : 'scrollTop']; }} {...rest} />;
};

const Tile: React.FC<{ name: string; show?: Show; onOpen: () => void; className?: string }> = ({ name, show, onOpen, className = '' }) => (
  <button data-no-ico type="button" onClick={onOpen} dir="ltr" className={`min-w-0 flex flex-col justify-start text-left active:scale-95 transition ${className}`}>
    <Art src={show?.art} className="w-full aspect-square rounded-2xl shadow-sm" />
    <span className="block text-xs font-bold leading-snug line-clamp-2 min-h-[2lh] mt-1.5">{name}</span>
    <span className="block text-2xs text-muted truncate">{show?.by}</span>
  </button>
);

export const LevelRows: React.FC<Props & { onOpenLevel: (l: string) => void }> = ({ ideas, onPick, onOpenLevel, keep = () => true }) => (
  <div className="space-y-4">
    {IDEAS.map(([level, list]) => (
      <div key={level} className="space-y-2">
        <button data-no-ico type="button" onClick={() => onOpenLevel(level)} aria-label={`همهٔ پادکست‌های سطح ${level}`} className="w-full flex items-center justify-between py-1">
          <span className="px-3 py-1 rounded-full bg-primary-soft text-primary text-sm font-extrabold" dir="ltr">{level}</span>
          <span className="flex items-center gap-0.5 text-xs font-bold text-primary">دیدن همه<ChevronLeft size={16} /></span>
        </button>
        <Keep id={level} x dir="ltr" data-no-swipe className="flex gap-3 overflow-x-auto overscroll-x-contain snap-x pb-1">
          {list.filter(x => keep(x[1])).map(([name, term]) => <Tile key={term} name={name} show={ideas[term]} onOpen={() => onPick(term)} className="w-32 shrink-0 snap-start" />)}
        </Keep>
      </div>
    ))}
  </div>
);

export const LevelSheet: React.FC<Props & { level: string; onClose: () => void }> = ({ level, ideas, onPick, onClose, keep = () => true }) => {
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = before; };
  }, []);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`پادکست‌های سطح ${level}`} dir="rtl" className="fixed inset-0 z-[800] bg-page text-ink flex flex-col" style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="w-full max-w-md mx-auto flex items-center gap-3 px-4 py-3">
        <button data-no-ico type="button" aria-label="بستن" onClick={onClose} className="w-10 h-10 rounded-full bg-card border border-line flex items-center justify-center active:scale-95"><X size={18} /></button>
        <h2 className="text-base font-extrabold">پادکست‌های سطح <bdi>{level}</bdi></h2>
      </div>
      <Keep id={`sheet-${level}`} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-6">
        <div className="max-w-md mx-auto grid grid-cols-2 gap-3">
          {(IDEAS.find(x => x[0] === level)?.[1] || []).filter(x => keep(x[1])).map(([name, term]) => <Tile key={term} name={name} show={ideas[term]} onOpen={() => onPick(term)} />)}
        </div>
      </Keep>
    </div>,
    document.body,
  );
};
