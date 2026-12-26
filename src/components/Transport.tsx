import React from 'react';
import { Play, Pause, SkipBack, SkipForward } from 'lucide-react';

/** دکمه‌های پخش هم‌شکل با پادکست؛ data-no-ico تا لایهٔ سراسری ایکون ظاهرشان را عوض نکند */
type Props = React.ButtonHTMLAttributes<HTMLButtonElement>;
const base = 'shrink-0 rounded-full flex items-center justify-center active:scale-95 transition disabled:opacity-30';
const SIZES = { sm: ['w-12 h-12', 24], lg: ['w-16 h-16', 32] } as const;

export const PlayButton: React.FC<Props & { playing: boolean; size?: keyof typeof SIZES }> = ({ playing, size = 'sm', className = '', ...p }) => {
  const [box, icon] = SIZES[size];
  const Icon = playing ? Pause : Play;
  return (
    <button data-no-ico type="button" aria-label={playing ? 'توقف' : 'پخش'} title={playing ? 'توقف' : 'پخش'} {...p} className={`${base} ${box} bg-primary-solid text-white shadow-lg ${className}`}>
      <Icon size={icon} fill="currentColor" />
    </button>
  );
};

export const SkipButton: React.FC<Props & { dir: 'prev' | 'next' }> = ({ dir, className = '', ...p }) => {
  const Icon = dir === 'prev' ? SkipBack : SkipForward;
  return (
    <button data-no-ico type="button" title={p['aria-label']} {...p} className={`${base} w-10 h-10 text-ink ${className}`}>
      <Icon size={22} fill="currentColor" />
    </button>
  );
};
