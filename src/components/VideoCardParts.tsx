import { EpArt } from './TvArt';
/** اجزای مشترک کارت ویدیو: تصویر ۱۶:۹، ردیف فهرست، دکمهٔ ذخیره و حالت خالی */
import React from 'react';
import { Search, Star } from 'lucide-react';
import { Art } from './pod/Art';
import { thumbOf, toggleSave, useVideoLib, vid, type VRec } from '../utils/videoLib';
import type { VideoHit } from '../utils/videoSearch';

export const watched = (r?: VRec) => (r?.dur && r.pos ? Math.min(100, (r.pos / r.dur) * 100) : 0);

export const VideoThumb: React.FC<{ hit: VideoHit; progress?: number; className?: string }> = ({ hit, progress = 0, className = '' }) => (
  <span className={`relative block overflow-hidden aspect-video rounded-xl ${className}`}>
    {hit.src === 'mediathek' ? <EpArt hit={hit} className="w-full h-full" /> : <Art src={thumbOf(hit)} className="w-full h-full" />}
    {!!hit.mins && <span className="absolute bottom-1.5 right-1.5 px-1.5 rounded-md bg-black/75 text-white text-2xs font-bold">{hit.mins} min</span>}
    {progress > 0 && <span className="absolute inset-x-0 bottom-0 h-1 bg-black/40"><span className="block h-full bg-primary-solid" style={{ width: `${progress}%` }} /></span>}
  </span>
);

export const SaveButton: React.FC<{ hit: VideoHit }> = ({ hit }) => {
  const on = useVideoLib().some(r => r.id === vid(hit) && r.saved);
  return (
    <button data-no-ico type="button" aria-label={on ? 'حذف از ذخیره‌ها' : 'ذخیره'} aria-pressed={on} onClick={() => toggleSave(hit)}
      className="w-10 h-10 shrink-0 flex items-center justify-center rounded-full text-primary hover:bg-primary-soft active:scale-90 transition">
      <Star size={20} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
};

export const VideoRow: React.FC<{ hit: VideoHit; onOpen: (h: VideoHit) => void; children?: React.ReactNode }> = ({ hit, onOpen, children }) => {
  const rec = useVideoLib().find(r => r.id === vid(hit));
  const info = [hit.ts ? new Date(hit.ts * 1000).toLocaleDateString('de-DE') : '', hit.subs ? 'CC' : ''].filter(Boolean).join(' · ');
  return (
    <article dir="ltr" className="min-w-0 flex items-start gap-3 p-2 rounded-2xl border border-line bg-card hover:border-primary transition">
      <button data-no-ico type="button" aria-label={`پخش ${hit.title}`} onClick={() => onOpen(hit)} className="shrink-0 w-28 min-[400px]:w-32 sm:w-40">
        <VideoThumb hit={hit} progress={watched(rec)} />
      </button>
      <div className="flex-1 min-w-0 text-left space-y-0.5">
        <button data-no-ico type="button" onClick={() => onOpen(hit)} className="block w-full text-left">
          <span lang="de" className="text-sm font-bold leading-snug line-clamp-2 [overflow-wrap:anywhere]">{hit.title}</span>
        </button>
        <p className="text-2xs text-muted truncate">{hit.by}</p>
        {!!info && <p className="text-2xs text-muted">{info}</p>}
        {children}
      </div>
      <SaveButton hit={hit} />
    </article>
  );
};

export const EmptyState: React.FC<{ text: string; onSearch?: () => void }> = ({ text, onSearch }) => (
  <div dir="rtl" className="col-span-full flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line p-5 text-center">
    <p className="text-xs text-muted">{text}</p>
    {onSearch && (
      <button data-no-ico type="button" onClick={onSearch} className="flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-primary-soft text-primary text-xs font-bold">
        <Search size={16} />جستجوی ویدیو
      </button>
    )}
  </div>
);
